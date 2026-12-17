# Unreal Engine 5 bridge

## Install and enable

Copy `Plugins/StreamCode` into `<project>/Plugins/StreamCode`. Enable **Stream Code** and Epic's **Pixel Streaming** plugin in Edit → Plugins, restart, regenerate project files if needed, and compile. The runtime module depends on PixelStreaming. UE 5.4+ is intended; verify API signatures against the exact engine minor version.

## Build and launch

Build the project from its `.uproject` or IDE. Start the Epic Pixel Streaming signalling server from the matching engine distribution's `Engine/Plugins/Runtime/PixelStreaming/Resources/WebServers/SignallingWebServer` scripts, listening on port 8888. Launch the packaged game with `-PixelStreamingURL=ws://127.0.0.1:8888 -RenderOffScreen -ResX=1280 -ResY=720`.

Serve this directory's `player/` through Stream Code's preview server. The player uses Epic's UE 5.5 frontend package from jsDelivr, connects to `ws://127.0.0.1:8888` by default, and exposes a canvas mirror so browser screenshots and marks use capturable canvas pixels. Configure `<project>/.streamcode/engine.json` as:

```json
{"engine":"unreal","player":"StreamCodePlayer","signalling":"ws://127.0.0.1:8888"}
```

Copy `player/` to `<project>/StreamCodePlayer` or another path the preview server exposes, and set `player` to its served URL/path.

## Mark objects and demo mode

In Blueprint, get the `Stream Code Subsystem` from the Game Instance and call `Mark` with a unique name, actor, and shape (for example `box` or `outline`). Call `Unmark` when the actor is no longer relevant. Add a `Stream Code Target Component` to an actor to register it automatically on BeginPlay and remove it on EndPlay. In C++, call `GetGameInstance()->GetSubsystem<UStreamCodeSubsystem>()->Mark(TEXT("player"), Actor, TEXT("box"));`. Bind `OnDemoRequested` and `OnDemoStopped` to pause/resume gameplay or show a controlled demo.

## Live Coding loop

Keep the editor open and use Live Coding (Ctrl+Alt+F11) after each supported C++ edit so agents see the newest build. Restart the editor after UHT/reflection changes, module/build rule changes, or a failed hot reload; package and relaunch the game after compile changes to a standalone build.
