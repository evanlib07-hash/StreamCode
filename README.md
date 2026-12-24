# Stream Code

**Build games live. Let chat watch the agents work.**

**Main** puts chat beside a live game preview. Follow each agent’s task, token usage and code changes in the cards below the game.

![Main replay showing six agents building Harbor City](docs/sidecar.png)

## Install and open

On Windows x64, run **Start Stream Code.cmd** from the checkout. On macOS or Linux, [clone the preview branch](SETUP.md#macos-desktop) and run `sh setup.sh`. The launcher checks for Node.js. Choose ChatGPT or Claude in the app and complete sign-in yourself.

Download the [Windows x64 installer](<install/Stream Code Setup.exe?raw=1>). From a Windows checkout, `& '.\Install.ps1'` verifies the included checksum and installs the preview. If Windows blocks the unsigned installer, keep your security settings and use the source launcher.

To have a coding agent do the setup, send this prompt from a session running on your Mac.

> Set up Stream Code from the `stream-code-preview` branch of https://github.com/evanlib07-hash/StreamCode. Follow AGENTS.md, open Main in my desktop session, and leave any sign-in to me.

See [SETUP.md](SETUP.md) for the browser version on other systems, project setup, video prompts and troubleshooting.

## Try Main

![Three agents build a neon racer, six agent cards update and a private prompt stays masked](marketing/intro/out/stream-code-intro.gif)

Watch the 17-second intro in [landscape](marketing/intro/out/stream-code-intro-nourl.mp4?raw=1) or [portrait](marketing/intro/out/stream-code-intro-vertical-nourl.mp4?raw=1). The [edit with a URL placeholder](marketing/intro/out/stream-code-intro.mp4?raw=1) is ready to customize. The original instrumental is generated with the video. See the [render notes](marketing/intro/NOTES.md) to make 4K masters or change the end card.

- In an agent preview, click the game to play and use **Watch demo** to return to automatic playback. Hover a version to watch its clip, click it for a larger view, or select **Play build** to watch the whole sequence.
- Download [Stream Code Replay.html](Stream%20Code%20Replay.html?raw=1) and open it locally. This sample is simulated and uses no account or model tokens.
- Click **Connect** for a local game URL or choose a game window in the system picker. Window sharing is video only. The preview stays separate from prompts.
- Drag the game badge to float the preview over the workspace. Resize from the bottom right or double-click the badge to dock. Use the diagonal arrow for a separate window with **Always on top** on Windows.
- Drag the dividers to resize chat, game and agents. Double-click a divider to reset it. Press **F11** for full screen.
- Select an agent card for details. During a live build, hover it to highlight that agent’s work and versions.
- **Full talk** centers the prompt, plan and game one at a time. Tap or hold **F8** to dictate. Use **Transcript** to review the chat.
- Use the microphone or **Ctrl+Shift+M** to dictate up to a minute of editable text. The first use offers a one-time download for local English recognition. Windows users can also select the installed Windows recognizer if the model is missing.
- The shield under the prompt offers **Read only**, **Default permissions**, **Approve for me** and **Full access**. Full access permits changes outside the project without prompting and requires explicit confirmation.
- **Private info** covers detected keys, emails, payment details and other sensitive text by default, even with chat visible. Toggle it with **Ctrl+Shift+H** (**⌘⇧H** on Mac). Copy buttons, saved chats and sent prompts retain the originals.
- Select **Style** for Terminal, Arcade or Broadcast. Press **Ctrl+Shift+S** for **Stream safe** before capturing the window. Stream safe hides the chat itself and filters Studio labels. Check the game pixels yourself. Pause capture before revealing private details or approvals.
- Use the video button next to the paperclip to record a screen, use the camera or attach a clip. Review the video and sound before sending. Your agent can look at any moment in the clip. Models without audio support receive the locally transcribed narration.

## Build and test

The [desktop build guide](packaging/README.md) covers WebView2, NSIS, dependency checksums and the isolated installer test. Use Node 22 or newer. `npm ci` installs the browser test tools and optional `transcribe-cpp` native runtime. The server loads speech support on demand. See [local dictation](SETUP.md#dictate-a-prompt) for platform requirements.

```sh
npm ci
npm test
npm run replay
node setup.mjs --check
```

Run `npm run test:ui` with Chrome or Edge installed. The video check and `node scripts/sidecar-check.mjs --record` need FFmpeg. Set `FFMPEG` to its executable if it is unavailable on your path. The [handoff](HANDOFF.md) explains the replay and known platform limits.

The chat layout adapts [T3 Code](https://github.com/pingdotgg/t3code) under its [MIT license](public/studio/T3-Code.LICENSE). Bundled fonts include [Geist](public/studio/Geist.LICENSE), [Inter](public/studio/Inter.LICENSE), [Barlow Condensed](public/studio/Race.LICENSE) and [JetBrains Mono](public/stream/fonts/jetbrains-mono.LICENSE).

## Game engine previews

Unity and Unreal support is experimental and has not been tested in a real Unity or Unreal project yet.

Open the engine project folder in Studio. Main detects the project and serves its web export or local streaming player. Follow the bridge guide for your engine to set up object marks, demo mode, and the build or streaming connection.

- [Unity WebGL](engines/unity/README.md)
- [Godot Web](engines/godot/README.md)
- [Unreal Pixel Streaming](engines/unreal/README.md)
