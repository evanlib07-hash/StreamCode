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
   var root=Directory.GetParent(Application.dataPath).FullName;
   CopyTemplate();
   var output=Path.Combine(root,"Builds/StreamCode/web"); Directory.CreateDirectory(output);
   PlayerSettings.WebGL.compressionFormat=WebGLCompressionFormat.Gzip;
   PlayerSettings.WebGL.decompressionFallback=false;
   PlayerSettings.WebGL.template="PROJECT:StreamCode";
   var report=BuildPipeline.BuildPlayer(new BuildPlayerOptions { scenes=EditorBuildSettings.scenes.Where(s=>s.enabled).Select(s=>s.path).ToArray(), locationPathName=output, target=BuildTarget.WebGL, options=BuildOptions.None });
   if(report.summary.result!=BuildResult.Succeeded){ var message="Stream Code WebGL build failed: "+report.summary.result; if(System.Environment.GetCommandLineArgs().Contains("-batchmode")) EditorApplication.Exit(1); throw new System.Exception(message); }
  }
 }
}
