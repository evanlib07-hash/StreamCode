using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.Callbacks;
using UnityEditor.Build.Reporting;
using UnityEngine;
namespace StreamCode.Editor
{
 public static class StreamCodeBuild
 {
  static string AutoKey => "StreamCode.AutoRebuild." + Application.dataPath;
  [MenuItem("Stream Code/Copy WebGL Template")]
  public static void CopyTemplate()
  {
   var package = UnityEditor.PackageManager.PackageInfo.FindForAssembly(typeof(StreamCodeBuild).Assembly);
   var source = Path.Combine(package.resolvedPath, "WebGLTemplates/StreamCode/index.html");
   var target = Path.Combine(Application.dataPath, "WebGLTemplates/StreamCode");
   Directory.CreateDirectory(target);
   File.Copy(source, Path.Combine(target, "index.html"), true);
   AssetDatabase.Refresh();
  }
  [MenuItem("Stream Code/Auto Rebuild on Script Change")]
  public static void ToggleAuto(){EditorPrefs.SetBool(AutoKey,!EditorPrefs.GetBool(AutoKey));}
  [MenuItem("Stream Code/Auto Rebuild on Script Change",true)]
  static bool ToggleAutoValidate(){Menu.SetChecked("Stream Code/Auto Rebuild on Script Change",EditorPrefs.GetBool(AutoKey));return true;}
  [DidReloadScripts]
  static void ScheduleRebuild()
  {
   if (!Application.isBatchMode && EditorPrefs.GetBool(AutoKey))
    EditorApplication.delayCall += () => { if (!BuildPipeline.isBuildingPlayer && !EditorApplication.isPlayingOrWillChangePlaymode) BuildWebGL(); };
  }
  [MenuItem("Stream Code/Build WebGL")]
  public static void BuildWebGL()
  {
   try { Build(); }
   catch (System.Exception error)
   {
    if (!Application.isBatchMode) throw;
    Debug.LogError("Stream Code WebGL build failed: " + error.Message);
    EditorApplication.Exit(1);
   }
  }
  static void Build()
  {
   if (!BuildPipeline.IsBuildTargetSupported(BuildTargetGroup.WebGL, BuildTarget.WebGL))
    throw new System.Exception("Add the Web (WebGL) Build Support module to this Unity version in Unity Hub.");
   var scenes = EditorBuildSettings.scenes.Where(s => s.enabled && File.Exists(s.path)).Select(s => s.path).ToArray();
   if (scenes.Length == 0) throw new System.Exception("Add at least one scene to the build list in Build Settings (Build Profiles in Unity 6).");
   var root = Directory.GetParent(Application.dataPath).FullName;
   CopyTemplate();
   var output = Path.Combine(root, "Builds/StreamCode/web");
   Directory.CreateDirectory(output);
   // The preview needs these settings. Put the project's own back afterwards.
   var compression = PlayerSettings.WebGL.compressionFormat;
   var fallback = PlayerSettings.WebGL.decompressionFallback;
   var template = PlayerSettings.WebGL.template;
   var exceptions = PlayerSettings.WebGL.exceptionSupport;
   BuildReport report;
   try
   {
    PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Gzip;
    PlayerSettings.WebGL.decompressionFallback = false;
    PlayerSettings.WebGL.template = "PROJECT:StreamCode";
    // By default a null reference or bad array index is not reported on the web.
    PlayerSettings.WebGL.exceptionSupport = WebGLExceptionSupport.FullWithoutStacktrace;
    report = BuildPipeline.BuildPlayer(new BuildPlayerOptions { scenes = scenes, locationPathName = output, target = BuildTarget.WebGL, targetGroup = BuildTargetGroup.WebGL, options = BuildOptions.None });
   }
   finally
   {
    PlayerSettings.WebGL.compressionFormat = compression;
    PlayerSettings.WebGL.decompressionFallback = fallback;
    PlayerSettings.WebGL.template = template;
    PlayerSettings.WebGL.exceptionSupport = exceptions;
   }
   if (report.summary.result != BuildResult.Succeeded) throw new System.Exception("Build " + report.summary.result + " with " + report.summary.totalErrors + " errors. See the log above.");
   Debug.Log("Stream Code WebGL build written to " + output);
  }
 }
}
