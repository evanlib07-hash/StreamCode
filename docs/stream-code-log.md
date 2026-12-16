# Stream Code · December 15

Started from `ef9d7c2` on `visual-preview`. Five upstream commits brought in the [three-stage brief](prompts/STREAM%20CODE%20DEC%2015%20PROMPT%20FOR%20CODEX.md) and an unconnected privacy prototype. The working tree was clean. All work and testing uses the private checkout and isolated fixtures. The live workspace on port 4174, the installer, sign-in and streams stay untouched.

## 1. Rename

The package is `stream-code`. The display name is **Stream Code**. The offline file is [Stream Code Replay.html](../Stream%20Code%20Replay.html). The browser check passed offline, including the new title. A manual check caught the old name on the replay car. The new plate reads STREAM.

The bundled Windows installer remains the old Larp Code build. On Windows, `npm run release` creates `packaging/dist/Stream Code Setup.exe` and its `.sha256` after the build prerequisites are installed. The previous binary and checksum are preserved.

| Area | Commits on visual-preview |
| --- | --- |
| UI, SVG wordmark, native icons and car | `8121fea`, `a493e8e`, `dd937a0` |
| Package, docs, self-contained replay and screenshot | `486d529`, `3b05ead`, `937245c`, `cf32c06` |
| Windows and macOS shells, install script and NSIS | `fd3a0f0`, `12c98e0` |
| Browser settings, launcher and local storage | `ca87356`, `7cd7802` |
| Game API and preview tools | `cbea8bd` |

The launcher checks for an active older workspace first. If the new data directory is absent, it copies the previous profile to a staging directory beside it, then renames the complete copy. It leaves the source alone, excludes launch locks, process records and disposable capture profiles, and redirects only project paths under the copied Projects directory. External paths, saved conversations and speech models survive. Test directories bypass migration. Private Node downloads use a separate StreamCodeRuntime folder to avoid creating the destination too soon.

Browser settings recover old values on first read in the same profile and origin. New `streamcode-*` values take precedence, even when cleared. Save any in-memory draft before switching applications. Windows waits for the copied WebView2 profile and macOS imports the old WebKit store before opening a new one. Native packaging and shell scripts were checked statically. No native build, install or live profile migration was attempted.

The name audit leaves the original repository address, installer and checksum, historical prompts, previous production material, migration inputs and compatibility tests. Games use `window.streamcode`. The permanent `window.larp` alias shares its marks, outlines and Three.js hooks. Older demo hooks, events, MCP names, embedded messages, scratch-directory exclusions and CSS selectors remain compatible.

The sandbox closed Chromium early in three preview tests and the first UI capture. With isolated browser processes allowed, all **108 unit tests** passed. All **18 UI checks** passed, including offline replay, live captures, dictation, 3D outlines and Full talk. The replay was regenerated and tested offline again after the last branding edits.

The rename reached origin/visual-preview at `54e3aa3`.

## 2. Private info

Private info starts enabled, independently of Stream safe. Use the eye in Main, Full talk or compact chat, or Ctrl/Cmd+Shift+H. The preference is `streamcode-hide-private`, with first-read fallback to the previous key. [Pasted test values](private-info/prompt.png) and [masked reply](private-info/reply.png) show the actual UI with synthetic data.

- The prototype scanned only visible fragments. The new observer rechecks changed blocks across markup, including the original contents of earlier chips. It follows growing text before paint, restores changed attributes and titles safely, and handles a conversation detached by Stream safe. Weak maps keep originals out of HTML. An isolated 5,000-row fixture took about 55 ms to mask initially and 0.2 ms to update one row on the test computer.
- The old overlay could reveal underlying letters when it drifted. The field now hides all native glyphs and selection ink for a matched value. An aligned mirror paints the ordinary words and opaque hatched spans. The editable field still controls the caret and receives changes from dictation, pasted text, queued edits and restored drafts. A width observer refits the prompt after a split or mobile resize.
- Copy buttons and Codex use the originals. The clipboard fallback avoids a native plaintext dialog when protected. A private Markdown link keeps its destination in memory while hidden so hovering it cannot reveal a secret in the status bar. Opening links, game pixels, captured windows, the system clipboard and files on disk are outside this filter.
- Provider prefixes and unfinished emails are covered while growing. The detector recognizes URL-encoded addresses, quoted passwords, labelled bank and routing numbers, validated cards and IBANs, IP addresses and account names in paths. Bare UUIDs, hex hashes, CSS colors, loopback URLs, package versions, unqualified `1.2.3.4` and environment or placeholder references stay readable. Explicit credential and network context takes priority. Detection is heuristic. Review the broadcast before going live.

Implementation commits were `d2284fb` and `3e8f913` for DOM updates, `bb70259` for detection, `c2cafb4` for editing, `7154254`, `ec4eaee` and `3508645` for wiring and layout, `3ae8660` for documentation, and `b045ff9`, `e482208` and `283efe3` for tests and screenshots.

All **113 unit tests** and **19 UI checks** passed. The browser test compares real pixels with both suppressed text and missing covers. It checks the first paste frame, every rendered reply frame, keyboard and touch controls, preserving the originals for copy, queue edits, saving and sending, all three styles and Full talk. The first version of the test sometimes captured a copy confirmation over the field. Waiting for that toast to clear gave three consecutive clean runs with 73, 75 and 74 sampled reply frames. Recreate the screenshots with `node scripts/private-check.mjs --record`. Native WebKit remains untested.

Private info reached origin/visual-preview at `b336b6f`.

## 3. First intro · archived

**CLICK TRACK ONLY.** No licensed song was supplied. The 124 BPM click, impacts, transitions and eight meter ticks use the existing short effects. The old score stays in the legacy pipeline. No separate teaser was made.

The capture commits are `e7288da` and `1131dd5`. The opening compresses pilot assignments over the second recorded Neon Loop build. The isolated test composer uses a synthetic prompt, paste, intercepted submission and reply. Both test takes kept Private info enabled. No real builds were run. Earlier crew and stats shots were cropped to remove the entire branded header before rendering. Only the game, assignment table and stats strip enter the edit.

The sound and renderer are `c00e149` and `d9b5db2`. The two-layout preview and npm entry point are `56d8f53` and `c139701`. Three rounds of [framing and timing fixes](https://github.com/evanlib07-hash/larp-code/blob/2a5e0fa603ea41c6a9cc9357fd5f522541252e73/marketing/intro/NOTES.md) are in `de00b73`. Remotion's browser needed permission to run outside the sandbox. Both stand-in and real-footage previews completed. Opening geometry passed 348 task-label checks per orientation. Each of the 570 frames across both composer takes passed the capture checks.

| Elapsed | Picture |
| --- | --- |
| 0.00–1.93 s | Three agents on the circuit |
| 1.93–2.90 s | Wordmark on the drop |
| 2.90–4.35 s | Type and send the request |
| 4.35–5.81 s | Crew rows fill |
| 5.81–9.68 s | Spoiler, chevrons and trails |
| 9.68–11.62 s | Key and email covered on paste |
| 11.62–13.55 s | Hidden-value chips in a reply |
| 13.55–17.42 s | Subagents, Tokens used and Cost roll |
| 17.42–19.35 s | Wordmark, tagline and optional URL |

The optional voiceover and legacy guide are in `fefecef`. The tempo guard in `bea8f05` leaves room for AAC padding and was checked from 97 through 180 BPM. The final exports, review notes, README and preserved archive links are in `bbe8d44`.

| Export | Bytes | Duration |
| --- | ---: | ---: |
| [stream-code-intro.mp4](https://github.com/evanlib07-hash/larp-code/blob/2a5e0fa603ea41c6a9cc9357fd5f522541252e73/marketing/intro/out/stream-code-intro.mp4) | 18,370,345 | 19.37 s |
| [stream-code-intro-nourl.mp4](https://github.com/evanlib07-hash/larp-code/blob/2a5e0fa603ea41c6a9cc9357fd5f522541252e73/marketing/intro/out/stream-code-intro-nourl.mp4) | 18,327,809 | 19.37 s |
| [stream-code-intro-vertical.mp4](https://github.com/evanlib07-hash/larp-code/blob/2a5e0fa603ea41c6a9cc9357fd5f522541252e73/marketing/intro/out/stream-code-intro-vertical.mp4) | 19,529,898 | 19.37 s |
| [stream-code-intro-vertical-nourl.mp4](https://github.com/evanlib07-hash/larp-code/blob/2a5e0fa603ea41c6a9cc9357fd5f522541252e73/marketing/intro/out/stream-code-intro-vertical-nourl.mp4) | 19,480,086 | 19.37 s |
| [poster.png](https://github.com/evanlib07-hash/larp-code/blob/2a5e0fa603ea41c6a9cc9357fd5f522541252e73/marketing/intro/out/poster.png) | 1,652,323 | Still |
| [stream-code-intro.gif](https://github.com/evanlib07-hash/larp-code/blob/2a5e0fa603ea41c6a9cc9357fd5f522541252e73/marketing/intro/out/stream-code-intro.gif) | 7,087,242 | 19.40 s |

The [machine report](https://github.com/evanlib07-hash/larp-code/blob/2a5e0fa603ea41c6a9cc9357fd5f522541252e73/marketing/intro/qa/report.json) covers the clean 60 fps render. Each film has 1,161 frames or 19.35 seconds of picture plus AAC padding. All four passed full decode, dimensions, fast start, black-frame, size and audio checks. Stereo AAC measured −14.04 LUFS and −1.66 dBTP. TypeScript and 113 unit tests passed. No app UI changed in this phase.

**Quality review.** Both compositions use deliberate camera moves, framed app windows and a single highlighted action at a time. The [phone view](https://github.com/evanlib07-hash/larp-code/blob/2a5e0fa603ea41c6a9cc9357fd5f522541252e73/marketing/intro/qa/phone.jpg) shows legible captions, task callouts, covered values and all three counters. Small secondary labels travel through the frame edge during races. The active task is repeated below the game. The half-second sheets show continuous motion and no old branding. Each opening assignment stayed inside both crops. No shot sits still for two seconds. Timing passes against the click, including the downbeat and meter ticks. Musical fit remains untested until there is a licensed song. See [the six review answers and three passes](https://github.com/evanlib07-hash/larp-code/blob/2a5e0fa603ea41c6a9cc9357fd5f522541252e73/marketing/intro/NOTES.md#final-review).

## Faster six-agent edit · archived at `32507a4`

The follow-up request replaced the click track, shortened the edit and removed rising text. The new cut is 908 frames, down from 1,161. All six Arcade cards appear together in the opening and return in three more shots. The three Neon Loop tasks are all visible during the kart changes. Complete lines cut in together, and the changing counter values stay on a fixed baseline.

The Harbor City capture (`b321a02`) uses the offline replay. Its game runs at normal speed in the capture with Boost from frame 60. A separate 10× simulation pass supplies six active cards with 7–12 different states each. The [manifest](https://github.com/evanlib07-hash/larp-code/blob/32507a4373f7cecbe5bf83466b42da75fd596a88/marketing/intro/clips/harbor.json) contains the exact rectangles and metered values. No new app session or live prompt was used.

The eight-bar edit (`82dffd9`) uses the outro of [earfzilla’s “Vintage Vuitton”](https://www.youtube.com/watch?v=XZp-OwVoLHU), obtained with yt-dlp as requested. Measured tempo is 126.8066 BPM. The source stays local. The four private MP4 exports contain the excerpt beginning at 68.166 seconds. No synchronization or public distribution rights were verified.

The first production attempt caught a syntax error in the new meter lookup. After correction, the first AAC export peaked at −0.83 dBTP. A second audio-only test also overshot. The limiter adjustment (`bf92c63`) left room for transients after encoding while preserving timing.

The revised exports are in `0bbb92f`. All four MP4s passed decode and size checks, with 15.13 seconds of video and a 15.16-second container. All encoded mixes measured −14.41 LUFS and −2.33 dBTP. Matching the decoded audio against the original five times gave a stable 3 ms offset. TypeScript and all 113 unit tests passed. No Studio UI changed.

| [stream-code-intro.mp4](https://github.com/evanlib07-hash/larp-code/blob/32507a4373f7cecbe5bf83466b42da75fd596a88/marketing/intro/out/stream-code-intro.mp4) | 1920×1080 | 17,152,240 | 15.16 s | [Sheet](https://github.com/evanlib07-hash/larp-code/blob/32507a4373f7cecbe5bf83466b42da75fd596a88/marketing/intro/qa/stream-code-intro.jpg) |
| [stream-code-intro-nourl.mp4](https://github.com/evanlib07-hash/larp-code/blob/32507a4373f7cecbe5bf83466b42da75fd596a88/marketing/intro/out/stream-code-intro-nourl.mp4) | 1920×1080 | 17,123,356 | 15.16 s | [Sheet](https://github.com/evanlib07-hash/larp-code/blob/32507a4373f7cecbe5bf83466b42da75fd596a88/marketing/intro/qa/stream-code-intro-nourl.jpg) |
| [stream-code-intro-vertical.mp4](https://github.com/evanlib07-hash/larp-code/blob/32507a4373f7cecbe5bf83466b42da75fd596a88/marketing/intro/out/stream-code-intro-vertical.mp4) | 1080×1920 | 16,525,317 | 15.16 s | [Sheet](https://github.com/evanlib07-hash/larp-code/blob/32507a4373f7cecbe5bf83466b42da75fd596a88/marketing/intro/qa/stream-code-intro-vertical.jpg) |
| [stream-code-intro-vertical-nourl.mp4](https://github.com/evanlib07-hash/larp-code/blob/32507a4373f7cecbe5bf83466b42da75fd596a88/marketing/intro/out/stream-code-intro-vertical-nourl.mp4) | 1080×1920 | 16,493,007 | 15.16 s | [Sheet](https://github.com/evanlib07-hash/larp-code/blob/32507a4373f7cecbe5bf83466b42da75fd596a88/marketing/intro/qa/stream-code-intro-vertical-nourl.jpg) |
| [poster.png](https://github.com/evanlib07-hash/larp-code/blob/32507a4373f7cecbe5bf83466b42da75fd596a88/marketing/intro/out/poster.png) | 1920×1080 | 2,364,916 | Still | Still |
| [stream-code-intro.gif](https://github.com/evanlib07-hash/larp-code/blob/32507a4373f7cecbe5bf83466b42da75fd596a88/marketing/intro/out/stream-code-intro.gif) | 576×324 | 6,920,082 | 15.10 s | [Sheet](https://github.com/evanlib07-hash/larp-code/blob/32507a4373f7cecbe5bf83466b42da75fd596a88/marketing/intro/qa/stream-code-intro-gif.jpg) |

See [timestamps and editing instructions](https://github.com/evanlib07-hash/larp-code/blob/32507a4373f7cecbe5bf83466b42da75fd596a88/marketing/intro/NOTES.md), [phone frames](https://github.com/evanlib07-hash/larp-code/blob/32507a4373f7cecbe5bf83466b42da75fd596a88/marketing/intro/qa/phone.jpg) and the [encoded file report](https://github.com/evanlib07-hash/larp-code/blob/32507a4373f7cecbe5bf83466b42da75fd596a88/marketing/intro/qa/report.json).

## Current intro · Watch agents work

Three agents are building Neon Loop on the first frame. “Watch agents work.” appears immediately. One extra bar gives the prompt, the crew and both privacy shots more time. The picture runs 17.15 seconds, up from 15.13. Complete captions and counter values still change in place. All six Arcade cards appear in the close-up, boost and counter scenes.

- `5108509` adds “Night Shift”, an original instrumental for the edit. The plucked hook, bass, percussion and transitions are synthesized without third-party recordings. The current renderer ignores the earlier song. Earlier private exports remain in Git history.
- `331cdf1`, `72d9078`, `ca736bc` and `59d626a` provide high-density captures of the cursors, composer, kart and Harbor City dashboard from the saved pilot, synthetic privacy example and offline demo. No live prompt or Studio connection was used.
- `1200a9d` retimes the shots and captions, adds phone-size task summaries, wires the score and draws each layout at double resolution. The 4K masters with clean end cards stay local in `marketing/intro/masters/` to keep the published files below 25 MB each.
- `6e0028e` contains the 1080p60 exports, 4K poster, GIF, QA sheets and [render notes](../marketing/intro/NOTES.md).

The first media preparation and type check ran while the new Harbor clip was still finishing. Both passed with the completed inputs. The browser closed between the final video and the poster after an interruption. A fresh browser rendered the poster, the review script decoded all six MP4s again and the GIF came from the clean landscape cut. All 113 tests passed. This revision changes no Studio UI.

The [quality review](../marketing/intro/NOTES.md#quality-review) and [phone samples](../marketing/intro/qa/phone.jpg) cover the three selling points, steady text, active highlights and both layouts. Small in-game pointers can reach the edge on turns. Task summaries keep the assignments readable. No old branding appeared in the reviewed sheets.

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


| Output | Pixels | Bytes | Duration | Half-second samples |
| --- | --- | ---: | ---: | --- |
| [poster.png](../marketing/intro/out/poster.png) | 3840×2160 | 6,970,883 | Still | Still |
| [stream-code-intro.mp4](../marketing/intro/out/stream-code-intro.mp4) | 1920×1080 | 17,059,523 | 17.17 s | [Sheet](../marketing/intro/qa/stream-code-intro.jpg) |
| [stream-code-intro-nourl.mp4](../marketing/intro/out/stream-code-intro-nourl.mp4) | 1920×1080 | 17,035,391 | 17.17 s | [Sheet](../marketing/intro/qa/stream-code-intro-nourl.jpg) |
| [stream-code-intro-vertical.mp4](../marketing/intro/out/stream-code-intro-vertical.mp4) | 1080×1920 | 16,515,346 | 17.17 s | [Sheet](../marketing/intro/qa/stream-code-intro-vertical.jpg) |
| [stream-code-intro-vertical-nourl.mp4](../marketing/intro/out/stream-code-intro-vertical-nourl.mp4) | 1080×1920 | 16,485,423 | 17.17 s | [Sheet](../marketing/intro/qa/stream-code-intro-vertical-nourl.jpg) |
| [stream-code-intro.gif](../marketing/intro/out/stream-code-intro.gif) | 576×324 | 7,940,374 | 17.20 s | [Sheet](../marketing/intro/qa/stream-code-intro-gif.jpg) |
| Local stream-code-intro-4k.mp4 | 3840×2160 | 49,694,436 | 17.17 s | [Sheet](../marketing/intro/qa/stream-code-intro-4k.jpg) |
| Local stream-code-intro-vertical-4k.mp4 | 2160×3840 | 48,219,717 | 17.17 s | [Sheet](../marketing/intro/qa/stream-code-intro-vertical-4k.jpg) |

All six videos have 1,029 frames at 60 fps with 17.17 seconds of container time including AAC padding. The decoded audio measures −14.20 LUFS and −2.74 dBTP. A comparison at nine positions from 0.15 through 16.50 seconds found zero offset from the source mix on a 12 kHz analysis grid. All six decoded mono checks matched. Full decoding found no black frames. The [report](../marketing/intro/qa/report.json) lists the exact settings.

## Remaining decisions and builds

- On Windows follow the [release guide](../packaging/README.md) and run `npm run release`. The bundled installer and checksum still belong to the earlier Larp Code build.
- On macOS run `sh desktop/mac/build.sh` for **Stream Code.app**. Native migration and packaging still need platform testing.
- Optionally rename the GitHub repository. Its name and remote are unchanged.
- For a linked end card, replace `{{URL}}`, then rerender with `npm run intro` using the [instructions](../marketing/intro/NOTES.md#render-and-adjust). The URL-free versions are available now.
- Review and approve the [poster](../marketing/intro/out/poster.png). The [voiceover](../marketing/intro/voiceover.md) is optional.
