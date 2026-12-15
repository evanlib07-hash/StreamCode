# Stream Code · December 15

Started from `ef9d7c2` on `visual-preview`. Five upstream commits brought in the [three-stage brief](prompts/STREAM%20CODE%20DEC%2015%20PROMPT%20FOR%20CODEX.md) and an unconnected privacy prototype. The working tree was clean. All work and testing uses the private checkout and isolated fixtures. The live workspace on port 4174, the installer, sign-in and streams stay untouched.

## 1. Rename in progress

The package is `stream-code`. The display name is **Stream Code**. The offline file is [Stream Code Replay.html](../Stream%20Code%20Replay.html). The browser check passed offline, including the new title. A manual check also found old lettering on the replay car, which needs a new plate.

The bundled Windows installer remains the old Larp Code build. On Windows, `npm run release` creates `packaging/dist/Stream Code Setup.exe` and its `.sha256` after the build prerequisites are installed. The previous binary and checksum are preserved.

Next come Private info and the Remotion intro. No licensed track was supplied. Use the 124 BPM click track for timing.
