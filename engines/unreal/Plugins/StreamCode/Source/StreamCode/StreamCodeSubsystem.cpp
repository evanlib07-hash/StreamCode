#include "StreamCodeSubsystem.h"
#include "Engine/Engine.h"
#include "Engine/GameViewportClient.h"
#include "GameFramework/Actor.h"
#include "Components/PrimitiveComponent.h"
#include "HAL/IConsoleManager.h"
#include "PixelStreaming/Public/PixelStreamingModule.h"
#include "PixelStreaming/Public/IPixelStreamingModule.h"
#include "PixelStreaming/Public/IPixelStreamingStreamer.h"
#include "Serialization/JsonSerializer.h"
#include "Dom/JsonObject.h"

void UStreamCodeSubsystem::Initialize(FSubsystemCollectionBase& Collection) { Super::Initialize(Collection); }
void UStreamCodeSubsystem::Deinitialize() { Marks.Empty(); Super::Deinitialize(); }
void UStreamCodeSubsystem::Mark(FName N,AActor* A,FName S){if(A)Marks.Add(N,A);}
void UStreamCodeSubsystem::MarkComponent(FName N,UPrimitiveComponent* C,FName S){if(C)Marks.Add(N,C);}
void UStreamCodeSubsystem::Tick(float) {
 if(!GEngine||!GEngine->GameViewport)return;
 FVector2D Size; GEngine->GameViewport->GetViewportSize(Size); if(Size.IsNearlyZero())return;
 for(auto It=Marks.CreateIterator();It;++It){UObject* O=It.Value().Get();FBox B(ForceInit);
  if(AActor* A=Cast<AActor>(O)) B=A->GetComponentsBoundingBox(); else if(auto* C=Cast<UPrimitiveComponent>(O)) B=C->Bounds.GetBox(); else {It.RemoveCurrent();continue;}
  FVector2D Lo(TNumericLimits<float>::Max()),Hi(-TNumericLimits<float>::Max()); bool Any=false;
  for(int i=0;i<8;i++){FVector P((i&1)?B.Max.X:B.Min.X,(i&2)?B.Max.Y:B.Min.Y,(i&4)?B.Max.Z:B.Min.Z);FVector2D Q;if(GEngine->GameViewport->GetGameViewport()->ProjectWorldLocationToScreen(P,Q)){Lo.X=FMath::Min(Lo.X,Q.X);Lo.Y=FMath::Min(Lo.Y,Q.Y);Hi.X=FMath::Max(Hi.X,Q.X);Hi.Y=FMath::Max(Hi.Y,Q.Y);Any=true;}}
  if(!Any)continue; auto J=MakeShared<FJsonObject>();J->SetStringField(TEXT("type"),TEXT("mark"));J->SetStringField(TEXT("name"),It.Key().ToString());J->SetNumberField(TEXT("x"),Lo.X);J->SetNumberField(TEXT("y"),Lo.Y);J->SetNumberField(TEXT("w"),Hi.X-Lo.X);J->SetNumberField(TEXT("h"),Hi.Y-Lo.Y);J->SetNumberField(TEXT("vw"),Size.X);J->SetNumberField(TEXT("vh"),Size.Y);
  FString Out;TSharedRef<TJsonWriter<>> W=TJsonWriterFactory<>::Create(&Out);FJsonSerializer::Serialize(J.ToSharedRef(),W);
  // Pixel Streaming streamer selection and SendPlayerMessage signature differ across UE5 releases; hookup in project integration.
 }
}
