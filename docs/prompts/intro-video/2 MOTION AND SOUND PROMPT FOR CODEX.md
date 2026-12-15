# INTRO VIDEO 2: MOTION AND SOUND

Run with `--model gpt-6.3-astra --effort low`. Start a new chat and paste everything below the line. This chat runs at the same time as chats 1 and 3.

---

You're chat 2 of 3 making the Larp Code intro video. Read `docs/prompts/intro-video/BRIEF.md` first and follow it exactly, including the ground rules, the timeline and the hand-off formats. Work in your own worktree:
`git worktree add ../larp-code-intro-motion -b intro/motion visual-preview`

Your job is the wordmark, captions, end cards, music, sound effects and voiceover script. You don't need any footage: everything is built to the fixed timeline in the brief.

## Scenes
Build each scene as a small HTML/CSS page in `scripts/intro/scenes/`, using Geist and the app's colors and hairline style, and render it frame by frame with Playwright (60 fps, 1920×1080 and 1080×1920, with alpha where the scene sits over footage) into `marketing/intro/scenes/`. Write `scenes.json` as the brief describes. Scenes must re-render with one command when the copy changes.

- **`wordmark`:** "Larp Code" slams in on the downbeat of bar 3, with a short glitch or scanline flash and agent-colored accents. It's punchy, and gone within a bar.
- **Captions:** use the copy from the brief's timeline. Animate each line in (a quick mask wipe or a per-word pop), and keep it readable with the sound off.
- **`end` and `end-nourl`:** the wordmark, the tagline "Your stream, your crew of coding agents.", and, in `end` only, a `{{URL}}` line that's easy to replace (it reads from a JSON value, so it isn't baked into a font).
- **Stat-roll overlay (optional):** if it would help the `stats` beat, a transparent number-roll accent synced to the ticks.

## Sound
Everything must be original. Synthesize it yourself in `scripts/intro/audio/` with WebAudio OfflineAudioContext under Node or Playwright, or with ffmpeg filters. Don't download or use any copyrighted audio.

- **`music-60.wav`:** 124 BPM, exactly 31 bars. A driving electronic track that builds:
  - sparse for `cold-open` and `pitch`
  - full energy from `crew`
  - a short break or filter sweep into `control`
  - a lift at `play`
  - a clean final hit on `end`
- **`music-15.wav`:** an 8-bar edit for the teaser.
- **SFX** in `sfx/`: whooshes for cuts, ticks for the stat roll, a hit for the wordmark, a soft blip when the badge goes to "Playable", and a riser before the end card. Write `cues.json` with the times taken from the timeline.
- Don't master here: deliver unmixed stems at 48 kHz with peaks under −3 dBFS. Chat 3 does the final mix.

## Voiceover script
Write `marketing/intro/voiceover.md`: a 60-second VO that the user could record later, timed to the beats (about 140 words, one line per beat with its start time). The video has to work without it.

## Check
- Render contact sheets of every scene into `.tmp/intro-motion/` and look at them.
- Listen-check the audio by rendering waveforms and spectrograms with ffmpeg (`showwavespic`, `showspectrumpic`), and check the bar lengths are exact to the sample.

Commit with explicit paths, only the files you own, and don't push.

**Report:**
- each scene and its duration
- the music structure, bar by bar
- the cue list
- how to change the copy or the URL and re-render
