# Sidecar live builds · December 14

The work is on `visual-preview`. The source checkout includes the changes. The Windows installer in `install/` still contains the previous release.

## Try this first

1. Watch the [17-second Star Run recording](docs/refinement/video-preview/star-run.mp4). Scout ships the skiff, Nova lights the moons and Atlas adds collectible stars. The [placement screenshot](docs/refinement/video-preview/placing.png) shows the focus targets, code bubble and empty slots in the crew grid.
2. To replay the check locally, use Node 22 or newer, install the existing development dependencies with `npm ci` and have Chrome or Edge available. Run `node scripts/sidecar-check.mjs` from the checkout. The check uses a synthetic Studio transport and a temporary game folder. It runs in real time, including a 20-second idle interval. Add `--record` to refresh the MP4, PNGs and [event log](docs/refinement/video-preview/events.json) with FFmpeg.
3. To explore the workspace, launch the source version with `Start Larp Code.cmd` on Windows or follow the [Mac build steps](SETUP.md#build-the-native-mac-app). The built-in **Replay** and standalone `Sidecar.html` still show Harbor City. A live visual task uses the new preview tools.

## What changed

- A thread starts an exact static folder on 127.0.0.1. Sidecar holds the iframe at **Starting preview…** until the first in-folder edit or ship. Workers serving the same folder during one turn share the timeline even across ports. Changing folders switches the badge and the preview. A manually chosen source takes precedence.
- Agents point to a selector or canvas rectangle with `preview_focus`. Their card icons fly to the preview, show recent diff lines, place edits, celebrate by the corresponding chip and return after finishing or 20 seconds idle. Eight can work on screen at once. Hover a card or chip to follow an agent. Reduced motion keeps the static cues.
- `preview_ship` captures a PNG, a roughly four-second WebM and browser errors in one headless Chromium session. `preview_screenshot` is a check between versions. Hover a chip to play a clip, click to enlarge it or use **Play build** for the montage. Change outlines compare the two screenshots. A short activity line appears after ten quiet seconds.
- The injected client swaps CSS, reloads other file changes and reports failures. A click takes over the running demo. **Watch demo** resumes it. Prefer a `window.larpDemo()` function that returns a cleanup function. A query-driven game can set `window.larpDemo=true` and read `?demo=1` to suppress fallback input.
- The project picker offers **New project…** first. When a project has an index page, a prompt containing “new” or “from scratch” offers **Create** and **Keep** without blocking submission. Creating a project carries the draft and attachments over and refuses duplicate names.
- Deleting a stopped thread releases its preview listeners after the last owner leaves. Closing the last workspace has a four-second grace period for refreshes. Studio shutdown and MCP EOF also release listeners. Chat history retains media references and drops the active connection on restart. The OBS feed omits preview events and relative paths.
- The Mac launcher no longer serves an old Playground automatically. Native permissions and pop-outs are restricted to the Studio window. The UI hides window sharing where unsupported and offers macOS Dictation when WebKit speech recognition is unavailable.

## Verification

Windows, Node 24 and Chrome. All 63 tests passed with `npm test`, including the real MCP stdio exchange and clip decoding. All six checks passed with `npm run test:ui`, including the video check with FFmpeg. The Windows packaging manifest resolved all 66 files and 71 source references. No runtime package was added.

The recorded replay covered 58.039 seconds. Its longest observed gap between visible events was **7.563 seconds**. The separate full-suite replay measured **7.792 seconds**. Both CSS edits landed without a frame navigation. The test also checks two simultaneous targets, avatar travel and return, takeover, montage playback, reduced motion, resize, one deliberately thrown error and a switch to a nested folder. The final integrated fixture returned zero errors from both `preview_errors` and `preview_ship`.

## Remaining limits

- This was a synthetic three-worker run with real browser captures. No live Codex task, credentials or stream were used. The guide sets the cadence for real agents. A fixture cannot guarantee the timing of future tasks.
- Native Swift compilation, microphone permission dialogs and actual WebKit windows still need a Mac. Shell syntax, launcher fixtures and browser fallbacks were checked on Windows. The installer was not rebuilt.
- The server serves static files. Projects needing a build step or separate dev server can use **Connect**. A project-specific demo will show the newest feature more reliably than fallback scrolling or key input. A query-only demo may reload when switching to manual play.
- Each ship launches a browser and takes several seconds. The newest 200 screenshots and their associated clips are retained. A pruned version can lose its media. Outlines show where pixels changed at capture time, so a moving object may already have moved away.

See the [live build contract](docs/preview-video-contract.md) for the event shapes, MCP tools, embedded client messages and overlay API. The [original noon prompt](docs/prompts/NOON%20DEC%2014%20PROMPT%20FOR%20CODEX.md) lists the acceptance checks.
