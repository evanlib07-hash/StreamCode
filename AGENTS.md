# Setting up Stream Code

If asked to install and open Stream Code, use the steps for the current platform. Run setup in the user's interactive desktop session. Keep repository access private.

## Windows x64

1. Check whether Stream Code is already open. If an earlier build is running, preserve active sessions and unsent drafts. If the Stream Code desktop app is already installed and working, open it from the Start menu.
2. If the Stream Code installer and checksum are missing from both `packaging/dist/` and `install/`, use `Start Stream Code.cmd` from the checkout to open the current browser version. The bundled installer with the previous name runs an older release. If the new pair is present, from the repository root in PowerShell, run `& '.\Install.ps1'`. The script checks the SHA-256 of the included unsigned installer before installing it for this account and requesting launch. No build, npm install or administrator session is needed. If scripts are restricted, follow the equivalent instructions in [the packaging guide](packaging/README.md) from the install folder after verifying the checksum. Respect the machine's security settings.
3. Verify that the **Stream Code** desktop window has loaded **Main** and the prompt box. Downloading Node and Codex on first launch can take a moment. If needed, run `Start Stream Code.cmd --check` from the installed directory to check connectivity. Use the app's account menu for sign-in. Only the user should enter credentials.
4. Leave the live workspace open. Offer the offline **Stream Code Replay.html** replay as a way to preview the racing game and agent cards without generating a real task. Avoid sending prompts, changing the user's projects or starting a stream as part of installation.

## macOS and Linux

Run `sh setup.sh` from the repository root to open the local browser version. Verify the printed loopback address and leave the workspace open. The universal macOS disk image is available in `install/`.

See [SETUP.md](SETUP.md) for command options and troubleshooting.
If Windows Application Control blocks an unsigned executable, leave security controls in place. Run `& '.\Start Stream Code.cmd'` from the checkout to use the browser-based workspace. Keep this checkout in a stable location and verify Main opened. Tell the user which window is running and whether the native installation succeeded.
