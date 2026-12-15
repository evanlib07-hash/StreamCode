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
