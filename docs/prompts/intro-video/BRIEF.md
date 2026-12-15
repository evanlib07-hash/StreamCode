# Intro video brief (shared by both chats)

Both intro video chats read this file first. It holds what they must agree on, so they can work in parallel without talking to each other.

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
- **Feel:** a proper launch video: a game trailer crossed with a Linear, Raycast or Arc launch. Something visibly happens every 1–2 seconds.

## Tools

- **Remotion** (React video) builds and renders the video, with Remotion's agent skills installed:
  - Run `npx remotion skills add` inside the Remotion project.
  - Read the skills before writing any Remotion code, and follow them.
- **Remotion packages:** `@remotion/transitions` (cuts and wipes), `@remotion/motion-blur` (on zooms and fast moves), `@remotion/captions` and `@remotion/media-utils` (audio data for beat sync), plus `spring()` and `interpolate()` for all motion.
- **GSAP** (free, including SplitText) is allowed for text and logo animation, driven by Remotion's frame so renders stay deterministic.
- **Playwright** (`playwright-core`, already in the repo) captures the app footage.
- **Where the project lives:** in `marketing/intro/remotion/`, with its own package.json. Never add Remotion, React or GSAP to the app's root package.json, the `assets` allow-list or the installer.
- **Licensing:** Remotion's free license covers individuals and companies of up to 3 people. Note this in the report.

## Music

- The user picks a licensed track, from Epidemic Sound, Artlist or the YouTube Audio Library, or an ElevenLabs Music track on a paid plan.
- The track goes in `marketing/intro/audio/track.mp3` or `track.wav`, with `marketing/intro/audio/track.json`: `{ "bpm": 124, "offset": 0.0, "drop": 9.68, "source": "where it's from and the license" }`.
  - `offset` is the time of the first downbeat.
  - `drop` is where the energy kicks in.
- **Until the track exists,** use a generated 124 BPM click track with a marked drop at bar 6 as a stand-in, and never commit it.
- **Don't synthesize music.**
- **Sound effects** (whoosh, tick, hit, riser, blip):
  - Use files the user drops in `marketing/intro/audio/sfx/`.
  - If there are none, use very subtle synthesized ones, mixed low enough that bad SFX can't cheapen the video.
- Everything cuts to the track's beat grid. Timings are in bars, converted with the track's BPM and offset, so a different song only means editing `track.json`.

## Branches and ownership

Each chat works on its own branch from `visual-preview`, in its own git worktree, and commits only the files it owns. Don't push. The user merges.

| Chat | Branch | Effort | Owns |
|---|---|---|---|
| 1 Capture | `intro/capture` | low | `scripts/intro/capture/`, `marketing/intro/clips/`, `marketing/intro/clips.json`, `.gitignore` (the `marketing/intro/raw/` line only) |
| 2 Remotion video | `intro/video` | high | `marketing/intro/remotion/` (except `public/clips/` contents), `marketing/intro/audio/` (not the user's track or SFX), `marketing/intro/out/`, `marketing/intro/qa/`, `marketing/intro/voiceover.md`, `package.json` (an `intro` script only), README |

## The timeline (in bars of 4/4)

The main cut is 31 bars, which is about 60 s at 124 BPM. All timing lives in one file, `marketing/intro/remotion/src/timeline.ts`, so the user can retime it in Remotion Studio.

| id | bars | content | picture |
|---|---|---|---|
| `cold-open` | 2 | A game mid-build, with several agent cursors boxing and outlining objects at once. Hard cut to the wordmark on the downbeat of bar 3. | clip + wordmark |
| `pitch` | 3 | Caption "Build games live." then "Let chat watch the agents work." The prompt is typed into the composer and sent. | clip + captions |
| `crew` | 7 | Subagents spawn. `$ top` rows fill in, each cursor flies to its part of the game with its task line, and the game changes under them. Punch-in zooms. Land the music drop here. | clip |
| `stats` | 3 | The Main stats strip rolls up: Subagents, Tokens used, Cost. | clip + caption |
| `control` | 4 | Steer or queue mid-turn, Swarm hard, and a quick look at the model picker and effort slider. | clip + caption |
| `full-talk` | 4 | Dictation in Full talk, one focus at a time: prompt → plan → game. | clip + caption |
| `styles` | 3 | Quick flips: Terminal → Arcade → Broadcast, then Stream safe on. | clip |
| `play` | 3 | The badge goes from "Agent testing" to "Playable", and someone plays the game. | clip |
| `end` | 2 | "Larp Code" / "Your stream, your crew of coding agents." / `{{URL}}` from a prop. Make versions with and without the URL. | end card |

- The 15 s teaser uses `cold-open`, `crew` (2 bars), `play` (2 bars) and `end`: 8 bars, ending on a musical phrase.
- Captions are at most 7 words each, readable with the sound off, and sit in the lower third (in vertical, above the bottom 20%).

## Hand-off: `marketing/intro/clips.json` (from chat 1)

```json
{ "fps": 60, "size": [1920,1080], "beats": {
  "crew": { "file": "clips/crew.mp4", "duration": 14.2, "in": 0.8, "source": "real|replay",
            "focus": [{ "t": 2.1, "rect": [x,y,w,h], "note": "Geo cursor lands on enemy" }],
            "vertical": { "rect": [x,y,w,h] } } } }
```

- `in` is the suggested start point.
- `focus` lists moments worth a punch-in zoom.
- `vertical.rect` is the region to keep for the 9:16 cut. It can be a list of rects with times if the action moves.
- If a beat can't be shot for real, mark it `"cut": true` with a reason.
- Clips are H.264, near-lossless (CRF ≤ 16), silent, 1920×1080 at 60 fps, under 40 MB each, and at least 1 s longer than the beat on both ends.

Until `clips.json` exists, chat 2 uses stand-ins in the same format: a slate per beat with the beat id and a timer, and fake focus rects.
