# Capturing the launch film

The eight selected clips and their edit points are in `marketing/intro/`. The movie builder uses these exports directly. It does not require recordings, Codex or a browser.

## Source and privacy

The two pilots used empty test projects. Each turn, the Swarm hard steer and the metered token totals are in [script.json](script.json). The captures replay those pilots in a fresh, isolated Studio. A local transport feeds the recorded events to the real UI. The game runs from the saved source with the embedded preview client. No prompts are sent during capture.

- The event clock skips idle time. The game runs at normal speed. See [takes.mjs](takes.mjs) for the edit points, source snapshots and scripted input. Stage times are relative to the first frame of the beat. Source times in `clips.json` include the one-second handle.
- Main runs with Stream safe enabled before recording. It hides typed prompts, the picker and the effort setting. Pitch cuts from the 2D platformer to the 3D rebuild. Control shows the protected Swarm hard button and the arrivals of three workers. Styles ends with Stream safe already on.
- Control stays in Full talk as the game appears. Switching to Main during this shot resized the preview twice in one browser tick and raised a ResizeObserver warning. The recorder now stops on either a preview bridge error or a visible error badge.
- Full talk shows the F8 listening interface with an oscillator in place of a microphone, then cancels the recording. Local speech readiness is simulated and transcription requests are blocked. The plan and game are from the recorded turn. No recorded speech, transcript, sign-in or live stream is involved.
- The race uses four working builds, from the early kart to the version with twin trails. During Play, the test ends when the last ship arrives. Playwright presses the brake, accelerates and steers across the finish line.

## Re-shooting

Use Node 22+, this checkout's browser test dependencies, local Chrome or Edge and FFmpeg. The original sanitized game tapes are local working material and are excluded from Git. Set `INTRO_RACER` and `INTRO_BERRY` to their respective pilot directories. Each contains `replay.json` with `turns`, `events` and timestamped `snapshots`, `sources/<hash>.txt` for saved files and `previews/` for in-app shots. Three.js comes from the checkout. Only use trusted local game sources.

```sh
node scripts/intro/capture/shoot.mjs
node scripts/intro/capture/export.mjs --takes
node scripts/intro/capture/export.mjs
```

Append beat IDs to limit any command. Set `TAKE` to a single take number when filming or reviewing. The scripts use the final shot timings, including fixes found while comparing alternate takes. `take` in the manifest records which take was selected for export.

Playwright steps the browser clock at 60 fps. The 1920×1080 viewport runs at device scale factor 2. Chromium downsamples to 1920×1080 for each quality-97 JPEG. The host pointer is absent. Control draws a pointer at the scripted hit locations. Each raw Motion JPEG sequence in `marketing/intro/raw/` includes 75 extra frames at each end. Export normally discards 15 frames at either end and encodes H.264 CRF 15 without audio. Pitch uses seven and 23 frames so the last jump cuts before the win overlay. Review the half-second frames and contact sheets in `.tmp/intro-capture/` before replacing clips.
