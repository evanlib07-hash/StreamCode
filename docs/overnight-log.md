# December 15 overnight run

This run follows the [December 15 instructions as fetched at `378abb4`](https://github.com/evanlib07-hash/larp-code/blob/378abb4d7ecf47bbf8133105ac8a02f48459ea2d/docs/prompts/OVERNIGHT%20DEC%2015%20PROMPT%20FOR%20CODEX.md) and the [original three-lane video brief](https://github.com/evanlib07-hash/larp-code/blob/378abb4d7ecf47bbf8133105ac8a02f48459ea2d/docs/prompts/intro-video/BRIEF.md). The supplied edit uses Playwright, FFmpeg and an original Web Audio score. A later revision of the prompt switched to Remotion and a licensed track while this run was already underway. Those instructions are preserved for a separate production.

## Pushed

Both phases are on `origin/visual-preview`. Each push passed `npm test` with all 100 tests and zero skips, then `npm run test:ui` with all 18 browser scripts.

| Phase | Previous remote | Verified remote | Commits added | Local test output |
| --- | --- | --- | ---: | --- |
| 1. Development and playtests | `378abb4` | `6986ebc` | 43 | `.tmp/overnight-final-phase1.log` |
| 2. Intro and review | `3ff423c` | `23231b3` | 16 | `.tmp/overnight-phase2-integrated.log` |

The final log-only commit follows `23231b3`. Its separate pre-push test run writes to `.tmp/overnight-log-final.log`. No recovery branches were needed.

## Phase 1 starting point

Started from `378abb4` on `visual-preview`. The checkout was clean and fast-forwarded from `3809d4e`. The overnight instructions supersede the dinner prompt's push restriction. Only `origin/visual-preview` is a push target, after both test suites pass.

The four development lanes covered the embedded bridge, Three.js, Studio presence, and agent status with follow-ups and testing. The lead handled tool contracts, guidance, integration and review. The existing steer API supported text and queued messages. Swarm hard needed its own button and a steer limited to the current turn.

Use `2d:name` for sprite silhouettes and `3d:name` for projected marks. Three.js uses an inverted hull so animation and depth occlusion can follow the original mesh. Raw WebGL can request a projected ellipse. The playtests used fresh profiles under `~/larp-playtest/dec15-overnight/` and new loopback ports. No real projects or desktop captures were used.

## First integration review

- Validated target schemas, layered sprite silhouettes, depth-tested Three.js outlines, focus notes, overlapping approval waits and the one-shot steer through the MCP and Studio APIs. Reviewed composited pixels for the fitted SVG, transparent PNG, multi-agent mesh and the testing input warning. The first steer check verified one turn, one original prompt and a separate marker.
- The sandbox closed browser capture processes. Native browser checks ran separately. The existing detached launcher fixture could shut down after a startup retry and fall back to a read of the live health endpoint on port 4174. No prompt, recording, app state or project data went through that endpoint. Fixed the fixture to count successful health probes and use only disposable ports in `67ec13c`. All eight launcher checks then passed.
- Stream safe now masks relative paths. Updated the older expectation that a relative path should remain visible. The narrow-layout replay reported a cursor alignment failure during reduced motion.
- The playtest harness used a separate app copy, driver and Stream safe recording page per game. Its preflight and mock four-turn run passed.

## Live findings and corrections

The isolated games are Skyberry (pixel platformer) and Neon Loop (Three.js racer). Both used GPT-6.3 Astra at low effort. Swarm hard on Skyberry steered the existing turn, preserved the original text and started three workers. The first follow-ups brought back the original player and coin workers, and the original car and track workers. Both rendered games showed the input warning during tests, returned to play and resumed their demos.

- Workers sometimes saved their modules before the entry page. The iframe showed a white 404, so the first input warning could not appear. `9a5a8d8` keeps the embedded root subscribed until the game exists. The updated browser test exercises this exact load order. Missing resources and standalone diagnostics still return 404.
- At 3.27× canvas enlargement, a thin stroke rounded to zero backing pixels on the platformer's coins. `2793000` guarantees one backing pixel per ring and expires missing sprites. The 3.75× fixture checks two colors, collection and reacquisition.
- Narrow task chips displaced the cursor. `3610b2a` wraps them at the target corner. The original 1,000 px assertion passed untouched on rerun.
- Concurrent browser starts while both games recorded exposed a capture timeout and a locked profile. `4aae5e7` bounds startup and capture at 45 seconds and retries cleanup asynchronously. All 13 preview, capture and media tests passed in sequence.
- Skyberry's pause menu and dimming went to the lead alone. The guide now explicitly counts menu plus scenery as multiple areas. This is a model instruction. The app cannot guarantee which owners a model will select. The racer reused both workers on its pause follow-up. The platformer's 3D conversion retired all three former workers and started a fresh crew.

## Phase 1 results

| Dinner part | Result | Changes and verification |
| --- | --- | --- |
| 1. Automatic choice | Done | `8d74a15`, `015e67d`, `a6a2096`. Validated styles, box or silhouette selection, forced styles and edge direction. |
| 2. 2D | Done | `acfb66d`, `aa13ae7`, `2793000`. Reversible SVG, image and clipped shapes. Two sprite rings, scale, collection and reacquisition checked in pixels. |
| 3. 3D | Done | `cc3f5b9`, `17bfa5d`. Screen-space expansion of an inverted hull shares geometry, skinning and morphs and respects depth. Tested nested colors, motion, occlusion and cleanup. The cursor samples at most 2,048 vertices on animated meshes. Instanced and custom shader meshes fall back to a projected ellipse. |
| 4. Overlay | Done | `a6a2096`, `3610b2a`, `7ad48ce`. Tested fit scaling, two workers, styles, reduced motion, Stream safe and Full talk. |
| 5. Guide | Done | `f3c89d6`, `21bf938`. Added selectors, named sprites and meshes, local Three.js support and [bridge contracts](preview-video-contract.md). |
| 6. Task lines | Done | `61e4bf5`, `65a3f86`, `41f3101`, `c1da86d`, `af49267`, `91be4f8`. Validated priority, elapsed waits and masking. Across 1,884 samples the harness saw no bare Working or Joining task line. |
| 7. Follow-ups | Partly done | `7834aff`, `94e479d`, `d5dd49d`, `1f3b1f7`, `c9d0573`, `e7038f8`, `23c1b12`. Real steer, returning owners and replacement all worked. One combined pause and dimming change ran solo. The clarified guide was added after that turn. |
| 8. Testing | Done | `3b76205`, `99959d4`, `1e4635c`, `efa9f9e`, `9c35f2a`, `33b0a4a`. Explicit and derived tests, keyboard and pointer notices, nested passes, demo and manual takeover, historical untested versions and pop-outs verified. A tested badge means the demo and error check ran. |
| 9. Verification | Done | `e297c45`, `17bfa5d`, `7ad48ce`, `6c9fb2f`, `daddb4a`, `2b94de1`. Five new browser checks, fresh offline replay and two real games with three follow-ups each. |

### Exact guidance sent to new threads

> Before editing on each follow-up, split by area. Resume or follow up with existing owners for continuing areas. Even a small menu plus a scenery effect spans two areas. Once a chat has used subagents, delegate multi-area follow-ups in parallel and keep the lead on integration. For a rebuild (2D to 3D, engine or genre change, rewrite), announce “New crew for the 3D rebuild” or similar, close the old agents and spawn new specialists. For mixed work keep relevant owners and spawn for new areas.

> Around every test pass call preview_test with action "start" and a short note like “Testing the double jump”, then action "stop" as soon as you finish, including after errors. The lead checks preview_errors, fixes issues, ships the integration and inspects the result.

### Real builds and evidence

| Game and turn | Workers observed | Tested versions | Metered tokens |
| --- | --- | ---: | ---: |
| Skyberry, Swarm hard | player, coins, scenery | 5 | 935,325 |
| Coin spin and landing puff | coins, player reused together for 28.4 s | 3 | 468,203 |
| Pause and dim | Lead only | 1 | 143,822 |
| 3D conversion | berry3, world3, gold3 overlapped for 71.1 s after the old three retired | 7 | 1,605,629 |
| Neon Loop | car, track | 4 | 703,732 |
| Spoiler and chevrons | car, track reused | 3 | 401,223 |
| Pause and pulsing rails | track, car reused briefly | 3 | 365,910 |
| Exhaust trails and finish stripe | car, track reused | 3 | 446,789 |

The two games used **5,070,633 metered tokens** including cached input and workers. Studio recorded **29 versions** with zero reported ship errors. All eight manual takeovers reached Playable and returned to Demo. The playtests ran on ports 52297 and 52282. Both servers closed.

The following evidence stays on the test machine. Paths starting with `.tmp/` are relative to the checkout. `../../.tmp/` is the outer workspace's temporary directory.

- Browser screenshots are in `.tmp/outline-check/`, `.tmp/three-outlines/`, `.tmp/overlay/`, `.tmp/agent-status-qa/`, `.tmp/testing-recheck/` and `.tmp/swarm-{main,plan,result}.png`.
- The Stream safe recordings are `../../.tmp/dec15/platformer-mv2Ark/live.mp4` (501 s, 18,777,331 bytes) and `../../.tmp/dec15/racer-8lg9G3/live.mp4` (409.6 s, 66,374,138 bytes), both sampled at 5 fps. Each directory includes prompts, event and sample logs, screenshots, source snapshots and a summary. The recordings retain the original startup defect.
- Replayed Skyberry's real turn 2 snapshot and focus event after the fixes. The demo preference now survives the waiting page. At 3.278× enlargement, the coin carried 28 exact green backing pixels. See `fixed-wait.png`, `fixed-coin.png`, `fixed-input.png` and `fixed-verification.json` beside its recording.
- The original Skyberry follow-ups hid the running game for 9.8, 11.2 and 26.3 seconds before the first edit. `711fbce` compares the actual roots inside the adapter. A continuing game stays on screen, with the existing log, while a different folder with the same name still starts separately. Confirmed with the two-turn browser fixture in `.tmp/testing-follow/continuing.png` and a same-name directory unit test.

The first complete green run passed **99/99 unit tests** with no skips, then all 18 browser scripts including the real-time replay. See `.tmp/overnight-green1.log`. During the next run a temporary history-write failure left a warning covering Send in Full talk. `6986ebc` retries the current snapshot after a failed save and clears the warning on recovery. The forced-failure test and standalone Full talk rerun passed.

**Phase 1 pushed** to `origin/visual-preview` from `378abb4` through `6986ebc` (43 commits). The final gate passed **100/100 unit tests**, no skips, and all **18 UI checks**, with a 9.999 s longest visible gap in Star Run. See `.tmp/overnight-final-phase1.log`.

### What worked and what remains

Swarm hard, parallel owner returns, a fresh crew on the rebuild, manual takeovers and explicit test indicators all worked in the pilots. The original focus defects and startup gaps are described above. Remaining development limitations, in descending impact, are model discretion on crew reuse, approximate geometry for combined rotations and clipping or unsupported shaders, and a right-edge default when a missing object has never reported a position. Canvas games must redraw to clear old pixels.

## Phase 2 video production

Replayed both isolated games in Studio with sanitized event timelines and saved game snapshots. The replays preserve the real builds, steering and worker use. This took no additional paid prompts. Raw captures, stand-ins, local profiles and test recordings stay outside Git.

The three linked worktrees started in parallel from `6986ebc`. Capture made the screen recordings, motion made the cards and original sound, and assembly proved the edit with temporary footage first. Each used the existing local Playwright, Three.js and FFmpeg packages.

**No whole beats were cut.** Stream safe removes the composer, transcript, model picker and effort controls from the broadcast page. We omitted typing, private steer or queue text and model selection. Control shows the real Swarm hard steer. Full talk shows listening, planning and the playable area without displaying speech. The style changes end with Stream safe already on. We never toggled it off to manufacture an on-screen switch.

Reviewed the first full-HD shot with the car and track task labels, the wordmark and both closing layouts. A 960×540 calibration frame exposed an extra downscale. The first take was corrected before encoding. The host clock jumped from about 01:03 to 11:11 Pacific on December 15 while rendering. Work resumed locally and the remote was still at `6986ebc`. The two interrupted takes were excluded.

### First video review

- Assembly round 1 (`e28dff0`) produced all five MP4s, a GIF, a poster and six contact sheets under `.tmp/intro-standins/`. The synthetic click landed within 0.06 ms at bars 3, 12 and 30. On this FFmpeg version the muxer counts the AAC priming block in two duration fields. The exporter checks the audio edit list and track timings before correcting these fields. The preview edits run 60.000 and 15.484 seconds.
- Reviewed the game builds, agent task lines, native Full talk F8 listening screen, visual styles and initial control shot. The capture browser uses a generated audio signal and cancels listening. No microphone, speech model or transcription is needed. Moved the Swarm hard caption ahead of the recorded click. Asked for a cleaner pitch because the focus label covered part of the repeated completion message. The new shot uses the 2D and 3D versions of Skyberry.
- Replaced the opening Skyberry shell after Swarm hard, target labels from the unfinished 3D conversion during stats and a brief blank during the handoff to the player. The crew sequence uses four Neon Loop builds to show the spoiler, turn markers and trails appearing.
- Checked the synthesized bed by ear and decoded the audio. Both stereo music stems landed on the nearest 48 kHz sample (2,880,000 and 743,226 frames). Both stems and all five effects peak at −5 dBFS.

### Reviewed sources and assembly

- Capture `a455a8b`, `161c37b`, merged as `b37cda5`. Compared 20 takes, including four reshoots. Reviewed eight exported clips every 0.5 seconds and scanned every decoded frame. The pitch trim moved eight frames earlier to avoid a five-frame flash of the completion screen. The clips are silent 1920×1080 H.264 at 60 fps, CRF 15, with a second of footage at each end. The largest is 22,714,178 bytes. [Pilot prompts](../scripts/intro/capture/script.json) and [source edit points](../marketing/intro/clips.json) are included.
- Motion `38a220a`, `a96fb2d`, `70b6159`, `628f1f9`, merged as `83914e1`. Replaced a stale caption manifest left by the concurrent render, then verified all 20 VP9 files against the revised frame counts, format and timing. The wordmark lasts 1.2 s, the seven captions last 1.93–3.87 s each, and each end card supplies 233 frames. See the [scene timings](../marketing/intro/scenes/scenes.json), [bar-by-bar arrangement](../scripts/intro/audio/README.md) and [effect cues](../marketing/intro/audio/cues.json).

### Timeline

The film uses 31 bars of 4/4 at 124 BPM. Cut points below are rounded to the nearest 60 fps frame.

| Start (s) | Frame | Picture |
| ---: | ---: | --- |
| 0.000 | 0 | Cold open on Neon Loop with car and track agents, focus labels and outlines |
| 3.867 | 232 | Wordmark, then Skyberry changes from 2D to 3D under both pitch captions |
| 9.683 | 581 | Crew returns, adds a spoiler, track chevrons and exhaust trails |
| 23.233 | 1394 | Subagent, token and estimated cost counters change |
| 29.033 | 1742 | Swarm hard steers Skyberry. Three workers take different areas |
| 36.767 | 2206 | Full talk goes from private F8 listening to the plan and game |
| 44.517 | 2671 | Terminal, Arcade and Broadcast with Stream safe on |
| 50.317 | 3019 | Testing ends, the player takes the wheel and crosses the finish line |
| 56.133 | 3368 | Title, tagline and optional URL line to 60.000 s |

The eight-bar teaser starts the crew, play and end shots at frames 232, 465 and 697 after the cold open. Playable sounds at 8.052 s in the teaser and 52.323 s in the long cut.

### Full edit review

The first mix exceeded the true-peak limit by 0.05 dB. Lowering the pre-encode peak target to −2.8 dBTP left headroom for the AAC codec. Music ducks for the larger effects and stays steady under the stat ticks. The first complete render measured −14.36 LUFS and −1.81 dBTP for the long cuts, and −14.57 LUFS and −2.28 dBTP for the teaser. Compared decoded audio with the source mix at bars 3, 12 and 30 and teaser bars 3, 5 and 7. The best match landed at zero samples of offset at every checkpoint. A separate listen-through found no pops, clipped effects or audible sync problems.

Reviewed all six first-run contact sheets. The initial portrait split repeated part of the racetrack and spent too much space on unused panels. A landscape zoom clipped the planning headline at the Swarm hard click. Requested tighter portrait strips around the actual controls, more space for the game, and wider stats and control shots before a clean rebuild.

The revised assembly (`be264bc`) follows the player between platforms and stacks the relevant task or status strip with the game. The new framing keeps the entire planning headline, the stats and the handoff badge visible. [Try Main](../README.md#try-main) now links the URL-free edit and shows the looping GIF (`0ecced8`).

**Additional finding.** A toolbar review caught a red error count 7.783 seconds into the original Control clip. Chromium reported a ResizeObserver warning when the capture script switched from Full talk to Main and resized the iframe twice in a single tick. The underlying scripted switch remains reproducible in `.tmp/diag.mjs` in the capture worktree. The original pilot reported no game error. The replacement stays in Full talk through the jump and the recorder now rejects bridge errors or a visible error badge. Verified 615 raw frames and 585 exported frames in this take (`7b920c5`, merged as `1e02203`). No in-app errors were suppressed. Checked all other source toolbars. The final count was 21 takes.

### Final outputs

Rebuilt twice with `npm run intro` using the committed clips, scenes and sound. The second build started with empty output and intermediate directories. Both runs had identical frame counts, timing and AAC hashes. Parallel H.264 encoding changed file sizes by up to 35,558 bytes. Mean frame similarity (SSIM) ranged from 0.990391 to 0.997534 across the five MP4s. The GIF palette and poster also vary slightly. Final decoded audio stayed at −14.36 LUFS / −1.81 dBTP for the main and vertical edits and −14.57 LUFS / −2.28 dBTP for the teaser.

All MP4s use 60 fps H.264 High with fast start and 48 kHz stereo AAC encoded at a 192 kb/s target. Landscape and teaser are 1920×1080. Portrait is 1080×1920. There are 3,600 frames per long edit, 929 in the teaser and 186 in the 640×360 looping GIF. I reviewed the six final half-second sheets and the poster. Scanning all 15,329 MP4 frames found no blank frames. The brief holds in Full talk correspond to listening and planning. Some secondary labels move beyond the portrait crop while it follows the player.

| Version | Output | Bytes | Seconds | QA sheet |
| --- | --- | ---: | ---: | --- |
| Landscape, no URL | [larp-code-intro-nourl.mp4](https://github.com/evanlib07-hash/larp-code/blob/b336b6f3eea79afb7a768becb1a0294a7a9e3439/marketing/intro/out/larp-code-intro-nourl.mp4) | 17,268,665 | 60.000 | [larp-code-intro-nourl.jpg](https://github.com/evanlib07-hash/larp-code/blob/b336b6f3eea79afb7a768becb1a0294a7a9e3439/marketing/intro/qa/larp-code-intro-nourl.jpg) |
| Portrait, no URL | [larp-code-intro-vertical-nourl.mp4](https://github.com/evanlib07-hash/larp-code/blob/b336b6f3eea79afb7a768becb1a0294a7a9e3439/marketing/intro/out/larp-code-intro-vertical-nourl.mp4) | 17,656,555 | 60.000 | [larp-code-intro-vertical-nourl.jpg](https://github.com/evanlib07-hash/larp-code/blob/b336b6f3eea79afb7a768becb1a0294a7a9e3439/marketing/intro/qa/larp-code-intro-vertical-nourl.jpg) |
| Landscape, URL placeholder | [larp-code-intro.mp4](https://github.com/evanlib07-hash/larp-code/blob/b336b6f3eea79afb7a768becb1a0294a7a9e3439/marketing/intro/out/larp-code-intro.mp4) | 17,271,498 | 60.000 | [larp-code-intro.jpg](https://github.com/evanlib07-hash/larp-code/blob/b336b6f3eea79afb7a768becb1a0294a7a9e3439/marketing/intro/qa/larp-code-intro.jpg) |
| Portrait, URL placeholder | [larp-code-intro-vertical.mp4](https://github.com/evanlib07-hash/larp-code/blob/b336b6f3eea79afb7a768becb1a0294a7a9e3439/marketing/intro/out/larp-code-intro-vertical.mp4) | 17,666,888 | 60.000 | [larp-code-intro-vertical.jpg](https://github.com/evanlib07-hash/larp-code/blob/b336b6f3eea79afb7a768becb1a0294a7a9e3439/marketing/intro/qa/larp-code-intro-vertical.jpg) |
| Teaser | [larp-code-intro-15s.mp4](https://github.com/evanlib07-hash/larp-code/blob/b336b6f3eea79afb7a768becb1a0294a7a9e3439/marketing/intro/out/larp-code-intro-15s.mp4) | 5,162,260 | 15.484 | [larp-code-intro-15s.jpg](https://github.com/evanlib07-hash/larp-code/blob/b336b6f3eea79afb7a768becb1a0294a7a9e3439/marketing/intro/qa/larp-code-intro-15s.jpg) |
| README loop | [larp-code-intro.gif](https://github.com/evanlib07-hash/larp-code/blob/b336b6f3eea79afb7a768becb1a0294a7a9e3439/marketing/intro/out/larp-code-intro.gif) | 7,080,748 | 15.51 | [larp-code-intro-gif.jpg](https://github.com/evanlib07-hash/larp-code/blob/b336b6f3eea79afb7a768becb1a0294a7a9e3439/marketing/intro/qa/larp-code-intro-gif.jpg) |
| Poster | [poster.png](https://github.com/evanlib07-hash/larp-code/blob/b336b6f3eea79afb7a768becb1a0294a7a9e3439/marketing/intro/out/poster.png) | 941,227 | Still | At 1.500 s |

### Integration

The video work fast-forwarded onto `visual-preview` at `9701d12` after 15 commits. The final media is in `02e0080` and the QA sheets in `9701d12`. All 100 unit tests and 18 UI checks passed (`.tmp/overnight-phase2.log`). GitHub declined the push because the branch had advanced through `7829fcf`, `522a373` and `3ff423c`. Merged the remote history intact in `23231b3`. The new changes are confined to `docs/prompts/`. The video files did not change during integration.

### Manual follow-up

1. Replace `{{URL}}` in [copy.json](../scripts/intro/scenes/copy.json). Run `node scripts/intro/scenes/render.mjs --only=end` and then `npm run intro` from the repository root. The README uses the URL-free version.
2. Record the [optional voiceover](../marketing/intro/voiceover.md) if desired. The exports contain original music and sound effects only.
3. Approve the [poster](https://github.com/evanlib07-hash/larp-code/blob/b336b6f3eea79afb7a768becb1a0294a7a9e3439/marketing/intro/out/poster.png) showing three agents around the kart.
4. Check `git branch --list 'overnight/*'` before deleting any unpushed recovery branches. None were created during this run. The three local `intro/*` worktrees remain available for edits and review.
