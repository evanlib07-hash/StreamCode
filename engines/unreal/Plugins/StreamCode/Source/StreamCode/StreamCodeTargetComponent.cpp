#include "StreamCodeTargetComponent.h"

#include "Engine/GameInstance.h"
#include "Engine/World.h"
#include "GameFramework/Actor.h"
#include "StreamCodeSubsystem.h"

UStreamCodeTargetComponent::UStreamCodeTargetComponent()
{
	PrimaryComponentTick.bCanEverTick = false;
}

UStreamCodeSubsystem* UStreamCodeTargetComponent::GetSubsystem() const
{
	const UWorld* World = GetWorld();
	const UGameInstance* GameInstance = World ? World->GetGameInstance() : nullptr;
	return GameInstance ? GameInstance->GetSubsystem<UStreamCodeSubsystem>() : nullptr;
}

void UStreamCodeTargetComponent::BeginPlay()
{
	Super::BeginPlay();
	AActor* Owner = GetOwner();
	UStreamCodeSubsystem* Subsystem = GetSubsystem();
	if (!Owner || !Subsystem)
	{
		return;
	}
	MarkedName = Name.IsNone() ? Owner->GetFName() : Name;
	Subsystem->Mark(MarkedName, Owner, Shape);
}

void UStreamCodeTargetComponent::EndPlay(const EEndPlayReason::Type EndPlayReason)
{
	if (!MarkedName.IsNone())
	{
		if (UStreamCodeSubsystem* Subsystem = GetSubsystem())
		{
			Subsystem->Unmark(MarkedName);
		}
		MarkedName = NAME_None;
	}
	Super::EndPlay(EndPlayReason);
}
