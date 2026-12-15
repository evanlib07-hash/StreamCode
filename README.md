# Larp Code

**Main** puts chat beside a live game preview. Follow each agent’s task, token usage and code changes in the cards below the game.

![Main replay showing six agents building Harbor City](docs/sidecar.png)

## Install and open

On Windows x64, download [Larp Code Setup.exe](<install/Larp Code Setup.exe?raw=1>) and leave **Open Larp Code** checked. The installer is unsigned. It runs under the current Windows account, adds a Start menu shortcut and uses Microsoft Edge WebView2. Larp Code checks for Node.js and Codex on first launch and downloads missing tools to your local app data directory. Complete any ChatGPT sign-in yourself.

To have a coding agent do the setup, give it access to this private repo and send this line.

> Set up https://github.com/evanlib07-hash/larp-code on my computer and open Main. Follow the repo’s setup instructions and leave any sign-in to me.

An agent on Windows can clone the repository and run the following from its root in PowerShell. This verifies the installer against the packaged SHA-256 checksum, installs the desktop app and requests launch.

```powershell
& '.\Install.ps1'
```

If Windows blocks unsigned applications, keep your security settings in place. Use **Start Larp Code.cmd** in the source checkout for the same workspace in a standalone Edge or Chrome window. The native installer remains optional.

See [SETUP.md](SETUP.md) for the browser version on other systems, project setup, video prompts and troubleshooting.

## Try Main

[![Agent cursors follow a kart as its spoiler and track markings change.](marketing/intro/out/larp-code-intro.gif)](marketing/intro/out/larp-code-intro-nourl.mp4?raw=1)

[Watch the one-minute introduction](marketing/intro/out/larp-code-intro-nourl.mp4?raw=1) to see agents rebuild Skyberry in 3D, add a spoiler to the Neon Loop kart and hand over the controls after testing. The video replays two recorded builds.

Run from the source checkout to try these features. The bundled Windows installer is from the previous release.

- In an agent preview, click the game to play and use **Watch demo** to return to automatic playback. Hover a version to watch its clip, click it for a larger view, or select **Play build** to watch the whole sequence.
- Download [Sidecar.html](Sidecar.html?raw=1) and open it locally. This sample is simulated and uses no account or model tokens.
- Click **Connect** for a local game URL or choose a game window in the system picker. Window sharing is video only. The preview stays separate from prompts.
- Drag the game badge to float the preview over the workspace. Resize from the bottom right or double-click the badge to dock. Use the diagonal arrow for a separate window with **Always on top** on Windows.
- Drag the dividers to resize chat, game and agents. Double-click a divider to reset it. Press **F11** for full screen.
- Select an agent card for details. During a live build, hover it to highlight that agent’s work and versions.
- **Full talk** centers the prompt, plan and game one at a time. Tap or hold **F8** to dictate. Use **Transcript** to review the chat.
- **Ideas** collects suggestions and votes from Twitch or YouTube. Add a quoted suggestion to your draft, edit it and decide whether to send it.
- Use the microphone or **Ctrl+Shift+M** to dictate up to a minute of editable text. The first use offers a one-time download for local English recognition. Windows users can also select the installed Windows recognizer if the model is missing.
- The shield under the prompt offers **Read only**, **Default permissions**, **Approve for me** and **Full access**. Full access permits changes outside the project without prompting and requires explicit confirmation.
- Select **Style** for Terminal, Arcade or Broadcast. Press **Ctrl+Shift+S** for **Stream safe** before capturing the window. It hides chat and filters Studio labels. Check the game pixels yourself. Pause capture before revealing private details or approvals.
- Use the video button next to the paperclip to record a screen, use the camera or attach a clip. Review the sampled frames and sound before sending. Models without audio support receive the locally transcribed narration.

## Build and test

The [desktop build guide](packaging/README.md) covers WebView2, NSIS, dependency checksums and the isolated installer test. Use Node 22 or newer. `npm ci` installs the browser test tools and optional `transcribe-cpp` native runtime. The server loads speech support on demand. See [local dictation](SETUP.md#dictate-a-prompt) for platform requirements.

```sh
npm ci
npm test
node scripts/stream-lab.mjs
node setup.mjs --check
```

Run `npm run test:ui` with Chrome or Edge installed. The video check and `node scripts/sidecar-check.mjs --record` need FFmpeg. Set `FFMPEG` to its executable if it is unavailable on your path. The [handoff](HANDOFF.md) explains the replay and known platform limits.

The chat layout adapts [T3 Code](https://github.com/pingdotgg/t3code) under its [MIT license](public/studio/T3-Code.LICENSE). Bundled fonts include [Geist](public/studio/Geist.LICENSE), [Inter](public/studio/Inter.LICENSE), [Barlow Condensed](public/studio/Race.LICENSE) and [JetBrains Mono](public/stream/fonts/jetbrains-mono.LICENSE).
