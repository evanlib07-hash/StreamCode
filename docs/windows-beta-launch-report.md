# Windows beta launch report

16 December 2026 · [Test brief](windows-launch-test-prompt.md) · Stream Code 2.3.0 at `40b2e44` and Windows preview 2.3.1 at `28df60b` / `5dbf55d`

**Use the existing Edge app window for the private beta.** For testers with an authorized checkout, open **Start Stream Code.cmd** from a stable folder. It starts or reuses the local workspace and opens a window with the Stream Code icon, Main and the prompt box. No new Stream Code executable, installer or publisher certificate was needed on this machine. If the server starts but the dedicated window fails to appear, run `& '.\Start Stream Code.cmd' --browser` from PowerShell in the same folder.

**Change the Windows download before directing more testers to it.** This PC had already blocked the exact 2.3.1 installer offered by the preview branch twice. For people who need a normal installation without managing a publisher certificate, pilot a private Microsoft Store MSIX release of the existing WebView2 shell.

## What Windows actually blocked

Windows 11 Home x64 26H2, build 26300.10251. Defender reported **Smart App Control On**. No protection settings changed. The Code Integrity Operational log has two earlier enforcement events for `Stream Code Setup.exe` 2.3.1.0 at 12:03:55 and 12:04:02 Pacific on December 16. Both record event **3077**, policy `VerifiedAndReputableDesktop` and status `0xc0e90002`. [Microsoft documents this event and policy](https://learn.microsoft.com/en-us/windows/apps/develop/smart-app-control/test-your-app-with-smart-app-control).

The events’ SHA-256 flat hash matched both the preview file and its published checksum.

```text
1527413ddad00f53ab7f6d803f9a30950f86d9f393fcfc268d438d5ee98b60f6
```

The preview installer and the separate Windows build at `d58b6e3` both matched their respective checksums and returned `NotSigned` in Authenticode. Only the preview hash matched those blocks. Neither installer was run in this session. The test branch itself contains the older Larp Code installer. The exact earlier dialog text was unavailable.

A matching checksum confirms file integrity. Windows still evaluates trust. [Smart App Control](https://learn.microsoft.com/en-us/windows/security/application-security/application-control/smart-app-control) can evaluate scripts, executables and DLLs, and [SmartScreen download reputation](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation) is a separate consideration. Leave both enabled.

## Launch results on this PC

| Route | Result | Observed timing | Window and evidence |
| --- | --- | --- | --- |
| Default launcher → Edge 159 app mode | **PASS** | 1.39 s to title, warm server | Visually confirmed Main selected, Playground, empty prompt and preview waiting for agents. Stream Code title and icon, no tabs or address bar. |
| Local WebView2 shell | **PASS** | 2.06 s to title, warm server, build excluded | Built with [desktop/build.ps1](../desktop/build.ps1), then ran `desktop\bin\StreamCode.exe` directly. Branded standalone window with Main, prompt, preview and agent counters. The EXE was unsigned. All three SDK DLL signatures were valid. |
| Chrome 159 tab via `--browser` | **PASS** for launch, visual check incomplete | 1.11 s to launcher return, 1.71 s to tab title, cold server | Chrome showed a Stream Code tab. Accessibility exposed an editable Prompt with “Ask anything, or drop files here…”. The tab lost foreground before a reliable visual check of Main. |
| [Official Electron 45.8.0 x64](https://github.com/electron/electron/releases/tag/v45.8.0) | **UNTESTED** for launch | No runtime timing | Verified the 158,587,363-byte ZIP against the release digest and checksum manifest. The extracted `electron.exe` returned `NotSigned`. Desktop interaction stopped before it ran. No block was observed or inferred. |
| Preview installer 2.3.1 | **BLOCKED** previously | Did not reach Main | Two matching enforcement events above. The local shell result cannot predict the experience of downloading this installer. |

Timings run from command invocation to the first observed Stream Code window or tab title. Capture delays prevented reliable time-to-Main measurements. These single observations mix cold and warm starts. No Windows warning was observed during the three launches and no matching 3077 event appeared in the test interval. Desktop checks ended on Escape. No prompt was sent.

The server listened only on `127.0.0.1:4174`. Node 24.21.0, Codex CLI 0.177.3 and Edge were already present with valid signatures. Five additional `--no-open --no-install` runs reused the same server process and instance in 416–638 ms (median 586 ms). All nine `node --test tests/setup.test.mjs` checks passed. These checks cover startup and reuse. First-time downloads, sign-in, coding, dictation and streaming remain untested.

## What to ship

1. **Private beta now.** Point testers to source setup first. The preview’s `landing/live.html` Windows button and `adapters/updates.mjs` currently point to the blocked installer. [setup.mjs](../setup.mjs) already tries Edge app mode, Chrome app mode and the system browser in order. The launcher and [batch file](<../Start Stream Code.cmd>) are identical across the test and preview revisions. Fallback is triggered by process creation failure. A process can start without rendering Main, so keep explicit browser instructions visible. If Windows blocks a component, stop and record its filename and event.
2. **Make repeat launches easy.** Offer a user-created shortcut to the launcher in the stable folder. A pinned loopback URL or installed site alone cannot start Node after a reboot and may point at an old port. Keep the folder in place because a source checkout can hold projects. Preserve the native shell for users who need its window placement and always-on-top preview features.
3. **For a wider audience, pilot Store MSIX.** [Microsoft signs certified Store MSIX packages](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/code-signing-options) without requiring the developer to purchase a signing certificate. Store EXE/MSI submissions still require publisher signing. Select [Private audience](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/visibility-options) at first submission for invited Microsoft accounts. Verify Store eligibility, packaged runtime dependencies, writable project storage, child processes and updates before committing to this route. No Store package was tested.
4. **Defer Electron.** A new Chromium runtime would still need packaging, security updates and [Windows signing for distribution](https://www.electronjs.org/docs/latest/tutorial/code-signing). It adds no demonstrated launch advantage here.

### Smaller package experiment

A local source ZIP from preview `28df60b` contained 91 files, **638,972 bytes** and no EXE, MSI, native Node module or DLL. The same files were unchanged at `5dbf55d`. To reproduce the package locally from that revision, run the following from the repository root.

```powershell
git archive --format=zip --output=stream-code-source.zip 28df60b -- 'Start Stream Code.cmd' setup.mjs studio.mjs package.json SETUP.md adapters public/studio public/stream shared
```

After extraction into a path with spaces, an isolated server with a simulated provider returned healthy status, the Main and prompt markup, and HTTP 200 for all 63 checked UI assets. The launcher reused it with `--no-open --no-install`. No package was published. This experiment excludes optional native speech and Claude SDK dependencies.

**Before promoting a download**, test the actual browser-delivered archive on a fresh Smart App Control On x64 PC without Node or Codex. Record any blocked file, first visible editable prompt, cold restart after reboot, second launch with an occupied default port, and whether projects survive an update. Check the delivered archive with its normal Windows download protections intact. A ZIP created locally cannot establish those results.
