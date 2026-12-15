# Intro video brief (shared by all three chats)

Every intro video chat reads this file first. It holds the parts that all three chats must agree on, so they can work at the same time without talking to each other.

## Ground rules

- Read AGENTS.md, CLAUDE.md, HANDOFF.md and README.md first. The product is finished; this task is marketing.
- Don't start streams or enter credentials, and don't run the installer or setup steps.
- Never record the user's app on :4174, and never record anything from their real projects, accounts or desktop. Capture only from:
  - a separate test copy of the app, on its own port with its own data directory, or
  - the offline replay (`npm run replay` → Sidecar.html).
- Show only features that exist on `visual-preview`. If a beat can't be shown for real, mark it cut. Don't fake it.
- Write "Codex" only as plain text. Don't use OpenAI or Codex logos.
- Keep Stream safe on during capture. No real file paths, usernames, emails or tokens may appear in any frame.
- **Look:** dark, hairline-bordered panes, Geist (`public/studio/geist.woff2`) and the agent colors from `$ top`.
- **Feel:** a game trailer crossed with a dev-tool launch. Something visibly happens every 1–2 seconds.

## Branches and ownership

Each chat works on its own branch from `visual-preview`, in its own git worktree, and commits only the files it owns. Don't push. The user merges.

| Chat | Branch | Owns |
|---|---|---|
| 1 Capture | `intro/capture` | `scripts/intro/capture/`, `marketing/intro/clips/`, `marketing/intro/clips.json` |
| 2 Motion and sound | `intro/motion` | `scripts/intro/scenes/`, `scripts/intro/audio/`, `marketing/intro/scenes/`, `marketing/intro/audio/`, `marketing/intro/voiceover.md` |
| 3 Assembly and QA | `intro/assembly` | `scripts/intro/build.mjs`, `scripts/intro/lib/`, `marketing/intro/out/`, `marketing/intro/qa/`, `package.json` (`intro` script only), README |

`media/` is gitignored, so everything shared lives under `marketing/intro/`. Raw takes go in `marketing/intro/raw/`. Chat 1 adds that path to .gitignore; it's the only .gitignore change allowed.

## The timeline (fixed)

- The music is 124 BPM in 4/4, so 1 bar = 1.935 s. The main cut is 31 bars, about 60.0 s.
- Beat ids, lengths and the owner of each beat's picture:

| id | bars | start (s) | content | picture from |
|---|---|---|---|---|
| `cold-open` | 2 | 0.00 | A game mid-build, with several agent cursors boxing and outlining objects at once. Hard cut to the wordmark on the downbeat of bar 3. | clip + `wordmark` scene |
| `pitch` | 3 | 3.87 | Caption "Build games live." then "Let chat watch the agents work." The prompt is typed into the composer and sent. | clip + caption |
| `crew` | 7 | 9.68 | Subagents spawn. `$ top` rows fill in, each cursor flies to its part of the game with its task line, and the game changes under them. Quick punch-in zooms. | clip |
| `stats` | 3 | 23.22 | The Main stats strip rolls up: Subagents, Tokens used, Cost. | clip + caption |
| `control` | 4 | 29.03 | Steer or queue a follow-up mid-turn, Swarm hard (if it exists), and a quick look at the model picker and effort slider. | clip + caption |
| `full-talk` | 4 | 36.77 | Dictation in Full talk, one focus at a time: prompt → plan → game. | clip + caption |
| `styles` | 3 | 44.52 | Quick flips: Terminal → Arcade → Broadcast, then Stream safe on. | clip |
| `play` | 3 | 50.32 | The badge goes from "Agent testing" to "Playable", and someone plays the game. | clip |
| `end` | 2 | 56.13 | "Larp Code" / "Your stream, your crew of coding agents." / `{{URL}}`. Make one version with the URL line and one without. | `end` scene |

- The 15 s teaser uses `cold-open`, `crew` (trimmed to 2 bars), `play` (2 bars) and `end`, re-timed to about 15.5 s (8 bars). Chat 2 makes an 8-bar music edit for it.
- Captions are at most 7 words each, readable with the sound off, and sit in the lower third (in vertical, above the bottom 20%).

## Hand-off files (the contract)

**`marketing/intro/clips.json`** (chat 1)
```json
{ "fps": 60, "size": [1920,1080], "beats": {
  "crew": { "file": "clips/crew.mp4", "duration": 14.2, "in": 0.8, "source": "real|replay",
            "focus": [{ "t": 2.1, "rect": [x,y,w,h], "note": "Geo cursor lands on enemy" }],
            "vertical": { "rect": [x,y,w,h] } } } }
```
- `in` is the suggested start point.
- `focus` lists moments worth a punch-in zoom.
- `vertical.rect` is the region to keep for the 9:16 cut. It can be a list of rects with times if the action moves.
- Clips are H.264, near-lossless (CRF ≤ 16), silent, 1920×1080, under 40 MB each, and at least 1 s longer than the beat on both ends.

**`marketing/intro/scenes/`** (chat 2)
- One folder of PNG frames, or one ProRes 4444 / transparent WebM per scene: `wordmark`, `caption-<beat>-<n>`, `end`, `end-nourl`.
- Plus `scenes.json`, which gives each scene's file, duration, alpha (yes/no) and placement (main and vertical).

**`marketing/intro/audio/`** (chat 2)
- `music-60.wav` and `music-15.wav`: 48 kHz, unmixed, exactly 31 and 8 bars.
- `sfx/*.wav`.
- `cues.json`: each SFX with its time in seconds and its gain in dB.

Until a hand-off file exists, chat 3 uses stand-ins in the same format: a colored slate with the beat id for clips, and a click track for music. Chat 3 then swaps in the real files once those branches merge.
