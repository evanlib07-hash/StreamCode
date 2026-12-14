# Handoff: visual preview (branch `visual-preview`)

## Morning summary

**Works and verified**
- **Codex can see the game.** Larp Code registers a `larp_preview` tool server on the Codex it starts. It has four tools: `preview_start`, `preview_screenshot`, `preview_errors` and `preview_reload`. Codex lists all four. The tools are auto-approved for this server only. Driven by hand over MCP on `Projects/Playground`:
  - `preview_start` served the game.
  - `preview_screenshot` returned a 1280×720 image of the Night Run start screen.
  - `preview_errors` returned uncaught errors and console output.
  - Non-local URLs and path traversal are refused.
- **Codex is told to use it.** New threads get `developerInstructions`: start a preview early, screenshot after visual changes, check errors, and look before finishing.
- **Sidecar follows the agent.**
  - When an agent calls `preview_start`, Sidecar switches to that URL and labels it **Agent preview**. A manual source choice wins until you pick **Use agent preview** in the Connect dialog.
  - Sidecar reloads (debounced) after agent file changes or `preview_reload`.
  - Each agent card shows that agent's latest screenshot. Click it for full size.
  - Screenshots are served from `/preview-shots/` and are kept out of the OBS feed.
- **No more Orca workers from the app.** Codex started by Larp Code gets no `ORCA_*` variables and has the Orca skills switched off, so it delegates with its own subagents, which Stack shows.
- **Refinement**, two rounds plus a final fix:
  - Ghost-card empty state for agents.
  - Connect is the primary action in demo mode.
  - Readable disabled OBS button.
  - Visible divider handles.
  - Composer label spacing at narrow widths.
  - Demo fills the stage.
  - Styled screenshot thumbnails and the agent-preview button.

  Screenshots are in `docs/refinement/round1/` and `docs/refinement/round2/`.
- **Tests:** `npm test` passes 45, skips 2, fails 0 (the attachment test that failed on `main` is fixed). These UI checks pass: `stream-lab-check`, `sidecar-check` (now with an agent-preview fixture), `studio-check`, `markdown-check` and `composer-check`.

**Not verified**
- A real Codex turn using the tools. No prompt was sent, by rule. The first real visual task is the end-to-end test.
- Windows. Paths use platform checks and the browser lookup includes Edge and Chrome under Program Files and LOCALAPPDATA, but nothing was run on Windows.
- `video-check`. It needs ffmpeg, which only ships for Windows here. This was already the case on `main`.

**Try it**
1. Open **Larp Code** from `~/Applications`. On Windows, use `Start Larp Code.cmd` from this branch.
2. Pick the Playground project and ask for a visual change, for example "make the cars glow brighter".
3. Watch Sidecar switch to **Agent preview** and the agent cards pick up screenshots.

## What to polish

- `adapters/preview.mjs`, `preview_errors` (`TODO(polish)`): it reads Chrome's console log, so levels are guessed. Use the DevTools protocol for real levels, stack traces and network failures.
- `preview_start` only serves static files. Detect `package.json` dev scripts (Vite and others) and run them instead.
- Screenshots use headless Chrome or Edge launched once per shot, taking about 1–2 s. A persistent headless browser (DevTools protocol) would be faster and could also click and play the game.
- Preview servers live inside the `larp_preview` process and stop when Codex restarts. That's fine for now, but Sidecar shows a dead URL until the agent starts a new preview.
- Screenshot folder: `<LOCALAPPDATA or ~/.local/share>/Larp Code/previews`, newest 200 kept.
- Agent-card thumbnails are small and static. Ideas: a hover enlarge, and a per-turn before/after strip.
- A point-and-prompt feature (drag a box on the preview and attach it to the prompt) was not built.
- The macOS "app" is a launcher at `~/Applications/Larp Code.app` that opens Chrome in app mode. It is not in the repo. A real Mac shell is future work.

## Where things are

| Area | Files |
| --- | --- |
| Contract (read first) | `docs/preview-contract.md` |
| Tool server | `adapters/preview.mjs`, `adapters/preview-mcp.mjs` |
| Codex launch settings | `adapters/studio-rpc.mjs` (`codexIsolation`) |
| Thread instructions, preview state | `adapters/studio.mjs` (`PREVIEW_GUIDE`, `onPreview`) |
| Events (`shot`, `reload`) | `adapters/studio-events.mjs` |
| Screenshot route, OBS filter | `studio.mjs` |
| Sidecar UI | `public/studio/sidecar.js`, `stream-ui.js`, `crew.js`, CSS |
| Tests | `tests/preview.test.mjs`, `tests/studio-rpc.test.mjs`, `tests/studio-events.test.mjs`, `scripts/sidecar-check.mjs` |

## How it was built

Three Codex workers (`gpt-5.6-luna`, medium effort) in Orca worktrees:
- `preview-engine`: the tool server.
- `sidecar-live`: the Sidecar side.
- `refine-1`: two refinement rounds.

Claude coordinated the work, reviewed it, merged it and fixed what review and testing found:
- Screenshots deadlocked because the browser ran synchronously in the same process as the preview server.
- Two out-of-scope references would have blanked Sidecar and crashed agent cards.
- Missed reloads.
- Windows path checks.
- A weakened privacy assertion in a test.

Nothing is merged to `main` or pushed.
