# Larp Code 2.3.0 for Windows

The installer includes the native app, Main game preview and a standalone sample replay in `Sidecar.html`. Installation is per user and requires no administrator access.

## Build

Run these commands from the project root in PowerShell on Windows x64. Use Node 22 or newer. Install optional dependencies to include the Windows x64 speech runtime.

```powershell
npm ci
node scripts/stream-lab.mjs
& '.\packaging\build.ps1'
```

The build compiles the desktop shell in a fresh staging folder, so a running development copy can stay open. It collects only the files needed for the app, then uses [NSIS](https://nsis.sourceforge.io/Download) to produce `packaging\dist\Larp Code Setup.exe` and a SHA-256 file. The WebView2 SDK and portable compiler downloads are checked against pinned hashes. Add `-Offline` after caching both.

The build checks that the desktop manifest and executable file version both match `2.3.0.0`. To package an existing shell, use `-SkipShellBuild` for `desktop\bin` or specify a folder containing the matching executable, DLLs and WebView2 license.

```powershell
& '.\packaging\build.ps1' -Offline -ShellDir '.\desktop\bin'
```

Add `-SmokeTest` to run a separate unsigned test installer with its installation directory and shortcut redirected into `packaging\.work`. It substitutes a test marker for launching the app and skips registry changes. It verifies every packaged file, the shortcut, the locked-app guard, silent launch selection, upgrade from 2.0, repair, removal and retention of a sample project. Use `-ProbeOnly` to run the test without producing a release.

## Install

Open **Larp Code Setup.exe**. The wizard adds a shortcut to the current user's Start menu and offers to open Larp Code. The app uses Microsoft Edge WebView2 Runtime. The first launch checks Node.js and Codex and installs them for this account if needed. The user completes any ChatGPT sign-in.

Pop out the game preview to move it to another monitor or keep it visible while the main window is minimized. Drag the title bar to move it and drag any edge to resize it. Clear **Always on top** to unpin it. The app saves this preference and each window’s position and size separately in `%LOCALAPPDATA%\Larp Code`.

The build includes `transcribe-cpp` 0.4.1, its Windows CPU/Vulkan backend, Koffi and the Koffi x64 prebuild. Local dictation needs microphone permission and Visual C++ 2015–2022 x64 runtime 14.40 or newer. [Download the speech models](../SETUP.md#dictate-a-prompt) on first use or select Windows speech if the models are missing. You can edit the transcript before sending it.

An agent asked to install and open the app can use this from the directory containing the installer.

```powershell
$setup = Start-Process -FilePath '.\Larp Code Setup.exe' -ArgumentList '/S','/LAUNCH' -PassThru -WindowStyle Hidden
$setup.WaitForExit()
if ($setup.ExitCode -ne 0) { throw "Setup returned $($setup.ExitCode)." }
```

The installer exits after starting the app. Check that the native window has opened and finished startup. To install without opening the app, omit `/LAUNCH`. Return code 32 means the existing app is in use. A different folder already at the target location returns 183. Avoid closing a running session without the user's consent.

Application files live in `%LOCALAPPDATA%\Programs\Larp Code`. Uninstall through Windows Settings under **Apps → Installed apps**. The uninstaller removes the packaged files and Start menu shortcut. Projects, chat history, private runtimes and the Codex user's login remain on the machine. This build does not include a code-signing certificate.
