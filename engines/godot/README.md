# Stream Code for Godot

A Godot 4.3+ addon that makes a Godot web export behave like any other Stream Code preview: named object marks, demo mode and error reporting. It calls the `window.streamcode` API that Stream Code injects into the preview page. On desktop and in the editor it does nothing.

## Install

1. Copy `addons/streamcode/` into the project's `addons/` folder.
2. Enable **Stream Code** under Project > Project Settings > Plugins. This registers the `StreamCode` autoload.
3. Install Godot's web export templates (Editor > Manage Export Templates). Web exports need the Compatibility renderer.
4. Copy `addons/streamcode/export_presets.cfg` to the project root if the project has no **Web** preset. The menu item below does this for you.

Without the editor, add these lines to `project.godot` instead of step 2:

```ini
[autoload]
StreamCode="*res://addons/streamcode/streamcode.gd"

[editor_plugins]
enabled=PackedStringArray("res://addons/streamcode/plugin.cfg")
```

## Build

Stream Code serves `<project>/build/web`. Export from the project folder:

```sh
godot --headless --path <project> --export-release "Web" build/web/index.html
```

Or use Project > Tools > **Stream Code: Export web**. Keep the empty `build/.gdignore` so the editor doesn't import the exported files. Re-export after every change. The preview reloads when `build/web` changes.

The sample preset:

- exports to `build/web/index.html` with the custom shell `res://addons/streamcode/shell.html`
- turns off thread support (`variant/thread_support=false`), so the page needs no COOP/COEP headers and runs in the preview iframe as is

A threaded build (`variant/thread_support=true`) needs `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` on every response. Only use it if the game truly needs threads and the preview server sends those headers.

The shell fills the iframe with the canvas, keeps WebGL frames for screenshots (`preserveDrawingBuffer`) and forwards Godot's error output to Stream Code. If you use your own shell, copy the first inline `<script>` from `shell.html` and the `onPrintError` handler.

## Naming objects

Give every object a player could point at a short, stable name: letters, digits, `_`, `-` and `.`, up to 64 characters. Use the names people would say: `player`, `boss`, `door-2`, `score`.

Add a **StreamCodeTarget** node under a `Node2D`, `Node3D` or `Control` and set `mark_name` (empty uses the parent's node name, cleaned up). It marks its parent every frame. `shape` is `ellipse` (default), `outline` or `box`.

From code:

```gdscript
StreamCode.mark("boss", $Boss)              # call each frame while it moves
StreamCode.mark("score", $HUD/Score, "box")
StreamCode.unmark("boss")                   # when it dies or is collected
```

Bounds come from sprites, polygons and collision shapes in 2D, the size of a Control, and the visual instances' AABBs projected through the current `Camera3D` in 3D. They are converted to canvas backing pixels after stretch mode and content scale.

## Demo mode

Stream Code asks for a short attract loop with `?demo=1` or `window.streamcodeDemo()`. Real input ends it.

```gdscript
func _ready():
	StreamCode.demo_requested.connect(_start_bot)
	StreamCode.demo_stopped.connect(_stop_bot)
	if StreamCode.demo:
		_start_bot()
```

Drive the demo from game code, not `Input.parse_input_event`, since any key, button or touch event stops demo mode. Call `StreamCode.stop_demo()` to end it yourself.

## Errors and viewport

With the sample shell, `push_error`, engine errors and script errors appear in Stream Code's error list with their `res://` file and line. `StreamCode.report_error("message")` reports anything else.

`StreamCode.visible` is false while a clip covers the preview, and `StreamCode.pixel_ratio` is the device pixel ratio times the preview's fit scale. `viewport_changed` fires when either changes. Pause expensive work while hidden.

## Example

`example/` is a tiny 2D project: a player with a `StreamCodeTarget`, a labeled hint and a demo loop. Copy `addons/` into it, then export:

```sh
cp -R addons example/
mkdir -p example/build/web
godot --headless --path example --export-release "Web" build/web/index.html
```

## Files

- `addons/streamcode/plugin.gd`: autoload registration and the export menu item
- `addons/streamcode/streamcode.gd`: the `StreamCode` autoload
- `addons/streamcode/target.gd`: `StreamCodeTarget`
- `addons/streamcode/glue.js`: page glue, inlined in `shell.html` and `streamcode.gd` (kept identical by the tests)
- `addons/streamcode/shell.html`: custom HTML shell
- `addons/streamcode/export_presets.cfg`: sample Web preset

Tests: `node --test engines/godot/tests/*.test.mjs`.
