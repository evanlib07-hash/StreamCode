# INTRO VIDEO 2: REMOTION VIDEO

Run with `--model gpt-6.3-astra --effort high`. Start a new chat and paste everything below the line. This chat runs at the same time as chat 1 (capture). It starts on stand-ins and swaps in the real footage once `intro/capture` is merged.

---

You're chat 2 of 2 making the Larp Code intro video. Read `docs/prompts/intro-video/BRIEF.md` first and follow it exactly, including the ground rules, tools, music, ownership, timeline and hand-off format. Work in your own worktree:
`git worktree add ../larp-code-intro-video -b intro/video visual-preview`

Your job is the whole edit in Remotion: motion design, cuts, zooms, captions, sound and rendering. Then QA. The bar to clear is "looks like a real launch video", not "a screen recording with titles".

## Round 1: build it on stand-ins

1. **Set up the project.**
   - Create the Remotion project in `marketing/intro/remotion/` (TypeScript), pin the versions, and add the packages from the brief.
   - Run `npx remotion skills add` and read the skills before you write any code.
   - Generate stand-in clips and a click track (`npm run standins` in that project, output gitignored).
2. **Theme.** Put the type scale, Geist, the app's colors and hairlines, the agent colors and the easing and spring presets in `src/theme.ts`. Every scene uses them, so the video feels like one system.
3. **Timeline.** `src/timeline.ts` maps the brief's bars to frames, using `track.json` (BPM, offset, drop). Changing the song or nudging a beat means editing only this file.
4. **Compositions:**
   - `Main` at 1920×1080 and 60 fps
   - `Vertical` at 1080×1920, a real reframe from `vertical` rects with smooth spring pans. Stack the game above the agent panes when both matter. Never letterbox.
   - `Teaser15`
   - `Poster` (a still)

   Give each composition a `showUrl` and `url` prop.
5. **Motion design.** Aim for the polish of good launch videos:
   - **Wordmark:** "Larp Code" slams in on the downbeat with a short glitch or scanline flash and agent-colored accents. Use GSAP SplitText or springs.
   - **Captions:** animate per word or with a mask wipe, keep them short and land them on beats.
   - **Punch-in zooms:** at each `focus` moment, use a spring in and out, scale at most 1.6×, add `@remotion/motion-blur` on the move, and a subtle parallax drop shadow on the app frame.
   - **App frame:** float the app footage in a rounded window with a soft shadow on a dark, slightly animated background (a subtle gradient or grain), so it isn't edge-to-edge raw capture.
   - **Transitions:** use `@remotion/transitions` (quick slides, wipes and whip-pans) on downbeats. Avoid hard cuts except on purpose, as in the cold open.
   - **Stats:** roll the numbers with a tick per digit change.
   - **End card:** wordmark, tagline and the URL prop.
6. **Sound.** Lay the music on the beat grid, then the SFX at cuts, zoom hits, number ticks, the "Playable" blip and the riser into the end card. Duck under hits if needed. Aim for about −14 LUFS integrated and a true peak of −1 dBTP. Measure with ffmpeg `loudnorm` in a post step if Remotion can't.
7. **Render.** Add `npm run intro` in the root package.json. It runs a script in `marketing/intro/remotion/` that renders everything to `marketing/intro/out/`:
   - `larp-code-intro.mp4`: 1080p60, H.264 High, AAC 192k, faststart, under 25 MB. Raise CRF before you drop the frame rate.
   - `larp-code-intro-vertical.mp4`
   - `larp-code-intro-15s.mp4`
   - `poster.png`
   - `larp-code-intro.gif`, or a silent looping MP4 under 8 MB if the GIF looks bad
   - URL and no-URL versions of the main and vertical cuts
8. Render on stand-ins end to end and commit the project. Don't commit stand-in renders.

## Round 2: real footage and music (when the user says capture is merged, and/or the track is in)

1. Copy or link the clips from `marketing/intro/clips/` into the Remotion `public/clips/` (gitignored), read `clips.json`, and skip any beat marked `cut` by giving its bars to its neighbors.
2. Retime to the real track from `track.json`, and land the drop on `crew`.
3. **QA:**
   - Render contact sheets every 0.5 s for each output into `marketing/intro/qa/` and look at every one.
   - Check for flicker, blank frames, captions that are off the beat or unreadable, boxes and outlines misaligned after zooms, anything important cropped in vertical, private info, debug UI, audio clipping and drift from the beat (check bars 3, 12 and 30).
   - Then do one taste pass: list the 5 weakest moments and fix them.
4. Re-render from a clean `out/` to prove it's reproducible.
5. Write `marketing/intro/voiceover.md`: an optional 60 s VO script timed to the beats, about 140 words.
6. Update the README's "Try Main" section with the GIF and a link to the main MP4, replacing the Star Run link if this covers it.

Commit with explicit paths, only the files you own, and don't push.

**Report:**
- the final timeline with timestamps
- output sizes and durations
- the QA sheet paths
- the 5 taste fixes
- any problems in `clips.json`. Don't edit chat 1's files.
- the Remotion license note
- how the user can tweak it: `cd marketing/intro/remotion && npx remotion studio`, edit `timeline.ts` and the props, then `npm run intro`
- what's left for the user: pick or confirm the track, fill in `{{URL}}`, record an optional VO, approve the poster
