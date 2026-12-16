# Stream Code · December 15

See [the December 15 release log](docs/stream-code-log.md) for the rename, privacy controls and launch video. The work is on `visual-preview`. The source checkout includes the changes. The Windows installer in `install/` still contains the previous release.

## 3 p.m. update

Open [Stream Code Replay.html](Stream%20Code%20Replay.html) offline to switch between **Main** and **Full talk**. The **Style** menu selects Terminal, Arcade or Broadcast. **Ctrl+Shift+S** protects Studio text while streaming. It cannot censor pixels in a game or a captured window. [Viewer suggestions](SETUP.md#collect-viewer-ideas) enter a draft for review.

- **F8** starts or stops a recording. Hold the key for push-to-talk. [Dictation](SETUP.md#dictate-a-prompt) uses optional `transcribe-cpp` 0.4.1 and two verified local models. Windows speech is an explicit fallback while the models are absent. Video prompts use microphone and available shared audio. Review the local transcript for text-only models.
- Main credits worker edits separately, groups repeated changes by path and estimates GPT-6 costs. For a 3D scene, call `window.streamcode?.mark('player', {x,y,w,h})` in canvas pixels on each frame. Give `preview_focus` the selector `3d:player`. Leave a demo camera running until the player takes over. Escape releases the mouse.
- Run isolated development sessions with a fresh absolute `STREAMCODE_TEST_DIR` and a free port. Keep game projects outside the checkout. The [3 p.m. prompt](docs/prompts/3PM%20DEC%2014%20PROMPT%20FOR%20CODEX.md) describes the five playtests. Four projects produced 18 recorded versions. The fifth session exercised cancellation, queue recovery, restart and approvals. No live channel was connected.

## Try this first

1. Watch the [17-second Star Run recording](docs/refinement/video-preview/star-run.mp4). Scout ships the skiff, Nova lights the moons and Atlas adds collectible stars. The [placement screenshot](docs/refinement/video-preview/placing.png) shows the focus targets, code bubble and empty slots in the crew grid.
2. To replay the check locally, use Node 22 or newer, install the project dependencies with `npm ci` and have Chrome or Edge available. Run `node scripts/sidecar-check.mjs` from the checkout. The check uses a synthetic Studio transport and a temporary game folder. It runs in real time, including a 20-second idle interval. Add `--record` to refresh the MP4, PNGs and [event log](docs/refinement/video-preview/events.json) with FFmpeg.
3. To explore the workspace, launch the source version with `Start Stream Code.cmd` on Windows or follow the [Mac build steps](SETUP.md#build-the-native-mac-app). The standalone `Stream Code Replay.html` shows Harbor City. A live visual task uses the new preview tools.

## What changed

- A thread starts an exact static folder on 127.0.0.1. Main holds the iframe at **Starting preview…** until the first in-folder edit or ship. Workers serving the same folder during one turn share the timeline even across ports. Changing folders switches the badge and the preview. A manually chosen source takes precedence.
- Agents point to a selector or canvas rectangle with `preview_focus`. Their card icons fly to the preview, show recent diff lines, place edits, celebrate by the corresponding chip and return after finishing or 20 seconds idle. Eight can work on screen at once. Hover a card or chip to follow an agent. Reduced motion keeps the static cues.
- `preview_ship` captures a PNG, a roughly four-second WebM and browser errors in one headless Chromium session. `preview_screenshot` is a check between versions. Hover a chip to play a clip, click to enlarge it or use **Play build** for the montage. Change outlines compare the two screenshots. A short activity line appears after ten quiet seconds.
- The injected client swaps CSS, reloads other file changes and reports failures. A click takes over the running demo. **Watch demo** resumes it. Prefer a `window.streamcodeDemo()` function that returns a cleanup function. A query-driven game can set `window.streamcodeDemo=true` and read `?demo=1` to suppress fallback input.
- The project picker offers **New project…** first. When a project has an index page, a prompt containing “new” or “from scratch” offers **Create** and **Keep** without blocking submission. Creating a project carries the draft and attachments over and refuses duplicate names.
- Deleting a stopped thread releases its preview listeners after the last owner leaves. Closing the last workspace has a four-second grace period for refreshes. Studio shutdown and MCP EOF also release listeners. Chat history retains media references and drops the active connection on restart.
- The Mac launcher no longer serves an old Playground automatically. Native permissions and pop-outs are restricted to the Studio window. The UI hides window sharing where unsupported. Local recognition runs in Studio.

## Verification

Windows, Node 24 and Chrome. All 86 tests passed in ten consecutive runs of `npm test` after fixing port isolation, preview shutdown and fixture cleanup. `npm run test:ui` covers 13 browser checks including WebGL, video and offline replay. Staging resolved 79 runtime files and 13 speech package entries. The installer was left unchanged.

The earlier Star Run replay covered 58.039 seconds. Its longest observed gap between visible events was **7.563 seconds**. The separate full-suite replay measured **7.792 seconds**. Both CSS edits landed without a frame navigation. The test also checks two simultaneous targets, avatar travel and return, takeover, montage playback, reduced motion, resize, one deliberately thrown error and a switch to a nested folder. The final integrated fixture returned zero errors from both `preview_errors` and `preview_ship`.

## Remaining limits

- Windows Application Control blocked the native Koffi binding on the test machine before the download. Windows speech needed substantial corrections. Validate Parakeet and Silero on a machine that accepts the native package. Mac, Linux and physical microphone tests remain outstanding.
- Some versions took up to 139 seconds to reach the timeline under concurrent live load. After bounding browser shutdown, simultaneous local captures of the four saved games took 6–8 seconds each. Recheck the entire live path under load, including notification delivery.
- A file approval may contain a partial patch. The warning flags that uncertainty. Check the complete proposal before approving.
- The server serves static files. Projects needing a build step or separate dev server can use **Connect**. A project-specific demo will show the newest feature more reliably than fallback scrolling or key input. A query-only demo may reload when switching to manual play.
- Each ship launches a browser and takes several seconds. The newest 200 screenshots and their associated clips are retained. A pruned version can lose its media. Outlines show where pixels changed at capture time, so a moving object may already have moved away.

See the [live build contract](docs/preview-video-contract.md) for the event shapes, MCP tools, embedded client messages and overlay API. The [original noon prompt](docs/prompts/NOON%20DEC%2014%20PROMPT%20FOR%20CODEX.md) lists the acceptance checks.
