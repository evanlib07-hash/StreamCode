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
