# NOON DEC 14 PROMPT FOR CODEX

Paste everything below the line into Codex on the `visual-preview` branch.

---

You're working in the Larp Code repo on the visual-preview branch. Read AGENTS.md, CLAUDE.md and HANDOFF.md first.
Stack: Node >= 22, no runtime dependencies, plain ES modules. Tests are node:test in tests/ plus Playwright checks in scripts/*-check.mjs.

THE VISION
Today an agent takes a prompt, writes a lot of code, then shows the result. We want the build to unfold on screen like a video:
prompt → small part → ship + preview → next part → ship + preview → …
Many subagents work in parallel and each ships its own tiny parts. Sidecar shows the project coming together live. The preview plays itself (a bot plays the game, or a page scrolls and clicks through itself), so each new feature shows up without the user touching anything. The agents themselves are visible on screen: they leave their cards in the agent grid, fly onto the preview, and place their edits into the running project. This applies to any visual project: games, websites, dashboards, UI.

THE 15-SECOND RULE
The user should never watch more than about 15 seconds without something visibly happening in Sidecar. Something happening means any of:
- a ship
- an agent avatar moving or placing an edit
- a focus overlay
- an edit landing live in the preview
- a change pulse
- an activity line
This is the main design goal. Token efficiency is NOT a goal here: extra tool calls, screenshots and small edits are fine if they keep the build visible.

WHAT EXISTS (read before changing)
- adapters/preview.mjs: static preview server on 127.0.0.1 (previewStart/Screenshot/Errors/Reload)
- adapters/preview-mcp.mjs: MCP server "larp_preview" with preview_start, preview_screenshot (with note), preview_errors, preview_reload
- adapters/studio-events.mjs: Codex items → events ('file' {path,added,removed}, 'shot' {file,note}, 'reload', plus tool activity events)
- adapters/studio.mjs: PREVIEW_GUIDE, the developer instructions given to every thread
- adapters/studio-rpc.mjs codexIsolation: keeps Codex away from Orca and registers larp_preview. Keep it.
- public/studio/sidecar.js and player.js: the preview iframe (sandbox allow-scripts allow-same-origin allow-pointer-lock, always a different port from the app)
- public/studio/timeline.js: version chips and live edit feed over the preview
- public/studio/crew.js: agent cards (bot icon, color, latest screenshot, code snippets)
- In the UI, stats.agents has {id,name,role,color}
- desktop/mac/: native WebKit app (build.sh, LarpCode.swift, start.sh)

PART A: Ship in tiny parts (the core change)
1. A new MCP tool preview_ship {note, focus?} is the "ship" moment. It:
   - waits for the page to settle
   - takes the screenshot
   - records a 3–5s clip of the auto-demo (frames from headless Chrome, stored next to the screenshots, pruned like them)
   - runs the error check
   - posts one 'ship' event {id, note, file, clip, errors}
   preview_screenshot stays for checks that aren't versions.
2. Rewrite PREVIEW_GUIDE and the tool descriptions around this loop:
   - Call preview_start before writing features.
   - Before working on an area, call preview_focus on it.
   - Split the work into tiny visible parts, about 1–2 minutes each. For example: "ship appears", "ship orbits", "boost works", "asteroids drift in", "stars collectible", "crash ends run".
   - Write in small edits that each change something visible, rather than one big file write, so the preview moves while you work.
   - After every part: preview_ship with a short note. If the ship reports errors, fix them first.
   - Never batch several features into one ship.
   - Never go more than about 15 seconds without a visible action.
   - The first ship must happen within the first couple of minutes, even if it's just a shape on screen.
   - Subagents follow the same loop on their own parts, so parts from different agents interleave on the timeline.
3. No git commits per part. Ships are preview versions only.

PART B: The preview plays itself, like a video
4. Auto-demo:
   - Agents add a demo mode to what they build: a ?demo=1 query, or a window.larpDemo() hook.
     - Games: a simple bot plays (moves, shoots, boosts) and shows off the newest features.
     - Pages and UI: scroll through sections, hover and click the main controls, open the newest feature.
   - Each agent extends the demo when its part lands so the new feature appears in it. Put this in the guide.
   - If there's no demo hook, live.js runs a generic fallback:
     - canvas: random but smooth key and mouse input
     - DOM: slow scroll and hover over interactive elements
5. Sidecar runs the demo automatically while agents work:
   - It stops the instant the user clicks into the preview, and the game becomes playable with focus inside the iframe.
   - A "Watch demo" button resumes it.
   - Show a small "Demo" or "You're playing" tag on the badge.
6. Live updates without restarting the video:
   - The preview server watches the folder (fs.watch, debounced about 150ms) and pushes events over SSE at /__larp/events.
   - It injects /__larp/live.js into HTML responses only. CSS hot-swaps; other changes do a soft reload that comes back into demo mode.
   - Remove the 800ms full iframe reload in sidecar.js when live.js is connected. Keep it as the fallback for other URLs.
7. Make each ship feel like a cut in a video:
   - When a ship lands, play a quick before/after wipe from the previous version's screenshot to the live preview.
   - Show a short caption "v7 · Asteroids drift in · Hazards" in the agent's color.
8. Change pulse:
   - When a 'file' event arrives for a file the page loaded (live.js reports loaded script and style URLs), flash a short glow on the preview edge in that agent's color, with the file name.
   - When a ship lands, compare its screenshot with the previous one in the browser: downscale both to about 64x36 on a canvas and diff them. Briefly outline the changed regions on the live preview in the agent's color.
9. Clips on the timeline:
   - Each version chip has its clip. Hovering plays it inline; clicking opens it large.
   - A "Play build" button plays all the clips in order as a montage of the project coming together, with captions.
10. Never-dead screen:
   - If nothing visible has happened for about 10 seconds, Sidecar shows an activity line from the existing tool events, in the agent's color (for example "Scout is reading physics.js…" or "Nova is running tests…").
   - Add a subtle "working" shimmer on the preview edge for any agent that's mid-task.

PART C: See which agent is doing what
11. A new MCP tool preview_focus {selector? | rect?, note}: an agent points at what it's about to change.
   - Selectors work for DOM. rect {x,y,w,h} in page CSS pixels works for canvas games.
   - studio-events posts 'focus' {id, selector|rect, note}.
   - live.js resolves selectors to rects and posts them to the parent. Only accept postMessage from the current preview origin.
   - Sidecar draws an outline and a name tag ("Scout · reworking the HUD") in the agent's color, ABOVE the iframe in the parent page, never inside the game.
   - Overlays use pointer-events none except the tag.
   - Several agents can show at once. Each overlay fades after about 12s or on that agent's next ship.
   - Rects scale with the iframe size and track resizes.
12. Hovering an agent card highlights its overlays, chips and edit-feed lines. Hovering a chip highlights its agent.
13. live.js forwards uncaught errors and failed loads. Show a red "N errors" pill on the badge that lists them on click.

PART C2: Agents physically come onto the preview (the centerpiece)
The user wants to SEE agents leave the grid and work on the preview, like characters, not just outlines appearing.
14. Leaving the grid:
   - When an agent starts working on the preview (preview_focus, or its first file edit in a turn), its bot icon lifts out of its card in the crew grid. The card shows an empty "away" slot.
   - The avatar flies in a smooth curved path to the spot it's working on.
   - Use the same bot icon, larger, in the agent's color, with its name tag.
   - Draw everything in one parent-page overlay layer above both the iframe and the grid. Never inside the game. pointer-events none.
15. Working on screen:
   - While the agent works, its avatar hovers at its focus spot with a working animation: a gentle bob, a typing motion, small code sparks.
   - A short live code bubble sits beside it with the latest diff lines for the file it's editing. Use the snippets data the crew cards already use.
16. Placing edits:
   - Each time an edit from that agent lands, the avatar does a quick "place" motion toward its spot.
   - The change pulse and hot-reload fire there at the same moment, so it looks like the agent put the change into the game.
17. Moving and returning:
   - When the agent focuses somewhere else, the avatar glides there.
   - Edits with no focus spot send it to the area that file last touched, or to the preview edge.
   - When the agent ships, the avatar does a small celebrate motion next to the new version chip.
   - When it finishes or goes idle for about 20 seconds, it flies back into its card.
18. Swarms:
   - Every agent does this on its own, so a swarm looks like a crew working on the project together.
   - Avatars avoid stacking on the same spot by nudging apart.
   - Cap the on-screen avatars at about 8 and let the rest show as a "+N" in the grid.
   - Reduced motion: avatars appear in place with no flight, no bob and no sparks.

PART D: Never show the wrong thing (bugs from real runs)
19. No stale previews:
   - After preview_start, Sidecar shows "Starting preview…" until this turn's first ship or file change in the previewed folder.
   - Never show leftover content as the agent's work. In a real run, a new game in a folder holding an old game showed the old game.
20. Folder targeting:
   - preview_start serves the exact folder passed, subfolders included.
   - A later preview_start on another folder posts a 'preview' event, and Sidecar follows it.
   - The badge shows the folder, for example "Agent preview · orbit/".
21. New things get new folders:
   - Guide: for a NEW game or app in a folder that already holds a project, create a subfolder named after it and preview that. Never overwrite, move or rename existing files.
   - Project picker on a new thread: "New project…" goes at the top.
   - If the prompt says "new" or "from scratch" and the selected project already has an index.html, show a one-line suggestion above the composer: "Playground already has a game. Start this in a new project?" with Create and Keep buttons. Never block sending.
22. Always use 127.0.0.1 in preview URLs, never "localhost". Another dev server held 5173 on ::1 and localhost resolved to it.
23. Stop preview servers the app started when their chat is deleted or the app quits.

PART E: Swarm hygiene
24. Scratch files:
   - Subagents littered the project root with .spec-*, .receipt-*, .retry-* and .smoke.cjs.
   - Guide: scratch goes in .larp/ inside the project; add .larp/ to .gitignore; delete it at turn end.
25. File ownership:
   - The lead owns shared files (index.html, main entry) and sets the module layout before swarming.
   - Subagents touch only their own files.
   - The lead runs preview_errors and does a final integration ship.

PART F: Native Mac app
26. In desktop/mac, check each of these and fix it or clearly mark it unsupported:
   - mic dictation
   - file attach
   - pop-out preview window
   - full screen
   - window sharing (hide it if WebKit lacks getDisplayMedia)
   Add the Mac build steps to SETUP.md.

HOW TO WORK: swarm this yourself
- Before splitting, the lead (you) writes docs/preview-video-contract.md with:
  - every event shape: ship, focus, preview, errors, activity
  - the live.js ↔ Sidecar postMessage protocol
  - the SSE format
  - the MCP tool schemas
  - the avatar overlay API (spawn, move, place, celebrate, return)
- Then run parallel subagents with clear file ownership:
  1. Preview server and live.js: adapters/preview.mjs and the served live.js; SSE, injection, demo fallback, clip capture
  2. MCP and events: preview-mcp.mjs, studio-events.mjs, PREVIEW_GUIDE in studio.mjs, tests
  3. Sidecar video UI: timeline.js, sidecar.js/css, player.js; wipe, captions, change pulse, clips, montage, demo controls, activity line, error pill
  4. Presence and avatars: a new overlay module for outlines, name tags and flying agent avatars; crew.js away slots and hover links
  5. Project flow and Mac app: picker, new-project nudge, preview server cleanup, desktop/mac fixes
- Ship your own work in small parts too, with small commits on visual-preview, each one tested.
- Merge as each part lands. Don't wait for everything.

RULES
- No new runtime dependencies.
- Respect prefers-reduced-motion: no wipes, pulses, shimmer or avatar flight; static captions instead.
- Keep Windows paths working: isAbsolute/relative, not string checks.
- Add new public/studio files to the asset allowlist regex in studio.mjs and to packaging/build.ps1.
- Never send real prompts, start streams or enter credentials. Test with fixtures.

VERIFY
- Unit tests:
  - the server injects live.js only into HTML
  - SSE sends css events for CSS changes and reload events for other changes
  - path traversal is still blocked
  - preview_ship produces a 'ship' event with screenshot, clip and errors
  - preview_focus becomes a 'focus' event
  - notes are cleaned up
  - preview_start on a new folder posts a 'preview' event
- Record a real multi-agent session into tests/fixtures/ (strip prompts and personal paths), or build a realistic synthetic one. Extend scripts/sidecar-check.mjs to replay it in real time against a fixture game with a demo hook, and assert:
  - "Starting preview…" holds until the first ship
  - ships interleave from 3+ agents
  - wipes, captions and change pulses appear
  - chips play clips, and "Play build" plays the montage
  - the demo runs, and a user click stops it and gives the game focus
  - overlays for two agents sit at the right spots
  - avatars leave their cards, travel to their focus spots, place edits, and return when idle (check positions over time and the cards' away state)
  - a CSS edit hot-swaps with zero iframe reloads
  - the error pill counts a thrown error
  - a second preview_start on a subfolder switches the badge
  - Sidecar never goes more than 15 seconds of replay time without a visible change (log every visible event with a timestamp and check the gaps)
- npm test and every scripts/*-check.mjs must pass, except video-check if ffmpeg is missing.
- Save screenshots and a short screen recording of the replay to docs/refinement/video-preview/ and look at them before calling it done.
- Update HANDOFF.md: what's built, what's rough, and what to try first.
