# Capturing the launch film

The edited film uses the exports in `marketing/intro/clips/`. Rendering from those clips requires neither a pilot recording nor an active Codex session.

## Current high-resolution sources

The nine-bar cut uses five silent clips with the `-hd.mp4` suffix. Use the same sanitized recording and offline fixtures as the shots below.

```sh
npm run replay
node scripts/intro/capture/harbor.mjs --hd
node scripts/intro/capture/opening.mjs --hd
node scripts/intro/capture/kart.mjs
node scripts/intro/capture/composer.mjs --hd
```

Review the sheets and frame measurements under `.tmp/intro-capture/`. The opening and kart commands write directly to `marketing/intro/clips/`. Copy the reviewed `harbor-hd.mp4`, `send-hd.mp4` and `private-hd.mp4` there. The existing manifests use the original 1920×1080 coordinates. To locate an object in the new capture, use these conversions.

| Clip | Frame | Source fps | Conversion |
| --- | --- | ---: | --- |
| opening | 3840×1472 | 60 | Subtract 112 from y and double both axes |
| kart | 3840×1472 | 20 | Same as opening, sampling every third frame of the pilot |
| send, private | 1974×3240 | 60 | Keep the left 658 pixels and triple both axes |
| harbor | 3840×2160 | 60 | Double both axes |

Harbor uses a temporary copy of the bundled HTML. Raising the game's internal drawing size in that copy preserves the original layout. The capture checks the canvas width, all six active cards and all readings against the existing manifest.

## Harbor City

Run `npm run replay` from the repository root, then `node scripts/intro/capture/harbor.mjs --proof` to check the crop. Run again without `--proof` to stage the clip and contact sheet in `.tmp/intro-capture/`. The capture uses the offline HTML demo in Arcade style. The car runs at 1× with Boost at frame 60, and the six cards are sampled separately at 10×. Verify all six cards and the [counter readings](../../../marketing/intro/clips/harbor.json) before replacing `marketing/intro/clips/harbor.mp4`.

## Stream Code reshoots

Set `INTRO_RACER` to the sanitized Neon Loop pilot directory described below. Run the commands from the repository root. On Windows the reshoots can use the checkout's FFmpeg binary. Set `FFMPEG` to override it.

```sh
node scripts/intro/capture/opening.mjs
node scripts/intro/capture/composer.mjs --proof
node scripts/intro/capture/composer.mjs
```

- The opening uses Arcade with Stream safe on. It holds the first three focus events over the playable snapshot at 192.808 seconds. The command writes `marketing/intro/clips/opening.mp4` directly and stages the contact sheet and measurements in `.tmp/intro-capture/`.
- Only the two composer shots switch off Stream safe. They keep Private info on in a fresh test profile. The prompt, key, email, project and leaderboard reply are staged examples. Studio renders the input, send action and both sides of the conversation. Requests stay on the two temporary loopback servers. The paste uses synthetic clipboard data and leaves the system clipboard untouched.
- `--proof` checks sample frames including each transition. The full run checks the UI before every frame, including privacy state, masked text, old branding, home paths and preview errors. Append `send` or `private` to run a single shot. Review `.tmp/intro-capture/` before copying `send.mp4` and `private.mp4` into `marketing/intro/clips/`.
- The composer shots use a 1152×648 viewport at double density, framed for 1920×1080 delivery at 60 fps. [stream-shots.json](../../../marketing/intro/clips/stream-shots.json) records focus rectangles in output pixels and times in source seconds. Both include a one-second lead. Typing starts at frame 60 and sends at 126. The privacy shot pastes at frame 89, sends at 174 and shows the reply at 195.

## Original eight pilot clips

### Source and privacy

The two pilots used empty test projects. Each turn, the Swarm hard steer and the metered token totals are in [script.json](script.json). The captures replay those pilots in a fresh, isolated Studio. A local transport feeds the recorded events to the real UI. The game runs from the saved source with the embedded preview client. No prompts are sent during capture.

- The event clock skips idle time. The game runs at normal speed. See [takes.mjs](takes.mjs) for the edit points, source snapshots and scripted input. Stage times are relative to the first frame of the beat. Source times in `clips.json` include the one-second handle.
- Main runs with Stream safe enabled before recording. It hides typed prompts, the picker and the effort setting. Pitch cuts from the 2D platformer to the 3D rebuild. Control shows the protected Swarm hard button and the arrivals of three workers. Styles ends with Stream safe already on.
- Control stays in Full talk as the game appears. Switching to Main during this shot resized the preview twice in one browser tick and raised a ResizeObserver warning. The recorder now stops on either a preview bridge error or a visible error badge.
- Full talk shows the F8 listening interface with an oscillator in place of a microphone, then cancels the recording. Local speech readiness is simulated and transcription requests are blocked. The plan and game are from the recorded turn. No recorded speech, transcript, sign-in or live stream is involved.
- The race uses four working builds, from the early kart to the version with twin trails. During Play, the test ends when the last ship arrives. Playwright presses the brake, accelerates and steers across the finish line.

### Re-shooting

Use Node 22+, this checkout's browser test dependencies, local Chrome or Edge and FFmpeg. The original sanitized game tapes are local working material and are excluded from Git. Set `INTRO_RACER` and `INTRO_BERRY` to their respective pilot directories. Each contains `replay.json` with `turns`, `events` and timestamped `snapshots`, `sources/<hash>.txt` for saved files and `previews/` for in-app shots. Three.js comes from the checkout. Only use trusted local game sources.

```sh
node scripts/intro/capture/shoot.mjs
node scripts/intro/capture/export.mjs --takes
node scripts/intro/capture/export.mjs
```

Append beat IDs to limit any command. Set `TAKE` to a single take number when filming or reviewing. The scripts use the final shot timings, including fixes found while comparing alternate takes. `take` in the manifest records which take was selected for export.

Playwright steps the browser clock at 60 fps. The 1920×1080 viewport runs at device scale factor 2. Chromium downsamples to 1920×1080 for each quality-97 JPEG. The host pointer is absent. Control draws a pointer at the scripted hit locations. Each raw Motion JPEG sequence in `marketing/intro/raw/` includes 75 extra frames at each end. Export normally discards 15 frames at either end and encodes H.264 CRF 15 without audio. Pitch uses seven and 23 frames so the last jump cuts before the win overlay. Review the half-second frames and contact sheets in `.tmp/intro-capture/` before replacing clips.
