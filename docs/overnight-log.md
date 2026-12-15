# December 15 overnight run

## Phase 1 in progress

Started from `378abb4` on `visual-preview`. The checkout was clean and fast-forwarded from `3809d4e`. The overnight instructions supersede the dinner prompt's push restriction. Only `origin/visual-preview` is a push target, after both test suites pass.

The four development lanes cover the embedded bridge, Three.js, Studio presence, and agent status with follow-ups and testing. The lead owns the tool contracts, guide, integration and review. The existing steer API supports text and queued messages. Swarm hard still needs its own button and a steer limited to the current turn.

Use `2d:name` for sprite silhouettes and `3d:name` for projected marks. Three.js uses an inverted hull so animation and depth occlusion can follow the original mesh. Raw WebGL can request a projected ellipse. Keep playtest project data in a fresh profile under `~/larp-playtest/dec15-overnight/` and use fresh loopback ports. Port 4174, existing projects and desktop capture are excluded.

## First integration review

- Validated target schemas, layered sprite silhouettes, depth-tested Three.js outlines, focus notes, overlapping approval waits and the one-shot steer through the MCP and Studio APIs. Reviewed composited pixels for the fitted SVG, transparent PNG, multi-agent mesh and the testing input warning. The first steer check verified one turn, one original prompt and a separate marker.
- The sandbox closed browser capture processes. Native browser checks ran separately. The existing detached launcher fixture could shut down after a startup retry and fall back to a read of the live health endpoint on port 4174. No prompt, recording, app state or project data went through that endpoint. Fixed the fixture to count successful health probes and use only disposable ports in `67ec13c`. All eight launcher checks then passed.
- Stream safe now masks relative paths. Updated the older expectation that a relative path should remain visible. The narrow-layout replay reported a cursor alignment failure during reduced motion. Rechecking that layout, the isolated builds and the full suites before pushing.
- No pushes yet. The playtest harness uses a separate app copy, driver and Stream safe recording page per game. Its preflight and mock four-turn run passed.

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

The first complete green run passed **99/99 unit tests** with no skips, then all 18 browser scripts including the real-time replay. See `.tmp/overnight-green1.log`. Repeating the full suite on the final follow-up change before publishing.

Remaining limitations, in descending impact, are model discretion on crew reuse, approximate geometry for combined rotations and clipping or unsupported shaders, and a right-edge default when a missing object has never reported a position. Canvas games must redraw to clear old pixels.
