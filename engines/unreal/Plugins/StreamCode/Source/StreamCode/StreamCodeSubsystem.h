#pragma once

#include "CoreMinimal.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "Tickable.h"
#include "StreamCodeSubsystem.generated.h"

class AActor;
class UPrimitiveComponent;
class IPixelStreamingStreamer;
class FStreamCodeErrorOutput;

DECLARE_DYNAMIC_MULTICAST_DELEGATE(FStreamCodeDemoEvent);

/**
 * Bridges an Unreal game to Stream Code's preview through Pixel Streaming.
 *
 * Marked actors/components are projected to screen rectangles and sent to the
 * player page as {type:"mark",name,x,y,w,h,vw,vh,shape}; Stream Code uses
 * them to point at objects in the stream. The player page can request a demo
 * with emitUIInteraction({type:"demo",on:true|false}), and Error/Fatal log
 * lines are forwarded as {type:"error",message}.
 */
UCLASS()
class STREAMCODE_API UStreamCodeSubsystem : public UGameInstanceSubsystem, public FTickableGameObject
{
	GENERATED_BODY()

public:
	/** Track an actor's component bounds under Name. Shape is "box" (default), "outline" or "ellipse". */
	UFUNCTION(BlueprintCallable, Category = "Stream Code")
	void Mark(FName Name, AActor* Actor, FName Shape = NAME_None);

	/** Track a single primitive component's bounds under Name. */
	UFUNCTION(BlueprintCallable, Category = "Stream Code")
	void MarkComponent(FName Name, UPrimitiveComponent* Component, FName Shape = NAME_None);

	/** Stop tracking Name and tell the player page to drop it. */
	UFUNCTION(BlueprintCallable, Category = "Stream Code")
	void Unmark(FName Name);

	/** True while the Stream Code player has requested a demo and nobody has taken over. */
	UFUNCTION(BlueprintPure, Category = "Stream Code")
	bool IsDemo() const { return bDemo; }

	/** Fired on the game thread when the player page asks the game to demo itself. */
	UPROPERTY(BlueprintAssignable, Category = "Stream Code")
	FStreamCodeDemoEvent OnDemoRequested;

	/** Fired when the demo ends (page request, or real player input arriving through Pixel Streaming). */
	UPROPERTY(BlueprintAssignable, Category = "Stream Code")
	FStreamCodeDemoEvent OnDemoStopped;

	// USubsystem
	virtual void Initialize(FSubsystemCollectionBase& Collection) override;
	virtual void Deinitialize() override;

	// FTickableGameObject
	virtual void Tick(float DeltaSeconds) override;
	virtual TStatId GetStatId() const override { RETURN_QUICK_DECLARE_CYCLE_STAT(UStreamCodeSubsystem, STATGROUP_Tickables); }
	virtual ETickableTickType GetTickableTickType() const override;
	virtual bool IsTickable() const override;
	virtual bool IsTickableWhenPaused() const override { return true; }
	virtual UWorld* GetTickableGameObjectWorld() const override;

private:
	struct FMarkRect
	{
		int32 X = 0, Y = 0, W = 0, H = 0, VW = 0, VH = 0;
		bool operator==(const FMarkRect& O) const { return X == O.X && Y == O.Y && W == O.W && H == O.H && VW == O.VW && VH == O.VH; }
	};
	struct FMarkEntry
	{
		TWeakObjectPtr<UObject> Object;
		FName Shape;
		bool bSent = false;
		FMarkRect Last;
	};

	void AddMark(FName Name, UObject* Object, FName Shape);
	void UpdateMarks();
	bool ProjectBounds(const FBox& Box, FMarkRect& Out) const;
	bool SendMark(FName Name, const FMarkEntry& Entry);
	void SendUnmark(FName Name);
	bool SendJson(const TSharedRef<class FJsonObject>& Json);
	TSharedPtr<IPixelStreamingStreamer> GetStreamer();
	void BindStreamer(const TSharedPtr<IPixelStreamingStreamer>& Streamer);
	void UnbindStreamer();
	void OnStreamerInput(uint8 Type, const TArray<uint8>& Data);
	void ProcessInput();
	void SetDemo(bool bOn, bool bNotifyPlayer);
	void FlushErrors(double Now);

	TMap<FName, FMarkEntry> Marks;
	bool bInitialized = false;
	bool bDemo = false;
	double LastMarkTime = 0.0;
	double LastResendTime = 0.0;
	double LastBindAttempt = -1.0;
	double LastErrorTime = 0.0;

	TWeakPtr<IPixelStreamingStreamer> BoundStreamer;
	FDelegateHandle InputHandle;

	// Written from Pixel Streaming's input thread, consumed in order on the game thread.
	enum class EInputEvent : uint8 { DemoOn, DemoOff, Takeover };
	FCriticalSection InputLock;
	TArray<EInputEvent> PendingInput;

	// Raw pointer: the type is private to the .cpp. Owned; deleted in Deinitialize.
	FStreamCodeErrorOutput* ErrorOutput = nullptr;
	float ErrorTokens = 0.f;
	int32 ReportedDrops = 0;
};
