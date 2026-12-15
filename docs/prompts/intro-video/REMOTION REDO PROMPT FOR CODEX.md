# INTRO VIDEO: REMOTION REDO

Run with `--model gpt-6.3-astra --effort xhigh` in one Codex chat on `visual-preview`. Run `git pull` first. Paste everything below the line.

Before you start, add a licensed music track. This matters more than anything else in this prompt:
- Put the song at `marketing/intro/audio/track.mp3`.
- Put its details in `marketing/intro/audio/track.json`, for example `{ "bpm": 124, "offset": 0.0, "drop": 9.68, "source": "Epidemic Sound, <track name>" }`. `offset` is the time of the first downbeat in seconds, and `drop` is where the energy kicks in.

Optional sound effects go in `marketing/intro/audio/sfx/`.

---

The overnight run already made an intro video with Playwright, ffmpeg and a synthesized score. See `docs/overnight-log.md`, section "Phase 2 video production". It's functional, but it looks like a screen recording with titles and the music sounds cheap. Your job is to remake it as a **proper launch video in Remotion**, at the level of a Linear, Raycast or Arc launch crossed with a game trailer.

Read these first:
- `docs/prompts/intro-video/BRIEF.md`: ground rules, tools, music, timeline and the `clips.json` contract
- `docs/prompts/intro-video/2 REMOTION VIDEO PROMPT FOR CODEX.md`: the full Remotion spec. Do everything in it, with the changes below.
- the existing `marketing/intro/clips.json`, `marketing/intro/clips/`, `scripts/intro/capture/` and the overnight QA sheets in `marketing/intro/qa/`

## Changes from those prompts

- **Work alone, directly on `visual-preview`.** Ignore the brief's branch and ownership table. Nobody will answer questions; make the sensible call and note it in `marketing/intro/NOTES.md`.
- **Reuse the footage.** Start from the 8 existing clips and `clips.json`. Reshoot only what's weak, using the existing capture scripts against the saved replays of the two pilot games. Don't run new real builds unless a beat can't be shown any other way. Two reshoots are worth doing:
  - **The prompt being typed and sent, plus the model picker and effort slider.** The overnight cut left these out because Stream safe hides the composer. In the isolated test copy nothing is private, so you may turn Stream safe off for these two shots only. Use a made-up project name, and check every frame for home-directory paths, usernames, emails and tokens.
  - **Any beat where the QA sheets show labels cropped, tiny UI or dead air.**
- **Music.**
  - Use `marketing/intro/audio/track.*` and `track.json` if they exist.
  - If they don't, build everything to a 124 BPM click track and say so in big letters in the report.
  - Don't reuse or extend the synthesized score.
  - Sound effects: use files in `sfx/` if there are any. Otherwise you may reuse the overnight effects, mixed subtly.
- **Pipeline.** Remotion replaces the old ffmpeg assembly:
  - Point `npm run intro` at the Remotion render.
  - Rename the old pipeline to `npm run intro:legacy`. Keep it working, but don't extend it.
  - Write to the same output names in `marketing/intro/out/`, so the README keeps working.
  - Only overwrite the old outputs once the Remotion versions pass QA.
- **Size.** Don't commit renders of stand-ins or rejected takes. Keep each final MP4 under 25 MB and the GIF under 8 MB.

## The quality bar

Before you call it done, watch every output's contact sheet and answer these honestly in NOTES.md. Fix anything that's a "no".
1. Would someone think a designer made this, not a script?
2. Does every cut, zoom and caption land on the beat of the real track?
3. Is the app always framed: floating window, shadow, background? Is it never raw full-frame capture?
4. Does each beat have one clear focal point, with the eye led to it by a zoom or a highlight?
5. Is every caption readable at phone size in the vertical cut?
6. Is any shot more than 2 seconds of nothing moving?

Do at least **three** taste passes. Each time, list the 5 weakest moments, fix them, re-render, and check them again.

## Deliver

- Commit in small steps. Push to `origin/visual-preview` after the final clean re-render, once `npm test` passes. Never force-push, and never push to `main`.
- **Report:**
  - what you reused and what you reshot
  - the final timeline with timestamps
  - the answers to the quality bar
  - output sizes
  - whether the real track was used
  - how to tweak it: `cd marketing/intro/remotion && npx remotion studio`, edit `src/timeline.ts` and the props, then `npm run intro`
  - how to swap the music and the `{{URL}}`
