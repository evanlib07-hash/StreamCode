using UnrealBuildTool;

public class StreamCode : ModuleRules
{
	public StreamCode(ReadOnlyTargetRules Target) : base(Target)
	{
		PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
		PublicDependencyModuleNames.AddRange(new[] { "Core", "CoreUObject", "Engine" });
		PrivateDependencyModuleNames.AddRange(new[] { "Json", "PixelStreaming", "PixelStreamingInput" });
	}
}
