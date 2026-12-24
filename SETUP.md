# Launch Stream Code

## Windows desktop

Open [Stream Code Setup.exe](<install/Stream Code Setup.exe?raw=1>) on Windows x64 with Microsoft Edge WebView2 Runtime. The installer adds a Start menu shortcut for your account. Leave **Open Stream Code** checked to start the app. The first launch installs Node.js for your account if it is missing. Then choose ChatGPT or Claude under Accounts and complete sign-in yourself. Stream Code can add Codex or [Claude Code](https://code.claude.com/docs/en/setup) for you. If Windows blocks the unsigned installer, use [the source launcher](#source-checkout).

## macOS desktop

On Mac, clone the preview branch and open Main with the source launcher.

```sh
git clone --depth 1 --branch stream-code-preview https://github.com/evanlib07-hash/StreamCode.git Stream-Code
cd Stream-Code
sh setup.sh
```

The launcher opens Main in your browser. Choose ChatGPT or Claude under Accounts and complete sign-in yourself.

To build an app tied to your source checkout, use macOS 13 or later with Xcode Command Line Tools installed. Run `xcode-select --install` first if you need the tools. Quit any older Stream Code window after saving drafts, then run these commands from the repository root.

```sh
sh desktop/mac/build.sh
open "$HOME/Applications/Stream Code.app"
```

The build creates a locally signed WebKit app for this Mac. To keep an older copy, pass a different output path such as `sh desktop/mac/build.sh "$HOME/Applications/Stream Code Preview.app"`. The app uses this checkout and runs `sh setup.sh --no-open` at launch. Keep the checkout in place and rebuild if you move it. If startup fails, see `~/Library/Logs/StreamCode.log`. For agent screenshots and video clips, install Chrome or Edge in `/Applications`.

You can check the controls without sending a prompt.

- **Dictation** requires microphone permission and the [local speech runtime and model](#dictate-a-prompt). Try the microphone, review the transcript and discard your draft.
- **Attach files** opens the Mac file picker. Select a text file and an image, verify both appear as attachments and remove them.
- **Pop out** opens the preview in a floating window. Close it or click **Dock here** to return. The separate window needs WebKit's BroadcastChannel support.
- **Full screen** for the workspace uses **Control+Command+F**. The expand button over the preview uses WebKit's element full screen. Press **Escape** to leave it.
- **Share a game window** is hidden when WebKit lacks `getDisplayMedia`. For window sharing on those Macs, open the browser workspace in Chrome or Edge.

## Preview a game in Main

**Main** opens with chat on the left, the game on the right and agent cards underneath it. Choose a project and send a prompt. Select a card to inspect the agent’s work, token count and latest reported code changes.

Choose **Connect** over the preview to load a local game running at an address like `http://127.0.0.1:5173`. Embedded games run in a sandbox. Some games need storage, JavaScript modules or permissions the sandbox blocks. If your browser supports window sharing, choose **Share a game window** and select the running game in the system picker. This displays the picture without audio. The preview stays on your computer and is separate from video prompts. Use **Source** to stop sharing. Switching layouts or projects also stops capture.

Drag the preview badge to float the game inside the workspace. Move it by that badge and resize it from the lower-right corner. Double-click the badge to dock. The diagonal arrow opens a separate resizable window you can move to another monitor. Windows has an **Always on top** checkbox. Click **Dock here** in Main or close the floating window to return. A game loaded by URL reloads when it changes windows.

Drag the divider below the game to give more room to the agents. Double-click the divider to reset it. The app remembers the split. Use **Chat** for a wider conversation. **Ctrl+K** searches threads, **Ctrl+Shift+N** starts one and **F11** toggles full screen in the desktop app.

Drag the handle between chat and the game. Double-click it to reset the split. With the handle focused, use the left and right arrows for small adjustments, **Shift** plus an arrow for larger ones, or **Enter** to reset. The native app remembers the size and position of each window. Narrow windows let you switch between chat and agents.

## Dictate a prompt

Select the microphone or press **Command+E** on Mac or **Ctrl+Shift+M** on Windows and Linux. Speak for up to a minute, then click the checkmark or press the shortcut again to turn speech into editable text. **Escape** discards the recording. Dictation inserts at the cursor or replaces a selection. Check the text and press **Enter** to send or queue it.

For a source checkout, run `npm ci` with optional packages enabled. English dictation uses `transcribe-cpp` 0.4.1. The first download installs Parakeet and Silero VAD (733 MB total) under `speech-models` in the [local data directory](#troubleshooting). Studio checks each file’s size and SHA-256 before use. Choose **Download in background** to keep working. A progress indicator shows when dictation is ready. After a network interruption, try again to restart the unfinished file. Remove the models in account settings. Dictation audio stays local. Review the text before sending it.

The Windows x64 runtime requires the [Visual C++ 2015–2022 x64 Redistributable](https://aka.ms/vs/17/release/vc_redist.x64.exe) 14.40 or newer. If the model is missing you can explicitly choose Windows speech with an installed recognizer. If system policy blocks the native package, leave the policy in place. You can always type your prompt.

## Full talk

Choose **Full talk** in Main. Type in the pill or tap **F8** to toggle dictation. Hold **F8** for push-to-talk. **Escape** cancels a recording. Check the words and send the draft. The stage shows the plan, switches to the live game as the build takes shape and returns to the prompt when the task finishes. The arrow keys revisit earlier stages outside an active text edit. **Transcript** opens the conversation. In Stream safe, the microphone can still add to the private draft. Pause capture and turn protection off to read it or review a pending approval.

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

**Private info** is on by default. The eye button or **Ctrl+Shift+H** (**Command+Shift+H** on Mac) toggles covers on detected private values while chat stays visible. Covers appear over typed and pasted text, and chips label matches in messages, code and agent activity. The text you send, copy with a button or save stays intact. Detection can miss a value or cover an ordinary string. Review content before broadcasting and pause capture before revealing the originals.

Press **Ctrl+Shift+S** (**Command+Shift+S** on Mac) before capturing the window. The **Stream safe** badge appears while protection is active. Studio removes the conversation, draft, project list, account information and toasts from the page, masks paths and filters code excerpts. Private decisions show a generic alert. Pause capture before turning protection off to review a request. The game, captured windows and preview recordings may contain their own private information. Always review them yourself.

Choose **Style** to switch between Terminal, Arcade and Broadcast. Terminal uses compact rows. Arcade adds pixel badges and relative token meters. Broadcast emphasizes totals and the latest activity. Your browser remembers these preferences for this address. The replay also includes all three styles.

## Try the replay

Open **Stream Code Replay.html** offline. The example uses simulated activity and sends no model requests. Press **Space** to pause, jump between five build stages or toggle **Rain** and **Boost**.

## Source checkout

The desktop build instructions are in `packaging/README.md` in the source tree. For browser access from a source checkout, double-click **Start Stream Code.cmd** on Windows or run this in PowerShell.

```powershell
& '.\Start Stream Code.cmd'
```

On macOS or Linux, run the following in the source folder to use the browser version.

```sh
sh setup.sh
```

If [Node.js 22 or newer](https://nodejs.org/en/download) is installed you can also run `node setup.mjs` directly. Both launchers check for Node. If missing, they download the [official Node 24 archive](https://nodejs.org/dist/latest-v24.x/) for your processor, check its SHA-256 against the published manifest and extract it to the app’s private runtime directory. This leaves your system PATH unchanged.

The launcher checks for the [Codex CLI](https://developers.openai.com/codex/cli/) on your PATH, in the Windows Codex app and in Stream Code’s private tools directory. If it is missing, the app still opens. Choose **Set up ChatGPT** under Accounts to install `@openai/codex` privately with npm, or use Claude instead.

On first launch, if the Stream Code data folder does not exist, the app copies the old Larp Code data and leaves the original folder intact. Close the older app first. Your browser can recover older preferences on the same origin in the same profile.

Project files stay in the folders you choose. Chat history and patches are stored locally in the Stream Code folder under your local app data directory. If the server restarts with a draft open, choose **Reconnect** to check the workspace and review your text and attachments. Nothing sends automatically. If the workspace or thread has changed, copy the draft before refreshing. Submit tasks only for folders you trust. Select **Open diff** below a completed edit to review the patch.

The browser launcher prints the loopback address, normally [127.0.0.1:4174](http://127.0.0.1:4174/). If that port belongs to another app it selects an available one. The desktop and browser clients can share a running workspace. Closing the window leaves the local server running. The installer keeps projects and history separate from your program files. Uninstalling keeps your projects, conversations and Codex sign-in on this computer.

## Video prompts

Click the video icon beside the paperclip to record your screen or camera, or choose a clip up to 60 seconds long. You can also drag a video into chat. Review the preview and click **Attach clip**. Type a question if you like, then send or queue it. Click the attached thumbnail to review it again.

The video stays in the browser until you send it. Stream Code then saves a copy on this computer, sends your agent a short overview and lets it look at any moment in the recording. The images it looks at go to your model provider. Watching the clip needs Chrome or Edge. Without either, the agent only sees the overview. Clips can be up to 500 MB. Deleting a chat removes its clips, and older clips are removed once 20 are saved or they pass 2 GB. Camera and screen recordings request microphone audio. When offered, shared tab or system sound is mixed with your voice. Audio-capable models receive the recording’s sound. Other models receive a local transcript with the video. The app offers the speech download if needed. Correct the transcript in the review window, or type the missing words if speech detection fails. Click **Attach clip** after reviewing. If you switch to a text-only model, review the transcript before sending. Review the video and audio for private details before sending. Stream Code saves the clip name, length and audio indicator in your local chat. Codex manages its own thread history.

For recording, use a browser that supports the selected source, such as desktop Edge or Chrome. Allow camera, microphone or screen access only for the source you want to use. File selection also works without capture permissions.

## First sign-in

In the installed desktop app, open **Account and settings → Check for Updates**. If a newer version is available, **Download update** opens the installer in your browser. Save your draft and finish active tasks before closing the app to install. Your projects, history, and sign-in stay on this computer.

Codex manages your ChatGPT sign-in. If prompted, use the account button in Stream Code and complete sign-in in your own browser. Keep credentials out of agent messages. If your CLI uses an API key, switch to ChatGPT with `codex login` and reconnect. The launcher only checks sign-in status. It sends no prompts.

Choose **Set up Claude** under Accounts to add [Claude Code](https://code.claude.com/docs/en/setup) with Anthropic's installer, then **Sign in with Claude** to use your Claude subscription. Open the chat's model picker, choose **Claude Code** or **Codex**, then select a model from that provider. Both use the same composer and transcript. Switching providers sends relevant conversation history to the newly selected provider. From a source checkout, run `npm ci` to enable Claude chat.

Claude shows its work the same way Codex does: live game preview, several agents at once, agent labels, code snippets, steering and Swarm hard. Under Default permissions Claude edits files inside the project without asking. On macOS and Linux it also runs commands in a sandbox limited to the project, and asks before a command uses the network or leaves the sandbox. On Windows, and anywhere the sandbox is unavailable, Claude asks before running commands. **Approve for me** appears for Claude models that support automatic review. Claude Code keeps its own session history for the project. The cost shown for Claude is an estimate at API list prices. Your subscription covers these turns.

## Options

Append any of these options to either command.

| Option | Effect |
| --- | --- |
| `--check` | Check Node, Codex sign-in, Claude Code and app availability without installing or starting anything. |
| `--dry-run` | Print what setup finds and the address it would use. |
| `--browser` | Open a browser tab instead of an app window. |
| `--no-open` | Start or reuse the server and print its URL without opening a window. |
| `--no-install` | Do not download Node.js if it is missing. |
| `--port 4330` | Prefer another port on first launch. An already running workspace takes precedence. |

## Troubleshooting

- If Windows blocks unsigned apps, keep the security settings in place. From the source folder, use **Start Stream Code.cmd** for the Edge or Chrome workspace.
- If the app cannot open a window, paste the printed address into your browser on the same computer.
- If another agent started the server from a sandbox, use the desktop launcher outside that sandbox so it can discover your running workspace and existing sign-in.
- For a custom CLI installation, set `CODEX_BIN` to the full path of the native Codex executable. On Windows, point it at `codex.exe`.
- The local data directory is `%LOCALAPPDATA%\Stream Code` on Windows and `~/.local/share/Stream Code` elsewhere. Keep this directory private. Before switching to a different checkout or app bundle, finish active tasks, save drafts and stop the previous server.
