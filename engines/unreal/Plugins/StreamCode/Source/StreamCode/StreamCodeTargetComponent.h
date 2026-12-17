#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "StreamCodeTargetComponent.generated.h"

/** Marks its owning actor for Stream Code while the actor is in play. */
UCLASS(ClassGroup = (StreamCode), meta = (BlueprintSpawnableComponent))
class STREAMCODE_API UStreamCodeTargetComponent : public UActorComponent
{
	GENERATED_BODY()

public:
	UStreamCodeTargetComponent();

	/** Mark name sent to Stream Code. Defaults to the owner's name when empty. */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Stream Code")
	FName Name;

	/** "box" (default when empty), "outline" or "ellipse". */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Stream Code")
	FName Shape;

protected:
	virtual void BeginPlay() override;
	virtual void EndPlay(const EEndPlayReason::Type EndPlayReason) override;

private:
	class UStreamCodeSubsystem* GetSubsystem() const;
	FName MarkedName;
};
