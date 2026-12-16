# Stream Code · Watch agents work

Three agents are working on the circuit from the first frame. On phones, each task also gets its own line below the game. The close-up shifts to six agents on the same build. Captions cut in as a whole, and the counters switch values in place.

The edit lasts 17.15 seconds at 60 fps. An extra bar gives the opening, the prompt, the crew and both privacy shots more time than in the [eight-bar cut](https://github.com/evanlib07-hash/larp-code/blob/32507a4373f7cecbe5bf83466b42da75fd596a88/marketing/intro/NOTES.md).

### Music

“Night Shift” is an original instrumental written for this edit. The [score and synthesizer](remotion/tools/groove.mjs) generate the plucked lead, chords, sliding bass, drums and transitions from oscillators and seeded noise. The drums thin out for the privacy shots and return on the boost. The last four notes ring over the end card.

A fresh checkout generates the music at 48 kHz in stereo. The [tempo file](audio/track.json) sets nine bars at 126 BPM. The renderer ignores any old recordings in the audio folder. No external samples, vocals or music downloads are used.

To change the hook, edit the MIDI notes and sixteenth-note positions in `melody`. To replace the whole piece, supply a new `groove` function that returns interleaved stereo PCM for exactly the requested sample count. Start on beat zero. Keep nine bars or also revise the cut points and the end-card allocation. Run `npm run prepare-media` in the Remotion folder to hear the change in Studio.

### Edit

| Time | First frame | Picture |
| --- | ---: | --- |
| 00:00.00 | 0 | “Watch agents work.” Three color-coded tasks on Neon Loop |
| 00:01.90 | 114 | Stream Code wordmark on the downbeat of bar two |
| 00:02.85 | 171 | A prompt for a spoiler and neon trails |
| 00:04.28 | 257 | Spoiler, turn chevrons and trails appear as the task highlights change |
| 00:07.15 | 429 | Six active agents in close-up |
| 00:08.57 | 514 | A paste with the API key and email masked |
| 00:09.77 | 586 | Both hidden-value chips in the reply |
| 00:10.95 | 657 | Harbor City boost with the full crew |
| 00:13.33 | 800 | Six cards plus Subagents, Tokens used and Cost |
| 00:15.23 | 914 | Wordmark, tagline and optional URL through 00:17.15 |

**Sources.** The [opening](clips/opening.json) and [kart changes](clips.json) use the saved Neon Loop pilot. [Harbor City](clips/harbor.json) is the offline demo with a separate 10× simulation pass for the cards. Counter values come from demo frames 120, 150, 180 and 210. The [composer](clips/stream-shots.json) uses synthetic input and a local reply. See the [capture notes](../../scripts/intro/capture/README.md) for source sizes and the [optional voiceover](voiceover.md) for narration cues.

### Render and adjust

Install Node 22 or later and run `npm ci` at the repository root. Windows uses the checkout’s FFmpeg. On other platforms install FFmpeg with libx264 or set `FFMPEG` to its executable. Install the pinned Remotion dependencies separately.

```sh
cd marketing/intro/remotion
npm ci
npm run prepare-media
npm run check
npx remotion studio
```

Choose Main, Vertical or Poster. Edit the beats, captions and default end card in [src/timeline.ts](remotion/src/timeline.ts). The URL versions use the literal `{{URL}}` until you supply a landing page. Use the versions ending in `-nourl.mp4` for a clean end card.

From the repository root, use these commands.

| Command | Result |
| --- | --- |
| `npm run intro -- --draft=preview` | Quick review of both layouts under `remotion/.cache/preview/` |
| `npm run intro -- --review` | Stage the full render under `remotion/.cache/review/` and preserve the current exports |
| `npm run intro` | Render, validate and copy the finished files into `marketing/intro/` |
| `npm run intro -- --url=https://example.com` | Render with a custom address on the URL versions |

Remotion draws the layout at twice its design resolution for the 4K masters and poster. The two masters have clean end cards and stay in the local `masters/` directory. The four 1080p sharing copies use Lanczos downsampling of the same frames. The GIF is a lightweight silent preview for the README.

Check [Remotion’s licensing terms](https://www.remotion.dev/pricing) before rendering commercially.

### Quality review

- **Design.** Each layout has its own framing and type sizes. On phones the task lines sit below the kart, all six cards form a single stack in close-up and each counter gets a row.
- **Timing.** The score and picture share an absolute beat grid. The first caption is visible on frame zero, the wordmark hits beat four and the reply uses a half-beat cut. The camera eases between accents.
- **Framing.** The game and composer sit inside rounded panels with shadows. The early logo uses a darkened crop of the road behind the wordmark.
- **Focus.** A single task or card brightens at a time in the close-ups. The wider crew shot uses paired highlights. Small pointers in the game can cross the crop on fast turns. The large task summaries stay in place.
- **Phone legibility.** The [phone frames](qa/phone.jpg) show the opening, changing game, crew, privacy and counter views at 360 pixels wide. The largest text carries each point. Small per-agent file details are easiest to read during the close-up.
- **Motion.** The longest shot lasts 2.87 seconds and follows three changes to the kart and track. No shot holds still for two seconds. The captions stay level throughout.

The [initial three review passes](https://github.com/evanlib07-hash/larp-code/blob/2a5e0fa603ea41c6a9cc9357fd5f522541252e73/marketing/intro/NOTES.md#three-revision-passes) cover the early layout and camera work. In this revision, the draft led to a wider view on the turn and a tighter crop of the privacy reply. The second pass inspected the rendered labels, cards and captions at full size. The final review covered the encoded sheets for both end cards, both masters, the poster and the GIF.

### Verified exports

| Output | Pixels | Bytes | Duration | Half-second samples |
| --- | --- | ---: | ---: | --- |
| [poster.png](out/poster.png) | 3840×2160 | 6,970,883 | Still | Still |
| [stream-code-intro.mp4](out/stream-code-intro.mp4) | 1920×1080 | 17,059,523 | 17.17 s | [Sheet](qa/stream-code-intro.jpg) |
| [stream-code-intro-nourl.mp4](out/stream-code-intro-nourl.mp4) | 1920×1080 | 17,035,391 | 17.17 s | [Sheet](qa/stream-code-intro-nourl.jpg) |
| [stream-code-intro-vertical.mp4](out/stream-code-intro-vertical.mp4) | 1080×1920 | 16,515,346 | 17.17 s | [Sheet](qa/stream-code-intro-vertical.jpg) |
| [stream-code-intro-vertical-nourl.mp4](out/stream-code-intro-vertical-nourl.mp4) | 1080×1920 | 16,485,423 | 17.17 s | [Sheet](qa/stream-code-intro-vertical-nourl.jpg) |
| [stream-code-intro.gif](out/stream-code-intro.gif) | 576×324 | 7,940,374 | 17.20 s | [Sheet](qa/stream-code-intro-gif.jpg) |
| Local stream-code-intro-4k.mp4 | 3840×2160 | 49,694,436 | 17.17 s | [Sheet](qa/stream-code-intro-4k.jpg) |
| Local stream-code-intro-vertical-4k.mp4 | 2160×3840 | 48,219,717 | 17.17 s | [Sheet](qa/stream-code-intro-vertical-4k.jpg) |

All six videos have 1,029 frames at 60 fps with 17.17 seconds of container time including AAC padding. The decoded audio measures −14.20 LUFS and −2.74 dBTP. A comparison at nine positions from 0.15 through 16.50 seconds found zero offset from the source mix on a 12 kHz analysis grid. All six decoded mono checks matched. Full decoding found no black frames. The [report](qa/report.json) lists the exact settings.
