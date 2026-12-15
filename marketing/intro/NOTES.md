# Stream Code · Eight-bar intro

The edit opens on six agents. Captions appear as complete phrases, all three racing tasks stay in place and the highlights switch between them. The numbers change on the beat with no scrolling. Both compositions use 908 frames of picture at 60 fps, 15.13 seconds. The [previous ten-bar edit](https://github.com/evanlib07-hash/larp-code/blob/2a5e0fa603ea41c6a9cc9357fd5f522541252e73/marketing/intro/NOTES.md) documents the earlier click-track reviews.

### Music

The four private video cuts use the outro from [earfzilla’s “vintage vuitton”](https://www.youtube.com/watch?v=XZp-OwVoLHU), starting 68.166 seconds into the decoded recording. This section has a strong bass line and a short repeated vocal. The beat grid is measured at 126.8066 BPM. The source recording is excluded from Git. Public release rights have not been verified. Confirm permission or substitute cleared music before sharing outside the private project.

### Edit

| Time | Picture |
| --- | --- |
| 00:00.00–00:00.95 | Rev, Geo, Nova, Echo, Pip and Zap on the Harbor City sunset drive |
| 00:00.95–00:01.42 | Stream Code wordmark over the road |
| 00:01.42–00:02.37 | One prompt, sent |
| 00:02.37–00:03.78 | Three cursors on Neon Loop |
| 00:03.78–00:06.62 | The car, track and testing tasks highlight in turn as the game changes |
| 00:06.62–00:07.57 | Six active agent cards in close-up |
| 00:07.57–00:08.52 | Key and email covered on paste |
| 00:08.52–00:09.47 | Both hidden-value chips in the reply |
| 00:09.47–00:11.35 | Boost through Harbor City with the full crew |
| 00:11.35–00:13.25 | All six cards beside Subagents, Tokens used and Cost |
| 00:13.25–00:15.13 | Wordmark, tagline and optional URL |

**Footage.** [Harbor City](clips/harbor.json) is the offline demo. Its simulated agent clock runs at 10× during capture so every card changes. The game and cards use separate playback speeds in the edit. The four counter readings come from capture frames 120, 150, 180 and 210. These are demo values. The [Neon Loop opening](clips/opening.json) and [kart changes](clips.json) come from the saved pilot. The [composer footage](clips/stream-shots.json) uses synthetic text in an isolated Studio with a local send and reply. See the [capture notes](../../scripts/intro/capture/README.md) and [optional voiceover](voiceover.md).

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

**Restoring the audio.** For the same mix, use a permitted copy of the full recording, decoded to stereo 48 kHz WAV as `marketing/intro/audio/track.wav`, with the committed [track timing](audio/track.json). Only keep one input, since `track.mp3` takes precedence. A fresh checkout without the song supports `npm run intro -- --draft=preview` with clicks. A full click-only test needs `npm run intro -- --review --click`, so it cannot silently replace the music.

**Changing songs.** Put the replacement WAV or MP3 in the same location. Edit `bpm`, `offset` (seconds to the first downbeat), `drop` (seconds to the second bar of the chosen excerpt), `source` and `url` in the metadata. Use a track with one bar of lead-in and seven bars after the drop. The edit always uses eight bars. Re-run media preparation before previewing in Studio. The root render does this automatically.

Remotion offers a free license to individuals and companies of up to three people. Check the [Remotion licensing terms](https://www.remotion.dev/pricing) for eligibility before rendering commercially.

### Final review

| Output | Pixels | Bytes | Duration | Half-second samples |
| --- | --- | ---: | ---: | --- |
| [stream-code-intro.mp4](out/stream-code-intro.mp4) | 1920×1080 | 17,152,240 | 15.16 s | [Sheet](qa/stream-code-intro.jpg) |
| [stream-code-intro-nourl.mp4](out/stream-code-intro-nourl.mp4) | 1920×1080 | 17,123,356 | 15.16 s | [Sheet](qa/stream-code-intro-nourl.jpg) |
| [stream-code-intro-vertical.mp4](out/stream-code-intro-vertical.mp4) | 1080×1920 | 16,525,317 | 15.16 s | [Sheet](qa/stream-code-intro-vertical.jpg) |
| [stream-code-intro-vertical-nourl.mp4](out/stream-code-intro-vertical-nourl.mp4) | 1080×1920 | 16,493,007 | 15.16 s | [Sheet](qa/stream-code-intro-vertical-nourl.jpg) |
| [poster.png](out/poster.png) | 1920×1080 | 2,364,916 | Still | Still |
| [stream-code-intro.gif](out/stream-code-intro.gif) | 576×324 | 6,920,082 | 15.10 s | [Sheet](qa/stream-code-intro-gif.jpg) |

The [file report](qa/report.json) shows the full decode checks. AAC padding brings each container to 15.16 seconds. The four cuts have identical decoded stereo music at −14.41 LUFS and −2.33 dBTP. Comparing the mix to the original at 1, 4, 8, 12 and 14 seconds yielded the same 3 ms offset throughout. No black frames were detected. The [phone strip](qa/phone.jpg) shows the opening, simultaneous tasks, masked reply and final meters at 360 pixels wide.

All five sheets, the poster and the phone strip were reviewed. The six-card grid uses three columns on the landscape opener and two on phones. In the closer view the cards fill two columns or one vertical stack. The task focus switches instantly between three stationary lines. Small in-game pointers can move through the camera edges, with the task summaries kept in the frame. No earlier branding appeared.
