# INTRO VIDEO 1: CAPTURE

Run with `--model gpt-6.3-astra --effort low`. Start a new chat and paste everything below the line. This chat runs at the same time as chat 2 (Remotion video).

---

You're chat 1 of 2 making the Larp Code intro video. Read `docs/prompts/intro-video/BRIEF.md` first and follow it exactly, including the ground rules, the timeline and the hand-off formats. Work in your own worktree:
`git worktree add ../larp-code-intro-capture -b intro/capture visual-preview`

Your job is to film the app footage for every beat and write `marketing/intro/clips.json`.

1. **Plan the sources.** For each beat, decide between the offline replay or Full talk replay (preferred where it really shows the beat) and a real build in a separate test copy of the app (its own port and data directory, never :4174). Use a real build for the crew building a game, steer and queue, Swarm hard, the stats strip and the playable switch, unless the replay covers them honestly.
2. **Real build.** Start the test copy. Pick one small, visually fun game prompt (a neon arcade shooter or a tiny 3D kart track) so that boxes and outlines read well on camera. Write the prompt, the follow-ups and the steer text into `scripts/intro/capture/script.json` so the runs can be repeated.
3. **Capture with Playwright** (`scripts/intro/capture/*.mjs`):
   - Use 1920×1080 at deviceScaleFactor 2, then scale down. Record smooth 60 fps (Remotion zooms up to 1.6×, so capture sharp) by recording frame sequences or Playwright video, whichever is cleaner, and note which you used.
   - Script all typing and clicks: type at a human pace, and hide the OS pointer or render a clean custom one.
   - Turn Stream safe on. Use a clean, made-up project name and nothing from the real machine.
4. **Takes.** Shoot at least 2 takes per beat into `marketing/intro/raw/` (add that path to .gitignore). Pick the best one, trim it with 1 s handles, and export it to `marketing/intro/clips/<beat>.mp4` in the format the brief gives.
5. **Annotate.** Fill in `clips.json` for each beat:
   - `in`
   - `focus` moments with rects, for punch-ins
   - `vertical` rects for the 9:16 reframe
   - `source`

   If a beat can't be shot for real, set `"cut": true` and give the reason.
6. **Check.** Extract a frame every 0.5 s from each clip into `.tmp/intro-capture/` and look at them. Look for private info, debug UI, broken or misaligned boxes, blank frames and jank. Reshoot anything bad.

Commit with explicit paths, only the files you own, and don't push.

**Report:**
- each beat, with its source, duration and any problems
- any cut beats, and why
- the prompt you used and how many tokens the real build spent
