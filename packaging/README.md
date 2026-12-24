# Stream Code 2.3.3 for Windows

The installer includes the native app, Main game preview and a standalone sample replay in `Stream Code Replay.html`. Installation is per user and requires no administrator access.

Use the [bundled Windows preview](<../install/Stream Code Setup.exe?raw=1>) or build a fresh installer as described below. Run `Start Stream Code.cmd` from the checkout for the browser version.

Desktop update checks read [the release feed](../landing/releases.json) on the landing site. Publish each platform's version in the same deployment as its tested installer.

## Build

Run these commands from the project root in PowerShell on Windows x64. Use Node 22 or newer. Install optional dependencies to include the Windows x64 speech runtime.

```powershell
npm ci
npm run release
```

The build compiles the desktop shell in a fresh staging folder, so a running development copy can stay open. It collects only the files needed for the app, then uses [NSIS](https://nsis.sourceforge.io/Download) to produce `packaging\dist\Stream Code Setup.exe` and `Stream Code Setup.exe.sha256` in the same folder. The WebView2 SDK and portable compiler downloads are checked against pinned hashes. For offline builds, cache both downloads, run `npm run replay` and invoke the build script with `-Offline`.

The build checks that the desktop manifest and executable file version both match `2.3.3.0`. To package an existing shell, use `-SkipShellBuild` for `desktop\bin` or specify a folder containing the matching executable, DLLs and WebView2 license.

```powershell
& '.\packaging\build.ps1' -Offline -ShellDir '.\desktop\bin'
```

`npm run release` passes `-SmokeTest` to the build script. This runs a separate unsigned test installer with its installation directory and shortcut redirected into `packaging\.work`. It substitutes a test marker for launching the app and skips registry changes. It verifies every packaged file, the shortcut, the locked-app guard, silent launch selection, repair of a damaged replay, removal and retention of a sample project. Use `-ProbeOnly` to run the test without producing a release.

## Install

Save drafts and close any previous version first. The new release installs in its own folder. When the new data folder is absent, the launcher copies the previous profile, including WebView2 settings, and leaves the original in place.

Run `& '.\Install.ps1'` from the checkout to verify the checksum, install and launch. The script checks `packaging\dist` first, then `install`. Use `-CheckOnly` to verify without installing.

For a guided installation, open **Stream Code Setup.exe**. The wizard adds a shortcut to the current user's Start menu and offers to open Stream Code. The app uses Microsoft Edge WebView2 Runtime. The first launch installs Node.js for this account if needed. The user then chooses ChatGPT or Claude. The app can add Codex or Claude Code, and the user completes sign-in.

Pop out the game preview to move it to another monitor or keep it visible while the main window is minimized. Drag the title bar to move it and drag any edge to resize it. Clear **Always on top** to unpin it. The app saves this preference and each window’s position and size separately in `%LOCALAPPDATA%\Stream Code`.

The build includes `transcribe-cpp` 0.4.1, its Windows CPU/Vulkan backend, Koffi and the Koffi x64 prebuild. Local dictation needs microphone permission and Visual C++ 2015–2022 x64 runtime 14.40 or newer. [Download the speech models](../SETUP.md#dictate-a-prompt) on first use or select Windows speech if the models are missing. You can edit the transcript before sending it.

To install silently after verifying the checksum, run these commands from the directory containing the installer.

```powershell
$setup = Start-Process -FilePath '.\Stream Code Setup.exe' -ArgumentList '/S','/LAUNCH' -PassThru -WindowStyle Hidden
$setup.WaitForExit()
if ($setup.ExitCode -ne 0) { throw "Setup returned $($setup.ExitCode)." }
```

The installer exits after starting the app. Check that the native window has opened and finished startup. To install without opening the app, omit `/LAUNCH`. Return code 32 means the existing app is in use. A different folder already at the target location returns 183. Avoid closing a running session without the user's consent.

Application files live in `%LOCALAPPDATA%\Programs\Stream Code`. Uninstall through Windows Settings under **Apps → Installed apps**. The uninstaller removes the packaged files and Start menu shortcut. Projects, chat history, private runtimes and the Codex user's login remain on the machine. This build does not include a code-signing certificate.

## Release an update

The app checks `landing/releases.json` and offers new versions above the prompt. It only installs a release signed with the maintainer's private key, kept outside this repository at `~/.config/stream-code/update-signing-key.pem`. Without that key, installed copies cannot update themselves, so keep a backup.

1. Change the version, push the branch and wait for the Windows workflow.
2. Put its installer and checksum in `install/`, and run `sh packaging/build-mac.sh`.
3. Run `node packaging/sign-release.mjs`, commit the result and deploy the site.
