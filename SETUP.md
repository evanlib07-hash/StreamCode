# Launch Larp Code

## Windows desktop

Open **Larp Code Setup.exe** on a Windows x64 computer with Microsoft Edge WebView2 Runtime. The wizard installs the app for your Windows account and adds a Start menu shortcut. Leave **Open Larp Code** checked. This preview build is unsigned. The first launch checks for Node.js and Codex and installs missing components in your local app data folder. Complete any ChatGPT sign-in yourself.

## Build the native Mac app

Use macOS 13 or later with Xcode Command Line Tools installed. Run `xcode-select --install` first if you need the tools. Quit any older Larp Code window after saving drafts, then run these commands from the repository root.

```sh
sh desktop/mac/build.sh
open "$HOME/Applications/Larp Code.app"
```

The build creates a locally signed WebKit app for this Mac. To keep an older copy, pass a different output path such as `sh desktop/mac/build.sh "$HOME/Applications/Larp Code Preview.app"`. The app uses this checkout and runs `sh setup.sh --no-open` at launch. Keep the checkout in place and rebuild if you move it. If startup fails, see `~/Library/Logs/Larp Code.log`. For agent screenshots and video clips, install Chrome or Edge in `/Applications`.

You can check the controls without sending a prompt.

- **Dictation** depends on WebKit speech recognition and microphone permission. If in-app recognition is unavailable, click the prompt field and use the Dictation shortcut configured in **System Settings → Keyboard**. Discard any sample draft.
- **Attach files** opens the Mac file picker. Select a text file and an image, verify both appear as attachments and remove them.
- **Pop out** opens the preview in a floating window. Close it or click **Dock here** to return. The separate window needs WebKit's BroadcastChannel support.
- **Full screen** for the workspace uses **Control+Command+F**. The expand button over the preview uses WebKit's element full screen. Press **Escape** to leave it.
- **Share a game window** is hidden when WebKit lacks `getDisplayMedia`. For window sharing on those Macs, open the browser workspace in Chrome or Edge.

## Preview a game in Sidecar

**Sidecar** opens with chat on the left, the game on the right and agent cards underneath it. Choose a project and send a prompt. Select a card to inspect the agent’s work, token count and latest reported code changes.

Choose **Connect** over the preview to load a local game running at an address like `http://127.0.0.1:5173`. Embedded games run in a sandbox. Some games need storage, JavaScript modules or permissions the sandbox blocks. If your browser supports window sharing, choose **Share a game window** and select the running game in the system picker. This displays the picture without audio. The preview stays on your computer and is separate from video prompts. Use **Source** to stop sharing. Switching layouts or projects also stops capture.

Drag the preview badge to float the game inside the workspace. Move it by that badge and resize it from the lower-right corner. Double-click the badge to dock. The diagonal arrow opens a separate resizable window you can move to another monitor. Windows has an **Always on top** checkbox. Click **Dock here** in Sidecar or close the floating window to return. A game loaded by URL reloads when it changes windows.

Drag the divider below the game to give more room to the agents. Double-click the divider to reset it. The app remembers the split and your last choice of Sidecar or Stack.

## Use Stack

Select **Stack** for a full grid of agent terminals next to the chat. The lead gets its own terminal until it delegates work. Each worker then gets a color and a terminal. Select a terminal or the lead to inspect its task, token usage, tool calls, files and time. Arrow keys move between terminals. Escape closes the details. All counts come from the session's reported activity. An ordinary solo task can finish with zero subagents.

Choose **Agents only** to fill the window with Stack. Use **Chat** for a wider conversation and **Stack** to return. **Ctrl+K** searches threads, **Ctrl+Shift+N** starts one and **F11** toggles full screen in the desktop app.

Drag the handle between chat and Stack. Double-click it to reset the split. With the handle focused, use the left and right arrows for small adjustments, **Shift** plus an arrow for larger ones, or **Enter** to reset. The native app remembers the size and position of each window. Narrow windows let you switch between chat and agents.

## Dictate a prompt

Select the microphone or press **Ctrl+Shift+M**. Speak for up to a minute, then click the checkmark or press the shortcut again to turn speech into editable text. **Escape** discards the recording. Dictation inserts at the cursor or replaces a selection. Check the text and press **Enter** to send or queue it.

Windows uses the installed speech recognizer on your PC. The local service processes the recording in memory. Only the text you choose to send reaches Codex. If recognition is unavailable, check microphone access and your installed speech language. Windows voice typing is another option with **Windows+H** in the prompt field. Other platforms ask before using browser speech recognition, which may use an online service.

## Choose permissions

Open the shield below the prompt. Each change applies to the next prompt. A queued follow-up keeps the choice made when it was queued.

| Setting | What Codex can do |
| --- | --- |
| Read only | Inspect files in a read-only sandbox. |
| Default permissions | Edit project files and ask you for additional permissions. |
| Approve for me | Use Codex automatic review to approve or deny supported requests. Other questions can still require a reply. |
| Full access | Run commands, edit or delete files outside the project and use the network without asking. |

**Full access** requires confirmation for this chat. The selection resets when you switch chats or reload. Changing the selector cannot revoke access for work already sent. Stop the task if you need to interrupt it. A provider or machine policy can still restrict these modes.

## Stream in OBS

Capture the app window in OBS to include Sidecar and the game. Check for private details in the workspace first. For the separate Stack view, open a thread, select **OBS** and copy the URL into a 1920 × 1080 Browser Source on the same computer. **Show agents and stats only** leaves the conversation out of the display response. This option starts checked when you open OBS from **Agents only**. Stack shows brief red and green excerpts from reported file edits. **Draft** marks a proposed edit. **Diff** marks a reported change. The OBS feed omits code excerpts until you check **Show code diffs in terminals** and use that new URL. Excerpts can reveal private code even with chat hidden. Check the preview before going live. Agent names, task descriptions and filenames can still contain private information. The link is scoped to this thread. Copy a new one to broadcast a different thread.

## Try the replay

Open **Sidecar.html** offline or use **Replay** in the app. The example uses simulated activity and sends no model requests. Press **Space** to pause, jump between five build stages or toggle **Rain** and **Boost**. Choose **Stack** to inspect the sample terminals. Use **Open app** to return to your live workspace from the in-app replay.

## Source checkout

The desktop build instructions are in `packaging/README.md` in the source tree. For browser access from a source checkout, double-click **Start Larp Code.cmd** on Windows or run this in PowerShell.

```powershell
& '.\Start Larp Code.cmd'
```

On macOS or Linux, run the following in the source folder to use the browser version.

```sh
sh setup.sh
```

If [Node.js 22 or newer](https://nodejs.org/en/download) is installed you can also run `node setup.mjs` directly. Both launchers check for Node. If missing, they download the [official Node 24 archive](https://nodejs.org/dist/latest-v24.x/) for your processor, check its SHA-256 against the published manifest and extract it to the app’s private runtime directory. This leaves your system PATH unchanged.

The launcher checks for the [Codex CLI](https://developers.openai.com/codex/cli/) on your PATH, in the Windows Codex app and in Larp Code’s private tools directory. If missing, it uses npm to install `@openai/codex` privately. The live app runs without any development dependencies.

Project files stay in the folders you choose. Chat history and patches are stored locally in the Larp Code folder under your local app data directory. Submit tasks only for folders you trust. Select **Open diff** below a completed edit to review the patch.

The browser launcher prints the loopback address, normally [127.0.0.1:4174](http://127.0.0.1:4174/). If that port belongs to another app it selects an available one. The desktop and browser clients can share a running workspace. Closing the window leaves the local server running. The installer keeps projects and history separate from your program files. Uninstalling keeps your projects, conversations and Codex sign-in on this computer.

## Video prompts

Click the video icon beside the paperclip to record your screen or camera, or choose a clip up to 60 seconds long. You can also drag a video into chat. Review the preview and click **Attach clip**. Type a question if you like, then send or queue it. Click the attached thumbnail to review it again.

The original video stays in the browser. Codex receives up to ten sampled frames with timestamps. With a model that supports audio, you can opt in to recording your microphone or including an uploaded clip’s audio. Screen recording captures no system audio. Review the frames and audio for private details before sending. Larp Code saves the clip name, length, frame count and audio indicator in your local chat. Codex manages its own thread history.

For recording, use a browser that supports the selected source, such as desktop Edge or Chrome. Allow camera, microphone or screen access only for the source you want to use. File selection also works without capture permissions.

## First sign-in

Codex manages your ChatGPT sign-in. If prompted, use the account button in Larp Code and complete sign-in in your own browser. Keep credentials out of agent messages. If your CLI uses an API key, switch to ChatGPT with `codex login` and reconnect. The launcher only checks sign-in status. It sends no prompts.

## Options

Append any of these options to either command.

| Option | Effect |
| --- | --- |
| `--check` | Check Node, Codex sign-in and app availability without installing or starting anything. |
| `--dry-run` | Print what setup finds and the address it would use. |
| `--browser` | Open a browser tab instead of an app window. |
| `--no-open` | Start or reuse the server and print its URL without opening a window. |
| `--no-install` | Skip automatic installation. |
| `--port 4330` | Prefer another port on first launch. An already running workspace takes precedence. |

## Troubleshooting

- If Windows blocks unsigned apps, keep the security settings in place. From the source folder, use **Start Larp Code.cmd** for the Edge or Chrome workspace.
- If the app cannot open a window, paste the printed address into your browser on the same computer.
- If another agent started the server from a sandbox, use the desktop launcher outside that sandbox so it can discover your running workspace and existing sign-in.
- For a custom CLI installation, set `CODEX_BIN` to the full path of the native Codex executable. On Windows, point it at `codex.exe`.
- The local data directory is `%LOCALAPPDATA%\Larp Code` on Windows and `~/.local/share/Larp Code` elsewhere. Keep this directory private. If a different version already runs, finish any active tasks and close that server before switching versions.
