#pragma once
#include "CoreMinimal.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "Tickable.h"
#include "StreamCodeSubsystem.generated.h"
UCLASS()
class STREAMCODE_API UStreamCodeSubsystem : public UGameInstanceSubsystem, public FTickableGameObject
{
 GENERATED_BODY()
public:
 UFUNCTION(BlueprintCallable, Category="Stream Code") void Mark(FName Name, AActor* Actor, FName Shape);
 UFUNCTION(BlueprintCallable, Category="Stream Code") void MarkComponent(FName Name, UPrimitiveComponent* Component, FName Shape);
 UFUNCTION(BlueprintCallable, Category="Stream Code") void Unmark(FName Name);
 DECLARE_DYNAMIC_MULTICAST_DELEGATE(FStreamCodeDemoEvent);
 UPROPERTY(BlueprintAssignable) FStreamCodeDemoEvent OnDemoRequested;
 UPROPERTY(BlueprintAssignable) FStreamCodeDemoEvent OnDemoStopped;
 virtual void Initialize(FSubsystemCollectionBase& Collection) override;
 virtual void Deinitialize() override;
 virtual void Tick(float DeltaSeconds) override;
 virtual TStatId GetStatId() const override { RETURN_QUICK_DECLARE_CYCLE_STAT(UStreamCodeSubsystem, STATGROUP_Tickables); }
 virtual bool IsTickable() const override { return !HasAnyFlags(RF_ClassDefaultObject); }
private:
 struct FMark { TWeakObjectPtr<UObject> Object; FName Shape; };
 TMap<FName,FMark> Marks;
};
