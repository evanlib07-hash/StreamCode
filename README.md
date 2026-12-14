# Larp Code

Code in a chat while your audience watches the agents work. Stack gives each agent a color, a terminal and a live token count. The main strip shows total tokens, subagents, tool calls and changed files.

![Stack replay showing six agents building Harbor City](docs/stack.png)

## Install and open

On Windows x64, download [Larp Code Setup.exe](<install/Larp Code Setup.exe?raw=1>) and leave **Open Larp Code** checked. The installer is unsigned. It runs under the current Windows account, adds a Start menu shortcut and uses Microsoft Edge WebView2. Larp Code checks for Node.js and Codex on first launch and downloads missing tools to your local app data directory. Complete any ChatGPT sign-in yourself.

To have a coding agent do the setup, give it access to this private repo and send this line.

> Set up https://github.com/evanlib07-hash/larp-code on my computer and open Stack. Follow the repo’s setup instructions and leave any sign-in to me.

An agent on Windows can clone the repository and run the following from its root in PowerShell. This verifies the installer against the packaged SHA-256 checksum, installs the desktop app and requests launch.

```powershell
& '.\Install.ps1'
```

If Windows blocks unsigned applications, keep your security settings in place. Use **Start Larp Code.cmd** in the source checkout for the same workspace in a standalone Edge or Chrome window. The native installer remains optional.

See [SETUP.md](SETUP.md) for the browser version on other systems, project setup, video prompts and troubleshooting.

## Try Stack

- Open **Replay** or download [Stack.html](Stack.html?raw=1) and open it locally. This sample is simulated and uses no account or model tokens.
- Choose a project, then ask Codex to do some work. The lead agent has a single terminal until it delegates tasks. Select a terminal for details. Subagent counts reflect reported activity.
- Drag the divider to resize the split, or double-click it to reset. Switch between **Chat**, **Split view** and **Agents only**. Press **F11** for full screen.
- Use the microphone or **Ctrl+Shift+M** to dictate up to a minute of editable text. On Windows, recognition runs on your PC.
- The shield under the prompt offers **Read only**, **Default permissions**, **Approve for me** and **Full access**. Full access permits changes outside the project without prompting and requires explicit confirmation.
- Watch each agent's latest code changes in its terminal. Stream them with **Show code diffs in terminals** only when sharing the code is appropriate.
- Select **OBS** in a thread to copy its local Browser Source URL. Choose **Show agents and stats only** to omit prompt and reply text. Review agent labels and filenames before streaming.
- Use the video button next to the paperclip to record a screen, use the camera or attach a clip. Review the sampled frames and optional audio before sending or queuing a prompt.

## Build and test

The [desktop build guide](packaging/README.md) covers WebView2, NSIS, dependency checksums and the isolated installer test. Node 22 or newer can run the workspace and unit tests without installing npm dependencies.

```sh
node --test tests/*.test.mjs
node scripts/stream-lab.mjs
node setup.mjs --check
```

For optional UI checks, run `npm install` and `npm run test:ui` with Chrome or Edge installed. Video checks need FFmpeg. Set `FFMPEG` to its executable if you are outside Windows x64.

The chat layout adapts [T3 Code](https://github.com/pingdotgg/t3code) under its [MIT license](public/studio/T3-Code.LICENSE). Bundled fonts include [Inter](public/studio/Inter.LICENSE) and [JetBrains Mono](public/stream/fonts/jetbrains-mono.LICENSE).
