#pragma once
#include "CoreMinimal.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "StreamCodeSubsystem.generated.h"
UCLASS()
class STREAMCODE_API UStreamCodeSubsystem : public UGameInstanceSubsystem
{
 GENERATED_BODY()
public:
 UFUNCTION(BlueprintCallable, Category="Stream Code") void Mark(FName Name, AActor* Actor, FName Shape);
 UFUNCTION(BlueprintCallable, Category="Stream Code") void MarkComponent(FName Name, UPrimitiveComponent* Component, FName Shape);
 DECLARE_DYNAMIC_MULTICAST_DELEGATE(FStreamCodeDemoEvent);
 UPROPERTY(BlueprintAssignable) FStreamCodeDemoEvent OnDemoRequested;
 UPROPERTY(BlueprintAssignable) FStreamCodeDemoEvent OnDemoStopped;
 virtual void Initialize(FSubsystemCollectionBase& Collection) override;
 virtual void Deinitialize() override;
 virtual void Tick(float DeltaSeconds);
private:
 TMap<FName, TWeakObjectPtr<UObject>> Marks;
};
