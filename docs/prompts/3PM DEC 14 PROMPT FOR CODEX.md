# 3PM DEC 14 PROMPT FOR CODEX

Paste everything below the line into Codex on the `visual-preview` branch.

---

You're working in the Larp Code repo on the visual-preview branch. Read AGENTS.md, CLAUDE.md and HANDOFF.md first.
Stack: Node >= 22, plain ES modules. Tests are node:test in tests/ plus Playwright checks in scripts/*-check.mjs (`npm test`, `npm run test:ui`). The local server is studio.mjs; it only serves files on the `assets` allow-list near the top, and Windows packaging lists files in packaging/build.ps1. Add any new file to both.
Don't start streams or enter credentials, and don't run the installer or setup steps. Don't send real prompts to Codex except in part 9's separate test copy of the app. Commit each part separately and don't push.

## How to work: you are the orchestrator

You are the lead and orchestrator for this whole job. Don't write most of the code yourself. Plan, split the work, dispatch subagents, review what they bring back, merge it, and dispatch the next round. Expect several rounds of subagent swarms, not one. Keep going round after round until every part is done and verified, without stopping to ask unless something is truly blocked.

**Your loop each round:**
1. Look at what's done, what's in progress and what's unblocked (keep a running checklist in a scratch file, outside the repo).
2. Dispatch a swarm of 3–4 subagents for the unblocked work. Give each its part's text from this prompt, the exact files it owns, the tests it must pass and what to report back (commit hash, files changed, test output, screenshots, open questions).
3. While they work, don't edit their files. Handle shared files yourself (studio.mjs asset list, packaging/build.ps1, style.css, app.js, index.html, the docs), or hand them to one subagent at a time.
4. When they report, review each diff: does it do what the part asks, do the tests pass, did it touch files it didn't own? Send fixes back to the same subagent instead of patching it yourself, unless it's trivial.
5. Run `npm test` and `npm run test:ui` on the combined branch after each round, so breakage is caught before the next round builds on it.
6. Update the checklist and start the next round.

**Suggested rounds** (adjust as you learn):
- **Round 1, foundations, in parallel:** part 1 (dictation engine and download), part 3 (effort slider), part 4 (remove Stack and Agents only), and part 7's bridge and focus targeting for 3D.
- **Round 2, built on round 1:** part 2 (video audio, needs part 1), part 5a (stream-safe, needs part 4), part 5c (visualization styles), and the rest of part 7 (screenshots, demo camera, pointer lock, agent guide).
- **Round 3:** part 6 (Full talk, needs parts 1, 2, 4 and 5a; split it into Talk, and Plan/Build/transitions, across two subagents), part 5b (chat ideas), and part 8 (open items).
- **Round 4, playtest swarm:** part 9, with one tester subagent per real-user session.
- **Round 5+, fix rounds:** dispatch subagents to fix what round 4 found, then re-run the affected tests. Repeat until the what-works table is as green as it can get, or the remaining issues are clearly too big for this job.

**Rules for subagents:** each commits only its own files with explicit paths (never `git add -A`), with one commit per part or fix. They never push, never start streams and never enter credentials. Only part 9 testers send real prompts, and only to the test copy of the app. When parts conflict, the order 1 → 8 wins.

## 1. Local dictation with a one-click model download

Today dictation (public/studio/composer.js, adapters/dictation.mjs) only works locally on Windows through System.Speech. On macOS it falls back to the browser's SpeechRecognition, which sends audio to a cloud service and asks the user to confirm. Replace that with the same local engine Orca uses, on every platform:

- Engine: the `transcribe-cpp` npm package (v0.4.1, MIT, github.com/handy-computer/transcribe.cpp). It's a ggml speech-to-text library with prebuilt native packages such as `@transcribe-cpp/darwin-arm64-metal` and `@transcribe-cpp/darwin-x64-cpu`, loaded through `koffi`. Check which Windows x64 prebuilt exists.
- Models (the same files Orca downloads):
  - `parakeet-unified-en-0.6b-Q8_0.gguf` (about 731 MB, English speech recognition)
  - `silero-vad-v6.2-F32.gguf` (about 1.2 MB, voice activity detection)
- Find the official download URLs (the transcribe.cpp README, docs or its Hugging Face org). Pin each file's URL, size and SHA-256 in one place, and verify the hash after download. Never run or load a file that fails verification.
- Store models under the app's data folder (look for where chats.json and other app data live; on macOS that's under ~/.local/share/Larp Code). Use a `speech-models/<model-name>/` layout like Orca's.
- "Insta download" UX: the first time someone clicks the mic, show a small sheet: "Local dictation needs a one-time 730 MB download. Audio never leaves this computer." with **Download** and **Cancel**. Show a real progress bar (MB done / total, speed). Downloading must survive closing the sheet, resume or restart cleanly after a network drop, and write to a temp file that is renamed only after the hash checks out. Once ready, the mic just works with no further prompts. Add a "Speech model: ready · 731 MB · Remove" line in settings or the account menu.
- Transcribe in the server process (adapters/dictation.mjs), keeping today's WAV validation (16 kHz mono PCM16, 60 s cap) and the single-job lock. Keep the Windows System.Speech path only as a fallback while the model isn't downloaded, or drop it if the new engine covers Windows. Say which in your report.
- Remove the browser cloud-speech fallback, or keep it only behind an explicit choice in that first-run sheet ("Use browser speech instead (sends audio to your browser's provider)").
- Adding `transcribe-cpp` breaks the repo's "no runtime dependencies" rule. Load it lazily (dynamic import only when dictation runs), so a missing or unsupported native package shows a clear message instead of crashing the server. Update packaging/build.ps1 and the docs for the new dependency.
- Tests: hash verification refuses a bad file; an interrupted download leaves no half file in place; transcribe rejects bad WAVs exactly as before. Don't download the real 730 MB model in tests: use a fixture or mock the engine.

## 2. Video prompts always carry audio

The video prompt (public/studio/video.js) records with the microphone only when the selected model supports audio, and screen recording always uses `audio:false`. Change it so the video always carries its audio:

- Record the microphone with camera and screen recordings by default (and system or tab audio for screen recordings where `getDisplayMedia` offers it), mixed into one track.
- If the chosen model accepts audio, attach it as now. If it doesn't, run the recording's audio through the local dictation engine from part 1 and attach the transcript to the frames as text, so Codex still gets what the user said. If the speech model isn't downloaded yet, offer the same one-click download.
- Clip titles should still say "+ audio". The review player should play back with sound.
- Update scripts/video-check.mjs to cover both paths.

## 3. Make the effort slider exciting

The effort slider in the model picker footer (public/studio/model-picker.js and its CSS in style.css) is plain grey. Make it feel like the real Codex reasoning slider, where turning effort up looks and feels powerful:

- Color ramp along the filled track by level, for example low = cool blue, medium = teal or green, high = amber, xhigh/max = hot orange to magenta. Blend between stops so the fill reads as one gradient.
- The knob takes the current level's color, with a soft glow that grows at higher levels. At the top level add a subtle animated shimmer or pulse in the fill (respect `prefers-reduced-motion`).
- The level label on the left ("Low" / "Med" / "High" / …) takes the same color. Animate the change with a quick tick, not a flash.
- The composer trigger's effort text ("GPT-6.2-Sol **High**") picks up the color too, but stays readable and quiet at low levels.
- Keep keyboard, drag and click-to-dot behaviour exactly as is. Keep it tasteful: no neon outlines on the popover itself; only the slider brings the color.
- Screenshot every level at desktop and narrow widths.

## 4. Remove Stack and Agents only

Stack (the grid of agent terminals) and Agents only are outdated. Main is the only workspace view now.

- Remove the **Stack** and **Agents only** buttons from the layout switcher in public/studio/stream-ui.js. With only Main left, drop the switcher, but keep the **Chat** (chat only) toggle if it still makes sense.
- Delete the code, CSS and assets that only Stack or Agents only use: public/studio/stack.js and stack.css, the `viz-stack` / `st-*` rendering, the `lc-expanded` / `lc-focus` paths, the `larp-layout-v3` stored preference and `?view=stack` handling, and anything in public/stream used only by Stack. Check what board.js and Main still import from public/stream before deleting.
- Remove the Stack.html export in the repo root (an old 2.2.0 build that still has the OBS button) and Stack from the replay/stream-lab generator.
- Update studio.mjs's asset allow-list, packaging/build.ps1, desktop/LarpCode.cs, tests, scripts/*-check.mjs and the docs (README, SETUP, AGENTS.md, CLAUDE.md, HANDOFF.md) so nothing references Stack or Agents only.
- Do this before part 5 (stream-safe mode replaces what Agents only was used for).

## 5. Streamer features

**a. Stream-safe mode.** Streamers capture the Larp Code window, so add one **Stream safe** toggle (in the header, with a keyboard shortcut) that hides everything private while keeping Main watchable:
- the chat transcript and composer (optional: keep the last assistant message visible)
- sidebar project and thread names
- absolute file paths and the home directory in the `$ larp log` and `$ top` panes, the focus labels and tooltips
- account, plan and permission menus
- error toasts with paths
- code excerpts that look like secrets (reuse the masking in adapters/snippets.mjs)

Show a small "Stream safe" badge so the streamer knows it's on, and remember the setting. Check it with a 1920×1080 screenshot and a test that greps the rendered DOM for the home directory and project paths.

**b. Viewer suggestions from Twitch / YouTube chat.** Let chat suggest changes and let the streamer approve them:
- Connect to a channel's chat read-only (Twitch IRC over WebSocket anonymously; YouTube live chat only if it works without storing the user's Google credentials. Otherwise do Twitch only and say so).
- Viewers type `!idea <text>`. Show ideas in a small queue panel in Main with the viewer's name and votes (`!vote <n>`), rate-limited per viewer, with profanity and link filtering and a max length.
- Nothing is ever sent to Codex automatically. The streamer clicks **Send** on an idea, which puts it into the composer as a draft they can edit, then they send it themselves.
- Treat viewer text as untrusted: never let it change settings, permissions or files. Wrap it in the prompt as a quoted viewer suggestion.
- Stream-safe mode must not hide the idea queue, but should hide the streamer's own account info in it.

**c. Two more agent visualization styles.** Main's agent panes (`$ larp log`, `$ top`, the focus boxes and cursors over the preview, the play-mode status line) have one look today: the terminal style in presence.css, timeline.css and crew.css, driven by the `--tm-*` tokens. Keep it as the default and add two more, chosen from a small **Style** menu in Main's header and remembered per user:
- **Arcade:** loud and colorful for hype streams. Each agent gets a chunky pixel-bot badge in its color (reuse the crew-bot sprite), colored panel headers, bigger type, chunky progress meters for tokens, and a pop or bounce when an agent ships. Focus boxes become thick rounded outlines with the agent's name on a colored tab.
- **Broadcast:** clean and big, like a sports or esports lower third. Sans type (Geist), large numbers, roomy cards per agent with a colored left edge, a ticker-style log line instead of the full log table, and soft fades. Readable at 720p on a phone.
Build them as token sets plus small structural CSS on top of the same DOM where you can, not three separate renderers. All three must work with stream-safe mode, `prefers-reduced-motion`, narrow widths and the offline replay. Add a screenshot of each style in the replay to the report.

## 6. Full talk mode

A second workspace mode next to Main, called **Full talk**. Main splits the screen into chat and game. Full talk shows one thing at a time, full screen and centered, so viewers always know where to look. The user's sketch: a big rounded frame filling the window with a single pill in the middle holding what the user is saying.

Segments, each taking the whole stage, with smooth transitions between them:
1. **Talk:** a large centered pill with the live transcript as the user speaks (local dictation from part 1), or the typed prompt. The mic level shows as a subtle glow on the pill. Nothing else is on screen apart from a small model/effort chip and the mode switch. If the user records a video prompt (part 2), the video takes the stage with the transcript pill over it.
2. **Plan:** Codex's reply and the subagents it starts, shown one at a time or as a short line of agent badges, not a chat log.
3. **Build:** the game preview fills the stage (using the existing fit-to-pane logic, so there is no inner scrolling). Agent focus boxes, cursors and ships play over it in the current agent visualization style (part 5c). A compact stats chip (subagents, tokens, cost) sits in one corner.
4. **Back to Talk:** when the turn ends, or when the user presses the talk shortcut or starts speaking, the stage goes back to the pill for the next instruction.

Details:
- Switch modes from the header (Main / Full talk) and remember the choice. Full talk must work in stream-safe mode (part 5a) and with reduced motion (cut instead of animate).
- Keyboard: one key to start or stop talking (push-to-talk while held, toggle on tap), Esc to cancel, and arrows to peek at the previous segment without losing the live one.
- Approvals and errors still need to reach the user: show them as a centered card over the current segment, never hidden.
- The chat history isn't lost: a small "transcript" button opens it as an overlay.
- Add Full talk to the offline replay so it can be demoed without a live task, and add a Playwright check that walks Talk → Plan → Build → Talk.

## 7. Make the agent system work for 3D games

Many streamers will build 3D games (Three.js, Babylon.js or raw WebGL), so the whole agent loop has to work when the game is one big WebGL canvas:

- **Focus targeting.** Agents point at what they're editing with preview_focus, using DOM selectors, and adapters/preview-shapes.mjs rejects whole-page targets such as `canvas`. In a 3D game everything is inside that canvas, so focus boxes have nothing to attach to. Add a small in-page bridge (injected by adapters/live.js) that lets a game report named on-screen regions: for example `window.larp?.mark('player', {x,y,w,h})` in canvas pixels, or a helper that projects a Three.js object's bounding box to screen space every frame. Let preview_focus target those names (for example `3d:player`) so boxes and cursors track moving 3D objects. Keep rejecting the bare whole canvas.
- **Screenshots and clips.** WebGL canvases often capture as black. Make preview screenshots and demo clips work for WebGL, either by asking the game to render with `preserveDrawingBuffer` or by capturing right after a frame through the bridge. Add a test with a small Three.js fixture.
- **Auto-play and demos.** The preview plays itself so each new part shows without the user touching it. For 3D, have the guide ask agents to add a demo camera (a slow orbit or flythrough, or a bot driving the player) that the demo mode switches on, and make the clip recorder use it.
- **Input in the preview.** Handle pointer lock, mouse-look and WASD inside the preview iframe (including when it's scaled by the fit logic), and give the user an obvious way out (Esc).
- **Performance.** Keep the preview smooth while agents work: pause or throttle rendering when the preview is hidden, and cap the device pixel ratio when scaled down.
- **The agent guide.** Update PREVIEW_GUIDE in adapters/studio.mjs with a short 3D section: load Three.js from a pinned CDN URL through an import map (no build step), ship one visible 3D part at a time (ground and camera, then player, then lighting, then props, then effects), mark key objects through the bridge, keep a demo camera, and never ship a black screen.
- Check the full loop with a 3D fixture in scripts/: preview starts, an agent ships, the focus box tracks a moving object, the screenshot isn't black, and the fit and Full talk Build segment show it correctly.

## 8. Other open items (one commit each)

- **Subagent edits go to the lead.** Subagents' file edits are credited to the lead in Main's `$ top` table and in chats.json (no per-worker `file` events). Find where studio-events/studio-rpc map file changes to agents and attribute each edit to the worker that made it.
- **Cost rates.** shared/stream-stats.js estimates cost with a GPT-5.x rate table, and GPT-6.x models fall back to $2.50 / $15 per million tokens. Add rows for the GPT-6.x models the app offers (look up current published prices; if none are published, keep the fallback and say so). Keep the "≈" on screen.
- **Flaky tests.** `npm test` fails about one preview test in two runs, a different one each time (for example "serves subfolders independently and requires the server key to release them"). Find the race (likely port reuse or timing in tests/preview-*.test.mjs) and fix it so 10 runs in a row pass.

## 9. Play with it like a real user

When parts 1–8 are merged, stop testing with fixtures and use the app for real, the way a streamer would: open it, talk to it, and build games with real Codex tasks. Find out what actually works and what doesn't. Swarm this: each tester subagent plays one user session end to end and writes up what happened.

**Setup (do this first, as orchestrator):**
- Run a separate test copy of the app, not the user's. Their app runs from ~/code/larp-code on :4174 with their chat history in ~/.local/share/Larp Code. Don't touch or restart it, and don't put test chats in their history. The launcher reuses an already running workspace, so start the server directly on a free port with a separate data directory. If there's no option for a separate data directory, add a small dev-only one (env var or flag) and commit it.
- Use the Codex login that's already on this machine. Never enter or change credentials. If it isn't signed in, stop and say so.
- Make game projects in a throwaway folder (for example ~/larp-playtest/<session>/), never inside the repo or the user's projects.
- Drive the app through Playwright like a person: click, type, hold the talk key, drag the slider, switch modes. Use a fake microphone and camera (Chromium's `--use-fake-device-for-media-stream` with a WAV or Y4M file of someone saying the prompt), so dictation and video run on real audio. Record a video of each session.

**Sessions** (one tester each, in parallel; 2–3 builds per tester, so the token spend stays sensible):
1. **2D platformer by voice:** download the speech model from the first-run sheet, dictate "make a pixel platformer with a double jump and coins", watch it build in Main, then ask for changes by voice. Try the effort slider at low and high.
2. **3D driving game:** type "make a 3D racing game on a neon track with drifting". Check that the focus boxes follow the car, screenshots and clips aren't black, the demo camera plays, mouse-look and WASD work in the preview, and the game fits its pane.
3. **Full talk session:** do a whole build in Full talk: Talk → Plan → Build → Talk, three rounds of changes, including one video prompt (record the screen while describing a bug).
4. **Stream session:** turn on Stream safe, switch between the Terminal, Arcade and Broadcast styles while agents work, and capture 1920×1080 screenshots throughout. Search every screenshot and the DOM for the home directory, project paths, account info and secret-looking strings. Connect chat ideas to a local mock Twitch IRC server (a real channel needs an account, so mock only this), send ideas and votes, approve one, and check that nothing reaches Codex without the click.
5. **Edge cases:** cancel a build mid-way, queue a follow-up, approve and deny a request, reload the page mid-task, kill and restart the test server, ask for something big ("make a 3D open-world game"), and use a narrow window.

**Each tester reports:** what they did, step by step; what worked; what broke or felt bad (confusing UI, long waits with nothing on screen, ugly states, errors), each with a screenshot or video timestamp; and the game folder, so the orchestrator can look at what got built.

**Also run the automated suites** on the combined branch: `npm test` 10 times in a row and `npm run test:ui` 3 times, recording every failure, flaky or not.

**Then, as orchestrator:** merge the findings into one list, dispatch fix rounds for the small and medium problems (one commit per fix, re-testing the affected session), and keep the big ones as open issues. Clean up: stop the test server and leave the throwaway game folders in place for the user to look at.

## Report

For each part: what changed, the commit hash, test output (`npm test`, `npm run test:ui`), screenshot paths, and anything you weren't sure about (especially the model URLs and hashes you pinned, and whether Windows got the new engine).

Then a **What works / what doesn't** table from part 9: one row per feature (from the playtest sessions and the automated suites), with status (works / partly / broken), evidence (test name, screenshot path or command output) and, for anything not working, the cause if known and a suggested fix. List the fixes you made during part 9 with their commit hashes, and the open bugs you didn't fix, most severe first.
