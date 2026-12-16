# Archived title, captions and end cards

The [current Stream Code intro](../../../marketing/intro/NOTES.md) uses Remotion. These instructions reproduce the earlier edit.

Run `node scripts/intro/scenes/render.mjs` from the repository root to rebuild every scene in [marketing/intro/scenes](../../../marketing/intro/scenes/). It uses the project’s Playwright browser helper and FFmpeg with libvpx. Set `CHROME_PATH` or `FFMPEG` to select a local executable if needed.

Edit [copy.json](copy.json) to change any line. For a URL change, replace `{{URL}}` in `url` and run `node scripts/intro/scenes/render.mjs --only=end`. This rebuilds both end cards in both aspect ratios. Run `npm run intro:legacy` to assemble the old cuts in `.tmp/intro/legacy/`.

Keep each caption to seven words or fewer. Use `\n` to break a line on phones. Landscape renders that break as a space. Match `accent` to the exact substring to highlight and select a zero-based `agent` from the six crew sprites. Caption `from` and `to` are quarter notes from the start of that shot at 124 BPM.

| Option | Result |
| --- | --- |
| `--proof` | Write one full-size PNG per scene to `.tmp/intro-motion/` for a quick copy check. |
| `--only=caption-control` | Render scenes whose IDs start with this prefix. Rebuild all scenes after changing the timeline. |
| `--format=vertical` | Limit work to portrait. Use `--format=main` for landscape. |
| `--check` | Decode the existing WebMs, verify dimensions, transparency, frame counts and timestamps, and refresh the six-frame sheets in `.tmp/intro-motion/`. |

The renderer samples each animation at 60 fps. The wordmark and captions have alpha. Use `-c:v libvpx-vp9` before each FFmpeg input to decode it. The opaque end cards include a spare frame so assembly can trim to precisely eight beats. The [score and effects](../audio/README.md) and [optional voiceover](../../../marketing/intro/voiceover.md) use the same bar map.
