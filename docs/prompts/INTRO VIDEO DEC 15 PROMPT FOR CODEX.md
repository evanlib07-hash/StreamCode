# INTRO VIDEO DEC 15 PROMPT FOR CODEX

Run with `--model gpt-6.3-astra --effort low`. Paste everything below the line into Codex on the `visual-preview` branch, after the dinner prompt's work has been merged.

---

You're working in the Larp Code repo on the visual-preview branch. Read AGENTS.md, CLAUDE.md, HANDOFF.md and README.md first.
The product is finished. This task is marketing: make the **intro video** that streamers see first, on the landing page, socials and the repo README.
Don't start streams or enter credentials, and don't run the installer or setup steps. Never record the user's app on :4174 or anything from their real projects, accounts or desktop. Capture only from a separate test copy of the app (its own port and data directory) or from the offline replay (`npm run replay` → Sidecar.html). Commit each part separately and don't push.

## How to work

You are the orchestrator. Split this into 4 subagent lanes: **script and storyboard**, **capture** (app footage), **motion and sound** (title cards, captions, music, SFX), and **assembly and QA**. Lock the storyboard first, then run capture and motion in parallel, then assemble. Review every cut yourself by extracting frames with ffmpeg and looking at them. Keep going in rounds until it looks like a real launch video, not a screen recording. Subagents commit only their own files with explicit paths.

## The video

- **Length:** 45–60 seconds for the main cut.
- **Feel:** fast, confident and a bit hype, like a game trailer crossed with a dev-tool launch. Something visibly happens every 1–2 seconds. Don't hold on a static UI.
- **Look:** use the app's own look: dark, hairline-bordered panes, Geist (public/studio/geist.woff2) for type and the agent colors from `$ top`. No stock footage and no fake UI. Every UI shot must be the real app.
- **Honesty:** show only features that exist on this branch. If a storyboard beat depends on something that isn't there or doesn't work, cut the beat rather than faking it. Write "Codex" only as plain text. Don't use OpenAI or Codex logos.
- **Privacy:** keep Stream safe on in captures. No file paths from the real machine, usernames, emails or tokens may appear in any frame.

### Storyboard (adjust timing, keep the order)

1. **Cold open (0–4s):** a game already mid-build. Several agent cursors in their colors box and outline different objects at once. Hard cut to the wordmark "Larp Code".
2. **The pitch (4–9s):** kinetic caption: "Build games live. Let chat watch the agents work." The prompt is typed into the composer and sent.
3. **The crew (9–22s):** subagents spawn. The `$ top` rows fill in, each agent's cursor flies to its part of the game with its task line ("Geo · adding enemy waves"), and the game changes under them. Use quick punch-in zooms on the cursors and boxes.
4. **Streamer numbers (22–28s):** the Main stats strip ticks up: Subagents, Tokens used, Cost. Make the numbers roll.
5. **Stay in control (28–36s):** steer or queue a follow-up while Codex is working, and hit **Swarm hard** if it exists. Show the model picker and effort slider briefly.
6. **Full talk (36–44s):** dictation into Full talk, one focus at a time (prompt → plan → game).
7. **Make it yours (44–50s):** flip quickly through Terminal → Arcade → Broadcast styles, then toggle Stream safe.
8. **Play it (50–56s):** the testing badge switches from "Agent testing" to "Playable", and someone actually plays the finished game.
9. **End card (56–60s):** "Larp Code" with the line "Your stream, your crew of coding agents." plus a placeholder `{{URL}}` that the user fills in later. Render the end card with and without the URL.

### Capture

- Prefer deterministic footage. Use the offline replay and Full talk replay where they cover a beat, driven by Playwright at 1920×1080 with deviceScaleFactor 2. Record as frame sequences or Playwright video, whichever is smoother, and say which.
- For beats the replay can't cover (a real crew building a game, steer or queue, Swarm hard, playtesting), run a real build in the separate test copy. Pick a small, visually fun game prompt, such as a neon arcade shooter or a tiny 3D kart track. Script all clicks and typing with Playwright so takes are repeatable. Hide the mouse pointer, or render a clean custom one.
- Capture every beat at least twice, keep the best take, and keep the raw clips out of git (`media/intro/raw/`, gitignored).

### Motion and sound

- Build title cards, captions and the end card as small HTML/CSS scenes (`scripts/intro/scenes/`) rendered frame by frame with Playwright, so they use the real fonts and colors and can be re-rendered when the copy changes.
- Captions are short (≤ 7 words), animated in, and readable with the sound off.
- Music must be original. Synthesize a short driving track yourself (WebAudio OfflineAudioContext or ffmpeg filters, around 120–128 BPM) and cut to its beat. Add light SFX from synthesized sounds: whooshes on cuts, ticks on number rolls, a hit on the wordmark. No downloaded or copyrighted audio. Mix to about −14 LUFS with no clipping.
- Also write `media/intro/voiceover.md`: a 60-second VO script that matches the cut, in case the user wants to record their own voice later. The video must work without a VO.

### Assembly and outputs

Make one reproducible pipeline: `npm run intro` (scripts/intro/build.mjs) goes from storyboard JSON, captured clips and scenes to finished files with ffmpeg. Outputs go in `media/intro/`:
- `larp-code-intro.mp4`: 1920×1080, 60 fps if the captures are smooth (otherwise 30), H.264 plus AAC, under 25 MB
- `larp-code-intro-vertical.mp4`: 1080×1920 for TikTok, Shorts and Reels. Reframe properly (stack the game above the agent panes, or crop to the action) instead of letterboxing.
- `larp-code-intro-15s.mp4`: a 15-second teaser built from beats 1, 3, 8 and 9
- `poster.png`: a strong single frame for thumbnails
- `larp-code-intro.gif` or a short silent loop under 8 MB for the README

Don't add any of these to the `assets` allow-list or the installer. They're marketing files, not app assets.

## QA

- Extract a contact sheet of frames every 0.5 seconds from each output and check it. Look for flicker, blank frames, misaligned boxes or outlines, unreadable captions, private info, stray debug UI, cursor jank and audio pops.
- Watch the vertical cut on its own. Nothing important may be cut off.
- Re-run `npm run intro` from a clean state to confirm it's reproducible.
- Update the README's "Try Main" section to show the GIF and link the main MP4 (replace the old Star Run link if the new video covers it).

## Report

When you're done, report:
- the final storyboard with timestamps
- which beats used the replay and which used real builds
- anything you cut and why
- file sizes and durations
- the contact-sheet paths
- what the user should still do by hand: fill in `{{URL}}`, record an optional VO, pick the poster frame
