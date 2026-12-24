# Stream Code Unity Bridge

Use Unity 2022.3 LTS or Unity 6. Install with Package Manager using the Git URL to this repository and `?path=/engines/unity`, or add the bridge folder to `Packages/manifest.json` by its full path, with forward slashes:

```json
"com.streamcode.bridge": "file:C:/full/path/to/engines/unity"
```

The Unity version needs the **Web (WebGL) Build Support** module from Unity Hub, and the project needs at least one scene in its build list.

Unity only discovers WebGL templates under `Assets/WebGLTemplates`. The build command copies the package template there automatically. To refresh it manually, use **Stream Code → Copy WebGL Template**.

Build from the Unity project root:

```sh
Unity -batchmode -quit -projectPath <p> -executeMethod StreamCode.Editor.StreamCodeBuild.BuildWebGL
```

The build is written to `Builds/StreamCode/web`. The build uses its own compression, template and exception settings, then restores yours. Add `StreamCodeTarget` to an object with a Renderer (its own or on child objects), Collider, or RectTransform to mark it every frame. Set `objectName` to a short stable label such as `player`, `door`, or `health-bar`; agents should refer to that exact label. Or mark an object explicitly:

```csharp
StreamCode.StreamCode.Mark("player", playerRenderer);
StreamCode.StreamCode.Mark("boss", bossCollider, Camera.main, "ellipse");
```

`StreamCode.DemoRequested` fires on `?demo=1` and when the page calls `window.streamcodeDemo()`. Subscribe to it to run a deterministic demo; demo stops on user input and raises `StreamCode.DemoStopped`. The request arrives after the first scene has started, so subscribe in `Awake`, `OnEnable` or `Start`. Objects created later should also check `StreamCode.IsDemo`. In code outside the `StreamCode` namespace write the full name, such as `StreamCode.StreamCode.DemoRequested`. The bridge keeps the game running while the chat has the keyboard. Read `StreamCode.Visible` and skip expensive rendering or simulation while false; use `StreamCode.PixelRatio` for pixel-scaled effects.

After each successful build, the agent should open or refresh the live preview, inspect named objects, make any requested changes, and call `preview_ship` when the result is ready.
