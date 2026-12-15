# Stream Code · Intro

## CLICK TRACK ONLY

No licensed song was supplied. The 124 BPM metronome uses the short tick in `audio/sfx/`. Filtered impacts, air and a short riser come from the same directory. The previous synthesized score is absent. The [optional voiceover](voiceover.md) is timed to this shorter cut and is not in the mix.

### Edit

| Time | Bars | Picture |
| --- | --- | --- |
| 00:00.00–00:01.93 | 1 | Three assignments on the Neon Loop circuit. Match cut at the bend. |
| 00:01.93–00:02.90 | 2, first half | Stream Code hits on the drop. |
| 00:02.90–00:04.35 | 2–3 | Type and send “Add a spoiler and neon trails.” |
| 00:04.35–00:05.81 | 3 | The car and track rows light up under the game. |
| 00:05.81–00:09.68 | 4–5 | Agents move onto the kart and rails. The wing turns pink, chevrons appear and trails light up. |
| 00:09.68–00:11.62 | 6 | A paste covers two synthetic values in the composer. |
| 00:11.62–00:13.55 | 7 | The reply shows both hidden-value chips. |
| 00:13.55–00:17.42 | 8–9 | Cut to Skyberry. Eight ticks take the meters from 0 to 3 subagents, 1,547,350 to 1,764,101 tokens and about $12.63 to $14.38. |
| 00:17.42–00:19.35 | 10 | Wordmark, tagline and optional URL. |

**Sources.** The camera uses [crew and stats](clips.json) from the original eight pilot clips. The old header and version panel are excluded at decode time. The stats shot pairs one continuous coin run with an enlarged layout of eight readings from the same pilot strip sampled over a wider interval. The task callouts enlarge assignments from the replay. The unused six clips show features outside the brief or older branding. All the inputs needed to render are in Git.

**Reshoots.** [Opening](clips/opening.json) compresses the original assignments over a working second-turn circuit. [Send and Private info](clips/stream-shots.json) use the real Studio composer with an intercepted local send, synthetic paste and staged reply. The game comes from saved pilot snapshots. Only these two captures disabled Stream safe. Private info stayed on. No live session, new agent build or clipboard contents were captured. The [capture notes](../../scripts/intro/capture/README.md) explain the isolated test harness.

### Three revision passes

Each round used both aspect ratios, with previews at one third of delivery size. A separate end-to-end stand-in render preceded the real footage. Drafts and decoded frames stay local.

1. **Composition.** The green cursor ran out of frame, the vertical opening crowded the caption, the send bubble showed clipped tools, the crew panes touched and the Skyberry window showed side bars. Cut around the wide swing, moved the task table, trimmed the sent message, separated the panes and zoomed inside the game bounds. The next preview exposed a low kart label and a player leaving the tighter crop.
2. **Readability.** The punched-in kart label hit the lower rim, moving task lines were small on phones, the player jumped out of view, the reply repeated the paste caption and the meter handoff showed two sets of digits. Recentered the opening, enlarged the active task, tracked six coin pickups, gave the reply its own email caption and staggered the meter fades. The next preview showed the full labels and the run, with little headroom at the highest jump.
3. **Timing and spacing.** The high jump grazed the frame, task callouts sat too close to the window, the send click was easy to miss, the hatch pattern blended into the field and the logo overshot the phone edges. Raised the camera on the last jump, spaced the callouts and matched the testing state, pulsed the arrow, briefly outlined both masks and shortened the logo overshoot. Reduced the shutter angle on fast pans.

### Render and adjust

Use Node 22 or later. From the repository root, install the app dependencies once with `npm ci`. Windows uses the checkout’s FFmpeg. On other platforms install FFmpeg with libx264 or set `FFMPEG` to its executable. Install the pinned Remotion toolchain separately.

```sh
cd marketing/intro/remotion
npm ci
npm run prepare-media
npm run check
npx remotion studio
```

In Studio choose Main, Vertical or Poster. Adjust the beats, captions, `url` and `showUrl` in [src/timeline.ts](remotion/src/timeline.ts) or preview with input props. The URL versions default to the literal `{{URL}}`. A long address shrinks to fit the phone, so prefer a short landing page.

From the **repository root**, run `npm run intro` for both aspect ratios, both end cards, the poster, the URL-free GIF and the QA sheets. To supply a URL for one render, run `npm run intro -- --url=https://example.com`. For a quick preview run `npm run intro -- --draft=preview`. For staging without replacing the exports, run `npm run intro -- --review` and open `marketing/intro/remotion/.cache/review/`. The original edit remains available under `npm run intro:legacy`, which writes to `.tmp/intro/legacy/`.

**Choose a song.** Put one licensed `track.mp3` or `track.wav` in `marketing/intro/audio/` with a `track.json` in that directory. For example, a first downbeat at zero and a drop after five bars would use this metadata.

```json
{"bpm":124,"offset":0,"drop":9.677419,"source":"Artist, title, license reference"}
```

Enter actual times in seconds. Allow a full bar before the drop and enough audio to finish. The mix starts one bar before the nearest beat to the drop. The bar count adjusts to fit 17–20 seconds and the agents sequence expands or contracts. The current layout needs at least eight bars. Run `npm run prepare-media` in the Remotion folder to refresh Studio, or render from the root to regenerate everything. The music files are ignored by Git. Confirm the license covers distribution of the finished video.

Remotion offers a free license to individuals and companies of up to three people. Check the [Remotion licensing terms](https://www.remotion.dev/pricing) for eligibility before rendering commercially.

### Final review

| Output | Pixels | Bytes | Container | Half-second samples |
| --- | --- | ---: | ---: | --- |
| [stream-code-intro.mp4](out/stream-code-intro.mp4) | 1920×1080 | 18,370,345 | 19.37 s | [Sheet](qa/stream-code-intro.jpg) |
| [stream-code-intro-nourl.mp4](out/stream-code-intro-nourl.mp4) | 1920×1080 | 18,327,809 | 19.37 s | [Sheet](qa/stream-code-intro-nourl.jpg) |
| [stream-code-intro-vertical.mp4](out/stream-code-intro-vertical.mp4) | 1080×1920 | 19,529,898 | 19.37 s | [Sheet](qa/stream-code-intro-vertical.jpg) |
| [stream-code-intro-vertical-nourl.mp4](out/stream-code-intro-vertical-nourl.mp4) | 1080×1920 | 19,480,086 | 19.37 s | [Sheet](qa/stream-code-intro-vertical-nourl.jpg) |
| [poster.png](out/poster.png) | 1920×1080 | 1,652,323 | Still | Single frame |
| [stream-code-intro.gif](out/stream-code-intro.gif) | 512×288 | 7,087,242 | 19.40 s | [Sheet](qa/stream-code-intro-gif.jpg) |

The [export report](qa/report.json) records the clean render into an empty staging directory. All four movies passed a full decode. Each has 1,161 frames at 60 fps, exactly 19.35 seconds of picture. AAC padding brings the reported duration to 19.37 seconds. The MP4s use H.264 High, 4:2:0, fast start and 192 kb/s target stereo AAC. Measured after encoding, each mix is −14.04 LUFS integrated and −1.66 dBTP. No black frames were detected. The GIF has 194 frames at 10 fps and loops without sound.

| Review question | Finding |
| --- | --- |
| Does it look designed? | Yes. Agent colors carry through the task line and meters. Portrait has its own camera path and stacked panes. |
| Does it land on the music? | The click grid passes. There is no song to judge yet. The drop, privacy cut, eight meter changes and final logo have an audible onset in the first 8 ms of the beat. Check feel again after swapping tracks. |
| Is the app framed? | Yes. Rounded edges, shadows, a moving grid and diagonal light streaks surround every capture. |
| Is there a clear focus? | Yes. The camera picks out one change at a time, then moves from the pasted values to the reply chips and the three counters. |
| Can a phone viewer read it? | Yes. The [360-pixel check](qa/phone.jpg) shows the enlarged task, both covers, both reply labels and the counters. Small cursors sometimes move through a crop boundary. The full task remains readable in the separate callout. |
| Does a shot sit still for two seconds? | No. Even the end card runs under two seconds and has a moving entrance. |

I reviewed each sheet, both end-card treatments, the poster and the phone frames. No old brand, test overlay, raw private value or unwanted flash appeared. The capture checks examined every composer frame. The opening retained all three task labels throughout its 116 frames in each layout. Source crops exclude the old header for the entire edit. Check the URL and licensed music before distributing a final copy.
