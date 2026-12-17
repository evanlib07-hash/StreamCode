#include "StreamCodeSubsystem.h"

#include "Runtime/Launch/Resources/Version.h"
#include "Components/PrimitiveComponent.h"
#include "Dom/JsonObject.h"
#include "Engine/GameInstance.h"
#include "Engine/World.h"
#include "GameFramework/Actor.h"
#include "GameFramework/PlayerController.h"
#include "HAL/PlatformTime.h"
#include "Misc/OutputDevice.h"
#include "Misc/OutputDeviceRedirector.h"
#include "Misc/ScopeLock.h"
#include "Modules/ModuleManager.h"
#include "Policies/CondensedJsonPrintPolicy.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"
#include "Serialization/JsonWriter.h"

#if ENGINE_MAJOR_VERSION < 5 || (ENGINE_MAJOR_VERSION == 5 && ENGINE_MINOR_VERSION < 4)
#error "The Stream Code Unreal bridge requires UE 5.4 or newer."
#endif

// Pixel Streaming (v1) is superseded by PixelStreaming2 in newer engines. Keep
// building against v1 there, but silence its deprecation warnings.
#define STREAMCODE_PS1_DEPRECATED (ENGINE_MAJOR_VERSION > 5 || ENGINE_MINOR_VERSION >= 6)
#if STREAMCODE_PS1_DEPRECATED
PRAGMA_DISABLE_DEPRECATION_WARNINGS
#endif
#include "IPixelStreamingModule.h"
#include "IPixelStreamingStreamer.h"
#include "PixelStreamingInputProtocol.h"

DEFINE_LOG_CATEGORY_STATIC(LogStreamCode, Log, All);

namespace StreamCode
{
	constexpr double MarkInterval = 1.0 / 30.0;  // ~30 Hz mark updates
	constexpr double ResendInterval = 1.0;       // refresh for late-joining/reloaded players
	constexpr double BindRetryInterval = 1.0;
	constexpr float ErrorsPerSecond = 5.f;
	constexpr float ErrorBurst = 10.f;
	constexpr int32 MaxQueuedErrors = 32;
	constexpr int32 MaxErrorLength = 1000;
	constexpr int32 MaxPendingInput = 64;

	// Message ids from Pixel Streaming's default protocol, used if the protocol
	// map has been customised without them.
	struct FIds
	{
		uint8 Response = 1;
		uint8 UIInteraction = 50;
		uint8 Takeover[4] = { 60 /*KeyDown*/, 72 /*MouseDown*/, 80 /*TouchStart*/, 90 /*GamepadButtonPressed*/ };
		bool IsTakeover(uint8 Type) const { return Type == Takeover[0] || Type == Takeover[1] || Type == Takeover[2] || Type == Takeover[3]; }
	};
	static FIds Ids;

	template <typename MapType>
	static uint8 Lookup(MapType& Map, const TCHAR* Name, uint8 Fallback)
	{
		if (auto Message = Map.Find(FString(Name)))
		{
			return Message->GetID();
		}
		return Fallback;
	}

	static void ResolveIds()
	{
		Ids.Response = Lookup(FPixelStreamingInputProtocol::FromStreamerProtocol, TEXT("Response"), 1);
		Ids.UIInteraction = Lookup(FPixelStreamingInputProtocol::ToStreamerProtocol, TEXT("UIInteraction"), 50);
		Ids.Takeover[0] = Lookup(FPixelStreamingInputProtocol::ToStreamerProtocol, TEXT("KeyDown"), 60);
		Ids.Takeover[1] = Lookup(FPixelStreamingInputProtocol::ToStreamerProtocol, TEXT("MouseDown"), 72);
		Ids.Takeover[2] = Lookup(FPixelStreamingInputProtocol::ToStreamerProtocol, TEXT("TouchStart"), 80);
		Ids.Takeover[3] = Lookup(FPixelStreamingInputProtocol::ToStreamerProtocol, TEXT("GamepadButtonPressed"), 90);
	}

	// emitUIInteraction payloads are UTF-16LE JSON. Depending on the engine
	// version the buffer may still carry the message type byte and/or the
	// uint16 length prefix, so find the opening brace within the first bytes.
	static FString DecodeUtf16Json(const TArray<uint8>& Data)
	{
		for (int32 Start = 0; Start <= 4 && Start + 1 < Data.Num(); ++Start)
		{
			if (Data[Start] == '{' && Data[Start + 1] == 0)
			{
				FString Out;
				Out.Reserve((Data.Num() - Start) / 2);
				for (int32 I = Start; I + 1 < Data.Num(); I += 2)
				{
					Out.AppendChar(static_cast<TCHAR>(Data[I] | (Data[I + 1] << 8)));
				}
				return Out;
			}
		}
		return FString();
	}

	// Mirrors Stream Code's mark name rule: /^[\w-][\w.-]{0,63}$/
	static bool IsValidName(const FString& Name)
	{
		if (Name.IsEmpty() || Name.Len() > 64 || Name[0] == TEXT('.'))
		{
			return false;
		}
		for (TCHAR C : Name)
		{
			if (!(FChar::IsAlnum(C) && C < 128) && C != TEXT('_') && C != TEXT('-') && C != TEXT('.'))
			{
				return false;
			}
		}
		return true;
	}
}

/** Collects Error/Fatal log lines from any thread; the subsystem drains them on the game thread. */
class FStreamCodeErrorOutput : public FOutputDevice
{
public:
	virtual void Serialize(const TCHAR* V, ELogVerbosity::Type Verbosity, const FName& Category) override
	{
		const ELogVerbosity::Type Level = static_cast<ELogVerbosity::Type>(Verbosity & ELogVerbosity::VerbosityMask);
		if ((Level != ELogVerbosity::Error && Level != ELogVerbosity::Fatal) || !V)
		{
			return;
		}
		FString Line = Category.IsNone() ? FString(V) : Category.ToString() + TEXT(": ") + V;
		Line.LeftInline(StreamCode::MaxErrorLength);
		FScopeLock Guard(&Lock);
		if (Queue.Num() && Queue.Last() == Line)
		{
			return;  // collapse repeats of the same line
		}
		if (Queue.Num() >= StreamCode::MaxQueuedErrors)
		{
			++Dropped;
			return;
		}
		Queue.Add(MoveTemp(Line));
	}
	virtual bool CanBeUsedOnAnyThread() const override { return true; }
	virtual bool CanBeUsedOnMultipleThreads() const override { return true; }

	/** Pops up to Max lines; returns how many lines were dropped since the last call. */
	int32 Take(int32 Max, TArray<FString>& Out)
	{
		FScopeLock Guard(&Lock);
		const int32 Count = FMath::Min(Max, Queue.Num());
		for (int32 I = 0; I < Count; ++I)
		{
			Out.Add(MoveTemp(Queue[I]));
		}
		Queue.RemoveAt(0, Count);
		const int32 D = Dropped;
		Dropped = 0;
		return D;
	}

private:
	FCriticalSection Lock;
	TArray<FString> Queue;
	int32 Dropped = 0;
};

void UStreamCodeSubsystem::Initialize(FSubsystemCollectionBase& Collection)
{
	Super::Initialize(Collection);
	ErrorOutput = new FStreamCodeErrorOutput();
	if (GLog)
	{
		GLog->AddOutputDevice(ErrorOutput);
	}
	ErrorTokens = StreamCode::ErrorBurst;
	LastErrorTime = FPlatformTime::Seconds();
	bInitialized = true;
}

void UStreamCodeSubsystem::Deinitialize()
{
	bInitialized = false;
	if (ErrorOutput)
	{
		if (GLog)
		{
			GLog->RemoveOutputDevice(ErrorOutput);
		}
		delete ErrorOutput;
		ErrorOutput = nullptr;
	}
	for (const TPair<FName, FMarkEntry>& Pair : Marks)
	{
		if (Pair.Value.bSent)
		{
			SendUnmark(Pair.Key);
		}
	}
	Marks.Empty();
	if (bDemo)
	{
		bDemo = false;
		OnDemoStopped.Broadcast();
	}
	UnbindStreamer();
	Super::Deinitialize();
}

ETickableTickType UStreamCodeSubsystem::GetTickableTickType() const
{
	return IsTemplate() ? ETickableTickType::Never : ETickableTickType::Conditional;
}

bool UStreamCodeSubsystem::IsTickable() const
{
	return bInitialized && !IsTemplate();
}

UWorld* UStreamCodeSubsystem::GetTickableGameObjectWorld() const
{
	const UGameInstance* GameInstance = GetGameInstance();
	return GameInstance ? GameInstance->GetWorld() : nullptr;
}

void UStreamCodeSubsystem::Mark(FName Name, AActor* Actor, FName Shape)
{
	AddMark(Name, Actor, Shape);
}

void UStreamCodeSubsystem::MarkComponent(FName Name, UPrimitiveComponent* Component, FName Shape)
{
	AddMark(Name, Component, Shape);
}

void UStreamCodeSubsystem::AddMark(FName Name, UObject* Object, FName Shape)
{
	if (!Object)
	{
		Unmark(Name);
		return;
	}
	if (!StreamCode::IsValidName(Name.ToString()))
	{
		UE_LOG(LogStreamCode, Warning, TEXT("Mark name '%s' must be 1-64 chars of letters, digits, '_', '-' or '.', not starting with '.'"), *Name.ToString());
		return;
	}
	FMarkEntry& Entry = Marks.FindOrAdd(Name);
	if (Entry.Object.Get() != Object || Entry.Shape != Shape)
	{
		Entry.Object = Object;
		Entry.Shape = Shape;
		Entry.bSent = false;  // send on the next update even if the rect is unchanged
	}
}

void UStreamCodeSubsystem::Unmark(FName Name)
{
	FMarkEntry Removed;
	if (Marks.RemoveAndCopyValue(Name, Removed) && Removed.bSent)
	{
		SendUnmark(Name);
	}
}

void UStreamCodeSubsystem::Tick(float DeltaSeconds)
{
	const double Now = FPlatformTime::Seconds();
	if (!BoundStreamer.IsValid() && Now - LastBindAttempt >= StreamCode::BindRetryInterval)
	{
		LastBindAttempt = Now;
		GetStreamer();  // binds the input handler once a streamer exists
	}
	ProcessInput();
	FlushErrors(Now);
	if (Now - LastMarkTime >= StreamCode::MarkInterval)
	{
		LastMarkTime = Now;
		UpdateMarks();
	}
}

void UStreamCodeSubsystem::UpdateMarks()
{
	if (Marks.Num() == 0)
	{
		return;
	}
	const double Now = LastMarkTime;
	const bool bResend = Now - LastResendTime >= StreamCode::ResendInterval;
	if (bResend)
	{
		LastResendTime = Now;
	}
	for (auto It = Marks.CreateIterator(); It; ++It)
	{
		FMarkEntry& Entry = It.Value();
		UObject* Object = Entry.Object.Get();
		if (!Object)
		{
			if (Entry.bSent)
			{
				SendUnmark(It.Key());
			}
			It.RemoveCurrent();
			continue;
		}
		FBox Box(ForceInit);
		if (const AActor* Actor = Cast<AActor>(Object))
		{
			if (Actor->IsHidden())
			{
				continue;
			}
			Box = Actor->GetComponentsBoundingBox(/*bNonColliding=*/true);
		}
		else if (const UPrimitiveComponent* Component = Cast<UPrimitiveComponent>(Object))
		{
			if (!Component->IsVisible())
			{
				continue;
			}
			Box = Component->Bounds.GetBox();
		}
		if (!Box.IsValid)
		{
			continue;
		}
		FMarkRect Rect;
		if (!ProjectBounds(Box, Rect))
		{
			continue;  // behind the camera or off screen: keep the last rect
		}
		if (!Entry.bSent || bResend || !(Rect == Entry.Last))
		{
			Entry.Last = Rect;
			Entry.bSent = SendMark(It.Key(), Entry);
		}
	}
}

bool UStreamCodeSubsystem::ProjectBounds(const FBox& Box, FMarkRect& Out) const
{
	const UGameInstance* GameInstance = GetGameInstance();
	APlayerController* Controller = GameInstance ? GameInstance->GetFirstLocalPlayerController() : nullptr;
	if (!Controller)
	{
		return false;
	}
	int32 ViewWidth = 0, ViewHeight = 0;
	Controller->GetViewportSize(ViewWidth, ViewHeight);
	if (ViewWidth <= 0 || ViewHeight <= 0)
	{
		return false;
	}
	double MinX = TNumericLimits<double>::Max(), MinY = MinX, MaxX = -MinX, MaxY = -MinX;
	for (int32 I = 0; I < 8; ++I)
	{
		const FVector Corner((I & 1) ? Box.Max.X : Box.Min.X, (I & 2) ? Box.Max.Y : Box.Min.Y, (I & 4) ? Box.Max.Z : Box.Min.Z);
		FVector2D Screen;
		if (!Controller->ProjectWorldLocationToScreen(Corner, Screen, /*bPlayerViewportRelative=*/false))
		{
			return false;  // a corner is behind the camera; the projected box would be meaningless
		}
		MinX = FMath::Min(MinX, Screen.X);
		MinY = FMath::Min(MinY, Screen.Y);
		MaxX = FMath::Max(MaxX, Screen.X);
		MaxY = FMath::Max(MaxY, Screen.Y);
	}
	const int32 Left = FMath::Clamp(FMath::FloorToInt32(MinX), 0, ViewWidth);
	const int32 Top = FMath::Clamp(FMath::FloorToInt32(MinY), 0, ViewHeight);
	const int32 Right = FMath::Clamp(FMath::CeilToInt32(MaxX), 0, ViewWidth);
	const int32 Bottom = FMath::Clamp(FMath::CeilToInt32(MaxY), 0, ViewHeight);
	if (Right <= Left || Bottom <= Top)
	{
		return false;
	}
	Out.X = Left;
	Out.Y = Top;
	Out.W = Right - Left;
	Out.H = Bottom - Top;
	Out.VW = ViewWidth;
	Out.VH = ViewHeight;
	return true;
}

bool UStreamCodeSubsystem::SendMark(FName Name, const FMarkEntry& Entry)
{
	TSharedRef<FJsonObject> Json = MakeShared<FJsonObject>();
	Json->SetStringField(TEXT("type"), TEXT("mark"));
	Json->SetStringField(TEXT("name"), Name.ToString());
	Json->SetNumberField(TEXT("x"), Entry.Last.X);
	Json->SetNumberField(TEXT("y"), Entry.Last.Y);
	Json->SetNumberField(TEXT("w"), Entry.Last.W);
	Json->SetNumberField(TEXT("h"), Entry.Last.H);
	Json->SetNumberField(TEXT("vw"), Entry.Last.VW);
	Json->SetNumberField(TEXT("vh"), Entry.Last.VH);
	if (!Entry.Shape.IsNone())
	{
		Json->SetStringField(TEXT("shape"), Entry.Shape.ToString());
	}
	return SendJson(Json);
}

void UStreamCodeSubsystem::SendUnmark(FName Name)
{
	TSharedRef<FJsonObject> Json = MakeShared<FJsonObject>();
	Json->SetStringField(TEXT("type"), TEXT("unmark"));
	Json->SetStringField(TEXT("name"), Name.ToString());
	SendJson(Json);
}

bool UStreamCodeSubsystem::SendJson(const TSharedRef<FJsonObject>& Json)
{
	TSharedPtr<IPixelStreamingStreamer> Streamer = GetStreamer();
	if (!Streamer.IsValid() || !Streamer->IsStreaming())
	{
		return false;
	}
	FString Out;
	TSharedRef<TJsonWriter<TCHAR, TCondensedJsonPrintPolicy<TCHAR>>> Writer = TJsonWriterFactory<TCHAR, TCondensedJsonPrintPolicy<TCHAR>>::Create(&Out);
	if (!FJsonSerializer::Serialize(Json, Writer))
	{
		return false;
	}
	// Arrives in the browser through addResponseEventListener as a string.
	Streamer->SendPlayerMessage(StreamCode::Ids.Response, Out);
	return true;
}

TSharedPtr<IPixelStreamingStreamer> UStreamCodeSubsystem::GetStreamer()
{
	if (!FModuleManager::Get().IsModuleLoaded(TEXT("PixelStreaming")))
	{
		return nullptr;
	}
	IPixelStreamingModule& Module = IPixelStreamingModule::Get();
	if (!Module.IsReady())
	{
		return nullptr;
	}
	TSharedPtr<IPixelStreamingStreamer> Streamer = Module.FindStreamer(Module.GetDefaultStreamerID());
	if (Streamer.IsValid() && BoundStreamer.Pin() != Streamer)
	{
		BindStreamer(Streamer);
	}
	return Streamer;
}

void UStreamCodeSubsystem::BindStreamer(const TSharedPtr<IPixelStreamingStreamer>& Streamer)
{
	UnbindStreamer();
	StreamCode::ResolveIds();
	// Called on Pixel Streaming's input thread. Generic parameters keep this
	// compatible whether the delegate passes the payload by value or by ref.
	InputHandle = Streamer->OnInputReceived.AddWeakLambda(this, [this](auto /*PlayerId*/, uint8 Type, const auto& Data) {
		OnStreamerInput(Type, Data);
	});
	BoundStreamer = Streamer;
	for (TPair<FName, FMarkEntry>& Pair : Marks)
	{
		Pair.Value.bSent = false;
	}
}

void UStreamCodeSubsystem::UnbindStreamer()
{
	if (TSharedPtr<IPixelStreamingStreamer> Streamer = BoundStreamer.Pin())
	{
		Streamer->OnInputReceived.Remove(InputHandle);
	}
	InputHandle.Reset();
	BoundStreamer.Reset();
}

void UStreamCodeSubsystem::OnStreamerInput(uint8 Type, const TArray<uint8>& Data)
{
	EInputEvent Event = EInputEvent::Takeover;
	if (Type == StreamCode::Ids.UIInteraction)
	{
		const FString Text = StreamCode::DecodeUtf16Json(Data);
		TSharedPtr<FJsonObject> Json;
		const TSharedRef<TJsonReader<TCHAR>> Reader = TJsonReaderFactory<TCHAR>::Create(Text);
		bool bOn = false;
		FString MessageType;
		if (Text.IsEmpty() || !FJsonSerializer::Deserialize(Reader, Json) || !Json.IsValid()
			|| !Json->TryGetStringField(TEXT("type"), MessageType) || MessageType != TEXT("demo")
			|| !Json->TryGetBoolField(TEXT("on"), bOn))
		{
			return;  // someone else's UI interaction
		}
		Event = bOn ? EInputEvent::DemoOn : EInputEvent::DemoOff;
	}
	else if (StreamCode::Ids.IsTakeover(Type))
	{
		Event = EInputEvent::Takeover;
	}
	else
	{
		return;
	}
	FScopeLock Guard(&InputLock);
	if (PendingInput.Num() < StreamCode::MaxPendingInput)
	{
		PendingInput.Add(Event);
	}
}

void UStreamCodeSubsystem::ProcessInput()
{
	TArray<EInputEvent> Events;
	{
		FScopeLock Guard(&InputLock);
		Swap(Events, PendingInput);
	}
	for (EInputEvent Event : Events)
	{
		switch (Event)
		{
		case EInputEvent::DemoOn: SetDemo(true, false); break;
		case EInputEvent::DemoOff: SetDemo(false, false); break;
		case EInputEvent::Takeover: if (bDemo) { SetDemo(false, true); } break;
		}
	}
}

void UStreamCodeSubsystem::SetDemo(bool bOn, bool bNotifyPlayer)
{
	if (bDemo == bOn)
	{
		return;
	}
	bDemo = bOn;
	if (bNotifyPlayer)
	{
		TSharedRef<FJsonObject> Json = MakeShared<FJsonObject>();
		Json->SetStringField(TEXT("type"), TEXT("demo"));
		Json->SetBoolField(TEXT("on"), bOn);
		SendJson(Json);
	}
	if (bOn)
	{
		OnDemoRequested.Broadcast();
	}
	else
	{
		OnDemoStopped.Broadcast();
	}
}

void UStreamCodeSubsystem::FlushErrors(double Now)
{
	if (!ErrorOutput)
	{
		return;
	}
	ErrorTokens = FMath::Min(StreamCode::ErrorBurst, ErrorTokens + static_cast<float>(Now - LastErrorTime) * StreamCode::ErrorsPerSecond);
	LastErrorTime = Now;
	const int32 Budget = FMath::FloorToInt32(ErrorTokens);
	if (Budget <= 0)
	{
		return;
	}
	TArray<FString> Lines;
	ReportedDrops += ErrorOutput->Take(Budget, Lines);
	if (ReportedDrops > 0 && Lines.Num() < Budget)
	{
		Lines.Add(FString::Printf(TEXT("%d more Unreal errors were dropped"), ReportedDrops));
		ReportedDrops = 0;
	}
	for (const FString& Line : Lines)
	{
		TSharedRef<FJsonObject> Json = MakeShared<FJsonObject>();
		Json->SetStringField(TEXT("type"), TEXT("error"));
		Json->SetStringField(TEXT("message"), Line);
		SendJson(Json);  // errors with no connected streamer are dropped
		ErrorTokens -= 1.f;
	}
}

#if STREAMCODE_PS1_DEPRECATED
PRAGMA_ENABLE_DEPRECATION_WARNINGS
#endif
