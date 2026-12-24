# Unreal Engine 5 bridge

## Install and enable

Copy `Plugins/StreamCode` into `<project>/Plugins/StreamCode`. Enable **Stream Code** and Epic's **Pixel Streaming** plugin in Edit → Plugins, restart, regenerate project files if needed, and compile. The runtime module depends on PixelStreaming, PixelStreamingInput and Json. UE 5.4+ is required (older engines fail with a compile-time `#error`). It targets Pixel Streaming v1, not PixelStreaming2. Verify API signatures against your exact engine minor version.

## Build and launch

Build the project from its `.uproject` or IDE. Start the Epic Pixel Streaming signalling server from the matching engine distribution's `Engine/Plugins/Runtime/PixelStreaming/Resources/WebServers/SignallingWebServer` scripts, with its streamer port on 8888 and its player HTTP/WebSocket port on 80. Launch the packaged game with `-PixelStreamingURL=ws://127.0.0.1:8888 -RenderOffScreen -ResX=1280 -ResY=720`.

Serve this directory's `player/` through Stream Code's preview server. The player uses a bundled copy of Epic's UE 5.5 frontend package (`player/pixelstreaming.js`, `@epicgames-ps/lib-pixelstreamingfrontend-ue5.5` 1.3.0), connects to `ws://127.0.0.1:80` by default, and exposes a canvas mirror so browser screenshots and marks use capturable canvas pixels. Configure `<project>/.streamcode/engine.json` as:

```json
{"engine":"unreal","player":"StreamCodePlayer","signalling":"ws://127.0.0.1:80"}
```

Copy `player/` to `<project>/StreamCodePlayer` or another path the preview server exposes, and set `player` to its served URL/path.

## Mark objects, demo mode and errors

`UStreamCodeSubsystem` is a Game Instance subsystem. About 30 times a second it projects the 8 corners of each marked object's bounds through the first local player controller, clamps the box to the viewport and, when it changed (and once a second regardless, so reloaded players catch up), sends a Pixel Streaming response:

| Unreal → player | Meaning |
| --- | --- |
| `{"type":"mark","name","x","y","w","h","vw","vh","shape"}` | Box in Unreal viewport pixels (`vw`×`vh`). `shape` is omitted when empty. |
| `{"type":"unmark","name"}` | Object unmarked, destroyed or the subsystem shut down. |
| `{"type":"error","message"}` | An `Error`/`Fatal` log line (max 5/s, burst 10, repeats collapsed). |
| `{"type":"demo","on":false}` | Real player input reached the game during a demo. |

The player page scales marks to its canvas and calls `streamcode.mark(name, rect, canvas, shape)`, or `streamcode.mark(name, null)` for `unmark`. Its `window.streamcodeDemo()` sends `emitUIInteraction({type:"demo",on:true})` and the cleanup sends `on:false`.

Names must match `[A-Za-z0-9_-][A-Za-z0-9_.-]{0,63}`; invalid names are logged and ignored. Shapes are `box` (default), `outline` or `ellipse`. The bridge clears the mark when its actor is hidden, its component becomes invisible, a bounds corner moves behind the camera, or the box moves fully off screen. It sends the mark again when the bounds become visible.

### Blueprint

- **Automatic:** add a **Stream Code Target** component to an actor. `Name` defaults to the actor's name and `Shape` to box. It marks the owner on BeginPlay and unmarks it on EndPlay.
- **Manual:** `Get Game Instance → Get Subsystem (Stream Code Subsystem)`, then `Mark` (Name, Actor, Shape), `Mark Component` (Name, Primitive Component, Shape) or `Unmark` (Name).
- **Demo:** bind `On Demo Requested` to start an AI driver or camera orbit and `On Demo Stopped` to hand control back. `Is Demo` reports the current state.

### C++

```cpp
#include "StreamCodeSubsystem.h"

void AMyKart::BeginPlay()
{
	Super::BeginPlay();
	if (UStreamCodeSubsystem* StreamCode = GetGameInstance()->GetSubsystem<UStreamCodeSubsystem>())
	{
		StreamCode->Mark(TEXT("player"), this, TEXT("box"));
		StreamCode->MarkComponent(TEXT("player-wheel"), WheelMesh, TEXT("ellipse"));
		StreamCode->OnDemoRequested.AddDynamic(this, &AMyKart::StartAutopilot);  // UFUNCTION()s
		StreamCode->OnDemoStopped.AddDynamic(this, &AMyKart::StopAutopilot);
	}
}

void AMyKart::EndPlay(const EEndPlayReason::Type Reason)
{
	if (UStreamCodeSubsystem* StreamCode = GetGameInstance()->GetSubsystem<UStreamCodeSubsystem>())
	{
		StreamCode->Unmark(TEXT("player"));
		StreamCode->Unmark(TEXT("player-wheel"));
	}
	Super::EndPlay(Reason);
}
```

Add `"StreamCode"` to your game module's dependencies to call it from C++.

### Demo takeover

The browser ends the demo on the first trusted pointer or key event (its cleanup sends `on:false`). The plugin also watches Pixel Streaming input. A `KeyDown`, `MouseDown`, `TouchStart` or `GamepadButtonPressed` message during a demo stops it, broadcasts `OnDemoStopped` and sends `{type:"demo",on:false}`, which the page re-dispatches as a `streamcode:unreal-demo` window event. Local input on the machine running the game (not through Pixel Streaming) does not stop the demo. Call your own stop logic for that case.

### Error forwarding

An output device is added to `GLog` in `Initialize` and removed in `Deinitialize`. It queues `Error`/`Fatal` lines from any thread (up to 32, truncated to 1000 characters) and the game thread sends them. Lines produced while no streamer is connected are dropped. A `Fatal` line usually crashes the process before the next tick, so expect it only rarely.

## Live Coding loop

Keep the editor open and use Live Coding (Ctrl+Alt+F11) after each supported C++ edit so agents see the newest build. Restart the editor after UHT/reflection changes, module/build rule changes, or a failed hot reload; package and relaunch the game after compile changes to a standalone build.
