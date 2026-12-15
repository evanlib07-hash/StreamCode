# Intro score and sound effects

Run `node scripts/intro/audio/render.mjs` from the project root with the repository’s Playwright dependency, Chrome or Edge and FFmpeg available. Set `CHROME_PATH` or `FFMPEG` if needed. Add `--check` to analyze the existing WAVs without rendering new ones.

The synth uses Web Audio in a blank headless page. Oscillators and seeded noise produce the drums, sub bass, pads, lead, room impulse and effects. The score and five effects stay separate until assembly. Every stereo file uses 48 kHz 16-bit PCM and peaks at −5 dBFS. Browser mixing may round individual samples differently by one least significant bit between runs.

The check verifies the file format, sample counts, zero endpoints, peak levels and cue list. It writes a stereo waveform above a 0–16 kHz spectrogram for each stem to `.tmp/intro-motion/<name>.png`.

## Score

The tempo is 124 BPM in 4/4. Each bar lasts 60/31 seconds. In [synth.mjs](synth.mjs), edit `main` and `teaser` to change the arrangements. Each entry gives a chord, groove and optional lead phrase. The hook descends C♯–A–F♯.

| Main bars | Chords, one per bar | Arrangement |
|---|---|---|
| 1–2 | F♯m9 · Dmaj9 | Broken kicks and a plucked call and response |
| 3–5 | F♯m9 · Dmaj9 · E6/9 | Leave room for the wordmark hit, then add bass pulses and a clap roll |
| 6–9 | F♯m9 · Dmaj9 · Amaj9 · E6/9 | Four kicks per bar, offbeat bass, full hook and answer |
| 10–12 | F♯m9 · Dmaj9 · E6/9 | Repeat the hook, climb an octave and turn into a fill |
| 13–15 | Bm9 · Dmaj9 · E6/9 | Thin out the lead for the stats, sweep down and leave the last beat open |
| 16–19 | F♯m9 · Amaj9 · Dmaj9 · E6/9 | Half-time entrance, full beat, answer and clap fill |
| 20–23 | Bm9 · Dmaj9 · Amaj9 · E6/9 | Two half-time bars, then two full bars |
| 24–26 | Bm9 · Dmaj9 · E6/9 | High response, then a snare build |
| 27–29 | F♯m9 · Dmaj9 · E6/9 | Double the lead an octave up, stop the drums before the hit |
| 30–31 | F♯m9 held | Downbeat impact, three-note signature and natural decay |

The 31 bars occupy 2,880,000 stereo frames. The 8-bar teaser uses 743,226 frames, rounded once to the nearest sample. It plays the same opening in bars 1–2, the hook and fill in 3–4, the high response and stop in 5–6, then the same resolution and tail in 7–8.

## Cues

Change `cues()` in [render.mjs](render.mjs) and rerender to update [cues.json](../../../marketing/intro/audio/cues.json). Times in that file are absolute seconds. Gains apply at assembly.

| Sound | Main start times in seconds | Teaser start times in seconds | Gain |
|---|---|---|---|
| Wordmark hit | 3.871 | 3.871 | −3 dB |
| Cut sweep | 9.347, 49.993 | 7.412 | −8 dB |
| Quieter cut sweep | 22.896, 28.702, 36.444, 44.186 | — | −12 dB |
| Stat ticks | Every quarter note from 23.710 through 28.548 | — | −12 dB, final tick −9 dB |
| Playable blip | 52.323 | 8.052 | −10 dB |
| One-bar riser | 54.194 | 9.677 | −7 dB |

Each cut sweep starts 330 ms early so its crest lands on the cut. The Playable blip follows the badge change 2.00 seconds into the main play shot and 0.31 seconds into the trimmed teaser shot.
