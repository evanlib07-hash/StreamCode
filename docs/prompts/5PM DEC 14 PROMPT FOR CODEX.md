# 5PM DEC 14 PROMPT FOR CODEX

Paste everything below the line into Codex on the `visual-preview` branch.

---

You're working in the Larp Code repo on the visual-preview branch. Read AGENTS.md, CLAUDE.md and HANDOFF.md first.
Stack: Node >= 22, plain ES modules. Tests are node:test in tests/ plus Playwright checks in scripts/*-check.mjs (`npm test`, `npm run test:ui`). Add any new served file to the `assets` allow-list in studio.mjs and to packaging/build.ps1.
Don't start streams or enter credentials, and don't run the installer or setup steps. Only send real prompts to Codex in a separate test copy of the app (its own port and data directory, never the user's app on :4174). Commit each part separately and don't push.

## How to work

You are the orchestrator. Split this into 2–3 subagent lanes (2D/DOM, 3D, Studio overlay and guide), review each diff, run `npm test` and `npm run test:ui` after each round, and keep going in rounds until it's done and verified. Subagents commit only their own files with explicit paths.

## The goal: agents always show what they're touching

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

## 6. Test it

- Automated, with fixtures in scripts/ or tests/: a DOM page with a rotated SVG and a transparent PNG sprite; a 2D canvas game with a moving sprite; a Three.js scene with a moving mesh and a skinned or animated mesh; and a page where the target is offscreen. For each, check the chosen style (box, outline or fallback), take screenshots, and assert that pixels in the agent's color appear around the object's real shape and not in empty box corners. Check cleanup after unfocus (no leftover meshes, styles or attributes), alignment under fit scaling, reduced motion and Stream safe.
- Real use, in a separate test copy of the app (own port and data directory, the existing Codex login, game folders under ~/larp-playtest/): build a 2D pixel platformer and a 3D neon racing game with real prompts, ask for changes to specific things ("make the coins spin", "give the car a spoiler"), and watch whether viewers could always tell which object each agent was on. Record videos.

## Report

For each part: what changed, the commit hash, test output, screenshot and video paths, and which 3D outline technique you used and why. Then a short **what works / what doesn't** list from the real-use test, with the open problems, most severe first.
