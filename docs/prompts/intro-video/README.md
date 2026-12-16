# Intro video prompts

**Current: `REMOTION REDO PROMPT FOR CODEX.md`.** The overnight run already made a version with ffmpeg and synthesized music. This prompt remakes it properly in Remotion, reusing that footage. Add a licensed track first (see the top of that prompt). Run it in one chat with `--model gpt-6.3-astra --effort xhigh`.

**Easiest:** paste `INTRO VIDEO ONE CHAT PROMPT FOR CODEX.md` into a single Codex chat (`--model gpt-6.3-astra --effort xhigh`). Run `git pull` first. It does capture and the Remotion edit in order and pushes each stage. Add your music track first if you have one (step 1 below).

The rest of this page is the two-chat version.

Run each prompt in its own Codex chat. Both share `BRIEF.md`, which sets the timeline (in bars), the `clips.json` contract, the tools (Remotion with its agent skills, GSAP and Playwright) and who owns which files.

1. **Before you start (optional):** pick a licensed music track, from Epidemic Sound, Artlist or the YouTube Audio Library, or ElevenLabs Music on a paid plan.
   - Put it at `marketing/intro/audio/track.mp3`, with a `track.json` holding its BPM, first downbeat (`offset`), `drop` time and license.
   - Optional sound effects go in `marketing/intro/audio/sfx/`.
   - Without a track, chat 2 works to a click track.
2. **Start both chats at once:**
   - **1 CAPTURE** (`--effort low`): films the app footage, using the replay or a separate test copy (never your app on :4174).
   - **2 REMOTION VIDEO** (`--effort high`): builds the whole edit in Remotion on stand-ins.
3. When chat 1 reports done, merge `intro/capture` into `intro/video`. Then tell chat 2: "capture is merged, do round 2." Also say whether the track is in.
4. Tweak it yourself: run `cd marketing/intro/remotion && npx remotion studio`, scrub the timeline, edit `src/timeline.ts` and the props, then run `npm run intro`.
5. Merge `intro/video` into `visual-preview`.

Each chat works in its own git worktree and branch, and neither pushes.
