# INTRO VIDEO 3: ASSEMBLY AND QA

Run with `--model gpt-6.3-astra --effort low`. Start a new chat and paste everything below the line. This chat starts at the same time as chats 1 and 2, using stand-ins, and finishes once their branches are merged.

---

You're chat 3 of 3 making the Larp Code intro video. Read `docs/prompts/intro-video/BRIEF.md` first and follow it exactly, including the ground rules, the timeline and the hand-off formats. Work in your own worktree:
`git worktree add ../larp-code-intro-assembly -b intro/assembly visual-preview`

Your job is the pipeline that turns the clips, scenes and audio into the finished videos, and the final QA.

## Round 1: build the pipeline on stand-ins (now)

1. Write `scripts/intro/lib/standins.mjs`. It makes stand-in files in the exact formats from the brief: a colored 1920×1080 slate per beat with the beat id and a timer, transparent caption and wordmark stand-ins, and a 124 BPM click track for 31 and 8 bars. These go in `.tmp/intro-standins/`, never in `marketing/`.
2. Write `scripts/intro/build.mjs` and add `"intro": "node scripts/intro/build.mjs"` to package.json. It:
   - reads `clips.json`, `scenes.json` and `cues.json`, using a stand-in for any that are missing
   - lays out the beats on the fixed timeline (cutting on bar lines and skipping beats marked `cut` by rebalancing bars, keeping the music in sync)
   - applies punch-in zooms from `focus` rects (quick ease-in and ease-out, never more than 1.6×)
   - places caption and wordmark scenes
   - mixes music with ducked SFX to about −14 LUFS integrated, true peak ≤ −1 dBTP
   - encodes with ffmpeg
3. **Outputs** go in `marketing/intro/out/`:
   - `larp-code-intro.mp4`: 1920×1080, 60 fps (30 if the clips aren't smooth at 60), H.264 High plus AAC 192k, faststart, under 25 MB
   - `larp-code-intro-vertical.mp4`: 1080×1920, reframed from the `vertical` rects with smooth pans. Stack the game above the agent panes when both matter. Never letterbox.
   - `larp-code-intro-15s.mp4`: the 8-bar teaser
   - `poster.png`: the best frame, chosen by you
   - `larp-code-intro.gif` (or a silent looping MP4 if the GIF quality is poor): under 8 MB, for the README
   - URL and no-URL versions of the main and vertical cuts
4. Run it end to end on stand-ins and commit the pipeline. Don't commit the stand-in outputs.

## Round 2: real assets (after the user merges `intro/capture` and `intro/motion` into your branch, or tells you they're ready)

1. Run `npm run intro` on the real files, and fix any mismatch with the contract on your side. If a hand-off file breaks the brief's format, report exactly what's wrong, and don't edit the other chats' files.
2. **QA.** Write a contact sheet with a frame every 0.5 s for each output into `marketing/intro/qa/`, and look at every sheet. Fix or report:
   - flicker or blank frames
   - captions off the beat, or unreadable
   - boxes or outlines misaligned after zooms
   - anything important cropped in the vertical cut
   - private info or debug UI
   - audio pops, clipping or drift from the beat (check sync at bars 3, 12 and 30)
3. Re-run from a clean state (delete `marketing/intro/out/`) to confirm the build is reproducible.
4. Update the README's "Try Main" section to show the GIF and link the main MP4, replacing the Star Run link if the new video covers it. Don't add any intro file to the `assets` allow-list or the installer.

Commit with explicit paths, only the files you own, and don't push.

**Report:**
- the final timeline with timestamps
- each output's size and duration
- the QA sheet paths
- issues found in the other chats' files
- what the user still has to do by hand: fill in `{{URL}}`, record an optional VO, approve the poster frame
