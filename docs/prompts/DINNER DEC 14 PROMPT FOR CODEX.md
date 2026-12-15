# DINNER DEC 14 PROMPT FOR CODEX

Paste everything below the line into Codex on the `visual-preview` branch.

---

You're working in the Larp Code repo on the visual-preview branch. Read AGENTS.md, CLAUDE.md and HANDOFF.md first.
Stack: Node >= 22, plain ES modules. Tests are node:test in tests/ plus Playwright checks in scripts/*-check.mjs (`npm test`, `npm run test:ui`). Add any new served file to the `assets` allow-list in studio.mjs and to packaging/build.ps1.
Don't start streams or enter credentials, and don't run the installer or setup steps. Only send real prompts to Codex in a separate test copy of the app (its own port and data directory, never the user's app on :4174). Commit each part separately and don't push.

## How to work

You are the orchestrator. Split this into 3–4 subagent lanes (2D/DOM outlines, 3D outlines, Studio overlay and guide, and agent status, follow-up swarms and testing mode), review each diff, run `npm test` and `npm run test:ui` after each round, and keep going in rounds until it's done and verified. Subagents commit only their own files with explicit paths.

## The goal

Viewers watching a stream should always know three things at a glance: **which agent is working on what**, **that the crew is still alive on follow-up prompts**, and **whether the game on screen is being tested by an agent or is the viewer's/streamer's to play**. Today all three are sometimes unclear. Parts 1–5 make the target object obvious; parts 6–8 fix the rest.

### Agents always show what they're touching

When an agent works on part of the game, viewers should see exactly which thing it's on, in that agent's color (the same color as its row in `$ top` and its cursor). The bounding boxes we have now look great; keep them as the first choice. But a box isn't always possible or honest: the thing might be a sprite drawn inside a canvas with no DOM element, a rotated or oddly shaped object, a 3D mesh, or something whose box would cover half the screen. In those cases, **outline the object itself** in the agent's color instead of drawing a box around empty space.

Read how focus works today before changing it: preview_focus in adapters/preview-mcp.mjs, target validation in adapters/preview-shapes.mjs (`wholePage()`, the `3d:` mark names), the in-page bridge in adapters/live.js (`window.larp.mark(name, {x,y,w,h}, canvas)`, which sends `rect` messages), the overlay drawing in public/studio/presence.js and presence.css, and the 3D section of PREVIEW_GUIDE in adapters/studio.mjs.

## 1. Pick the right highlight automatically

Add a highlight `style` to focus targets: `"box"`, `"outline"` or `"auto"` (the default). With `auto`:
- **Box** when there's a clean, reasonably tight rectangle: a normal DOM element, or a `3d:` mark whose rect is sensible.
- **Outline** when a box would be wrong: the element is rotated or skewed, it's an SVG path, an image with transparency or a non-rectangular shape (clip-path, border-radius ≥ 50%), the rect covers more than about 40% of the preview, the target is a canvas sprite or 3D object registered for outlining (below), or the rect is tiny and moving fast.
- **Fallback** when neither works (no rect at all, or the object is offscreen): keep the agent's cursor and name chip pinned to the nearest edge of the preview with a small arrow pointing toward where the object is, instead of showing nothing.

The agent can still force `box` or `outline`.

## 2. Outlines for 2D

- **DOM and SVG:** draw the outline on the element itself from inside the preview page (live.js injects it): `outline` plus `outline-offset` for plain boxes, and `filter: drop-shadow(...)` stacked in the agent's color for images, SVGs and transparent sprites, so it hugs the real shape. Remove it cleanly on unfocus and never leave inline styles behind that break the game's own styles (use a data attribute plus an injected stylesheet, not `el.style`).
- **Canvas sprites:** add a bridge helper the game can call while drawing, for example `window.larp?.outline(name, ctx, image, x, y, w, h)` or `window.larp?.outlinePath(name, ctx, path2d)`. It draws a crisp silhouette outline in the agent's color (render the sprite's alpha mask in the color, offset in 8 directions or blurred, under the sprite) only while that name is focused, and costs nothing when it isn't. Also report the rect, as `mark` does today, so the cursor and chip can follow it.

## 3. Outlines for 3D

- Add a small Three.js helper the game can use without a build step, for example `window.larp?.three?.outline(object3d, name)`. It registers the object under a `3d:` name, and while focused draws an outline in the agent's color that follows the mesh: an inverted-hull back-face copy scaled slightly, or an edges overlay for hard-surface models. Pick whichever looks clean on both skinned and static meshes, and say which you chose. Don't require EffectComposer or post-processing passes unless the game already uses them.
- It must keep working while the object moves, animates or is partly hidden, and clean up its extra meshes and materials on unfocus and when the object is removed (no leaks).
- Keep projecting the screen rect every frame, as the current mark code does, so the cursor and name chip follow the object.
- Babylon.js or raw WebGL: if a generic outline isn't practical, fall back to a soft glowing ellipse drawn by the Studio overlay around the projected rect, still in the agent's color.

## 4. Looks and rules for the overlay

- The color is always the agent's color. If two agents touch the same object, draw two outlines (nested, or alternating dashes), never one mixed color.
- Use the same thickness and animation language as the boxes: a quick draw-in when focus starts and a gentle pulse while the agent is editing. Under `prefers-reduced-motion`, keep it static.
- Match the active visualization style: Terminal is thin and crisp, Arcade is thick and bright with a slight glow, Broadcast is soft and rounded.
- The agent name chip stays attached next to the outline (top-left of the projected rect), as it does for boxes.
- Stream safe mode: outlines and chips still show, but chips never include file paths.
- Outlines must stay aligned when the preview is scaled by the fit-to-pane logic, and in Full talk's Build segment.

## 5. Teach the agents

Update PREVIEW_GUIDE in adapters/studio.mjs (keep it short, as the guide is sent every turn):
- For DOM games, nothing changes; focus uses selectors as now.
- For canvas sprites, call `window.larp?.outline(...)` where the sprite is drawn, with a stable name, and focus `"2d:<name>"` (or reuse `3d:` naming; choose one scheme and validate it in preview-shapes.mjs).
- For Three.js, call `window.larp?.three?.outline(mesh, "player")` once when the object is created and focus `"3d:player"`.
- Always give key objects (player, enemies, pickups, UI panels) a name, so agents can point at them.

## 6. Always say what each agent is doing

Sometimes it isn't clear what an agent is working on: it shows a generic "Working…", an old task, or a file name that means nothing to a viewer. Fix that so every active agent always has a short, human, current task line.

- Every active agent shows a live task line in plain words ("Adding coin spin", "Tuning the drift camera", "Testing the jump"), visible in its `$ top` row, its cursor chip on the preview, Full talk's Plan/Build segments and the Arcade/Broadcast styles. Never a bare "Working…" or "Joining" for more than a few seconds.
- Source of truth, in order: the agent's latest preview_focus note → its latest preview_ship note → a summary derived from its current tool call (map file edits to the feature, e.g. `coins.js` → "Editing coins"; shell commands → "Running tests"; reading → "Reading the code") → what it was delegated ("Delegate task" text from the handoff). Find where the task text comes from today (shared/state.js `task`, adapters/studio-events.mjs) and extend it.
- Make preview_focus's `note` required and short (≤ 40 chars, a verb phrase), and have the guide tell agents to focus and name the step before every small edit, so the line is always fresh.
- If an agent has had no new activity for ~20 s, show what it's waiting on ("Waiting for the lead", "Waiting for approval", "Thinking…" with elapsed seconds) instead of a stale task.
- Stream safe: task lines never contain paths; strip them.

## 7. Smarter crews on follow-ups, and a Swarm hard button

On a follow-up prompt the old subagents show as done, and the lead often does the follow-up alone, so the screen goes quiet and stops being fun to watch. Today Larp Code only tells Codex to swarm when the user writes "swarm"/"crew"/"team"/"squad" (PREVIEW_GUIDE in adapters/studio.mjs), and says nothing about follow-ups. Codex's lead can already reuse a subagent (`followupTask`, `resumeAgent`, `sendMessage`) or spawn new ones; Larp Code shows a reused agent with the same name and color.

Don't force the same crew every time. Reusing the old crew is wrong when the follow-up changes the project's shape (for example "turn this 2D game into 3D": the old 2D "sprites" and "canvas" agents don't fit any more).

- **Guide changes: the lead picks the crew per follow-up.**
  - If the follow-up continues the same areas (more features, fixes, polish), send each part to the existing subagent that owns that area (reuse with follow-up/resume, so the same names and colors come back), and work in parallel when it touches two or more areas.
  - If the follow-up changes the structure (2D → 3D, a new engine, a rewrite, a different genre), close the old subagents and spawn a fresh crew whose areas fit the new structure. Say so in one line ("New crew for the 3D rebuild").
  - Mixed: reuse the agents whose areas still exist and spawn new ones for the new areas.
  - Never let the lead quietly do a multi-area follow-up alone once the chat has used subagents.
- **On screen:** when a done agent is picked up again, animate it waking back up in its `$ top` row and on the preview (its color brightens, its cursor flies back in) with a "back on it" handoff line. When the lead retires the old crew and starts a new one, show the old agents leaving (fade out of `$ top`, kept in history) and the new ones arriving, so a rebuild reads as a deliberate change.
- **Swarm hard button:** after the user sends a prompt that didn't already ask to swarm (no "swarm"/"crew"/"team"/"squad" in it), show a **Swarm hard** button next to the running turn (near the progress line or the steer/queue controls). Clicking it **steers** the running turn with the existing steer path (`turn/steer`); it does not edit, resend or replace the user's original message. The steer text tells the lead to go wide: split the current request across 3–4 subagents by area, in parallel, each following the focus/ship loop, keeping the lead on integration. In the transcript it shows as a small "Swarm hard" steer chip under the original prompt, not as a new full message. Hide the button once clicked, while an approval is pending (steering is disabled then), when the prompt already asked to swarm, and when the turn has finished. Add it to the composer's queued/steer UI styles and to Full talk (as a small chip in the Plan/Build segments).
- Verify in the test copy: a continuing follow-up brings back the same agents with the same names and colors; a "make it 3D" follow-up retires the old crew and starts a fitting new one; Swarm hard on a non-swarm prompt makes the lead spawn subagents mid-turn without changing the original message.

## 8. Make testing obvious

When an agent is testing the game (driving it with a bot, playing its demo, taking screenshots or clips, checking errors), viewers and the streamer can't tell whether the game is in a playable state or the agent is in control. Make testing a clear, separate state. It's the same agent, not a new subagent: the agent that built a part usually tests it, so show that agent switching into testing mode.

- **Detect it:** treat an agent as testing while it runs preview_screenshot, preview_errors, demo or clip recording for preview_ship, preview_reload, or drives input into the game (bot or scripted play), and while it runs test commands in the shell. Better still, add an explicit `preview_test` tool (start/stop with a short note like "Testing the double jump") and have the guide tell agents to use it around every test pass; keep the derived detection as a fallback.
- **Show it:**
  - The agent's `$ top` row and name chip switch to a "testing" state: its label becomes "<name> · testing", with a distinct icon (for example a play/check symbol) and the task line ("Testing the double jump").
  - The preview gets a clear banner or frame in the testing agent's color: "Geo is testing · not playable yet". If the user clicks or presses keys in the game during a test, show "Agent is testing; your input may be ignored" rather than silently fighting the bot.
  - When testing ends and the game is idle, flip to an equally clear "Your turn · playable" state (the existing `[manual]`/`[demo]` mode and **Watch demo** in public/studio/sidecar.js are the place to build on). Make the three states unmistakable: **Agent testing**, **Demo playing**, **Playable**.
  - Full talk's Build segment and the Arcade/Broadcast styles show the same states; Stream safe keeps them.
- **Timeline:** each ship in `$ larp log` shows whether it was tested ("tested ✓" with the testing agent's color, or "untested").

## 9. Test it

- Automated, with fixtures in scripts/ or tests/: a DOM page with a rotated SVG and a transparent PNG sprite; a 2D canvas game with a moving sprite; a Three.js scene with a moving mesh and a skinned or animated mesh; and a page where the target is offscreen. For each, check the chosen style (box, outline or fallback), take screenshots, and assert that pixels in the agent's color appear around the object's real shape and not in empty box corners. Check cleanup after unfocus (no leftover meshes, styles or attributes), alignment under fit scaling, reduced motion and Stream safe.
- Automated for parts 6–8: task lines never fall back to bare "Working…" for more than a few seconds and never show paths in Stream safe; a continuing follow-up in the lab mock reuses the same agent ids, names and colors, and a retired crew fades out while a new one arrives; Swarm hard appears only for non-swarm prompts during a running turn, steers without changing the original message, and hides after use, during approvals and when the turn ends; testing start/stop flips the agent label, the banner and the Agent testing → Playable states, and user input during a test shows the notice.
- Real use, in a separate test copy of the app (own port and data directory, the existing Codex login, game folders under ~/larp-playtest/): build a 2D pixel platformer and a 3D neon racing game with real prompts, then send at least three follow-ups each ("make the coins spin", "give the car a spoiler", "add a pause menu", and on the platformer "turn this into a 3D game"), and press Swarm hard on at least one prompt that didn't ask to swarm. Watch and record whether, at every moment, a viewer could tell which agent was on which object and what it was doing, whether each follow-up got the right crew (the same agents for continuing work, a fresh crew when the game was turned 3D) working in parallel, whether Swarm hard spun up subagents mid-turn, and whether it was always clear if the game was being tested or was playable. Record videos.

## Report

For each part: what changed, the commit hash, test output, screenshot and video paths, which 3D outline technique you used and why, and the exact guide text you added for follow-up swarms and testing. Then a short **what works / what doesn't** list from the real-use test, with the open problems, most severe first.
