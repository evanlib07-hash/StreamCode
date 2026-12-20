# Stream Code Unity Bridge

Use Unity 2022.3 LTS or Unity 6. Install with Package Manager using the Git URL to this repository and `?path=/engines/unity`, or add the local package directory as a package dependency:

```json
"com.streamcode.bridge": "file:../engines/unity"
```

Unity only discovers WebGL templates under `Assets/WebGLTemplates`. The build command copies the package template there automatically. To refresh it manually, use **Stream Code → Copy WebGL Template**.

Build from the Unity project root:

```sh
Unity -batchmode -quit -projectPath <p> -executeMethod StreamCode.Editor.StreamCodeBuild.BuildWebGL
```

The build is written to `Builds/StreamCode/web`. Add `StreamCodeTarget` to an object with a Renderer, Collider, or RectTransform to mark it every frame. Set `objectName` to a short stable label such as `player`, `door`, or `health-bar`; agents should refer to that exact label. Or mark an object explicitly:

```csharp
StreamCode.StreamCode.Mark("player", playerRenderer);
StreamCode.StreamCode.Mark("boss", bossCollider, Camera.main, "ellipse");
```

`StreamCode.DemoRequested` fires on `?demo=1` and when the page calls `window.streamcodeDemo()`. Subscribe to it to run a deterministic demo; demo stops on user input and raises `StreamCode.DemoStopped`. Read `StreamCode.Visible` and skip expensive rendering or simulation while false; use `StreamCode.PixelRatio` for pixel-scaled effects.

After each successful build, the agent should open or refresh the live preview, inspect named objects, make any requested changes, and call `preview_ship` when the result is ready.
