# Live preview contract

Shared spec for the `visual-preview` branch. Worker A builds the preview tool server; worker B builds the Sidecar side against this contract. Change it only by asking the coordinator.

## Goal

The coding agent can run, look at and reload the game it is building. Sidecar shows that same preview live and each agent card shows the last screenshot that agent took. Barebones is fine; mark rough spots with `TODO(polish)`.

## Tool server (worker A)

- An MCP stdio server: `node adapters/preview-mcp.mjs`. No new npm dependencies. Implement the minimal MCP JSON-RPC surface by hand (`initialize`, `notifications/initialized`, `tools/list`, `tools/call`).
- Registered on the Codex that Larp Code starts, in `adapters/studio-rpc.mjs`, through `-c mcp_servers.larp_preview.command=...` / `args=[...]` next to the existing skill overrides. Server name: **`larp_preview`**. Use `process.execPath` for node.
- Only `127.0.0.1` / `localhost` URLs are ever served or captured. Servers bind to `127.0.0.1`.
- Screenshots: system Chrome or Edge in headless mode (`--headless=new --screenshot=... --window-size=W,H`). macOS: `/Applications/Google Chrome.app/...`, `/Applications/Microsoft Edge.app/...`; Windows: Edge/Chrome under Program Files and LOCALAPPDATA; Linux: `google-chrome`, `chromium`, `microsoft-edge` on PATH. Env override `LARP_PREVIEW_BROWSER`. Use a throwaway `--user-data-dir`.
- Screenshot files go in `<data>/previews/` where `<data>` is `%LOCALAPPDATA%\Larp Code` or `~/.local/share/Larp Code` (same rule as `setup.mjs`). File name `<Date.now()>-<6 random hex>.png`. Keep the newest 200; delete older ones.

### Tools

Every successful result carries `structuredContent` exactly as below, plus a short `text` content block.

| Tool | Arguments | `structuredContent` |
| --- | --- | --- |
| `preview_start` | `dir` (absolute path, required), `port` (optional, default first free from 5173) | `{url, dir}` — `url` like `http://127.0.0.1:5173/` |
| `preview_screenshot` | `url` (optional, default last started), `width` 1280, `height` 720, `waitMs` 1500 | `{url, file, width, height}` — `file` is the absolute PNG path. Content also includes `{type:"image", data:<base64>, mimeType:"image/png"}` so the model sees it |
| `preview_errors` | `url` (optional) | `{url, errors:[{message, source, line}]}` — console errors and uncaught exceptions from loading the page once |
| `preview_reload` | none | `{url, reloadedAt}` — a signal only; Sidecar reacts to it |

`preview_start` with the same `dir` twice returns the existing server. It serves static files (index.html default, correct MIME types for html/js/mjs/css/json/png/jpg/svg/wav/mp3/woff2), `Cache-Control: no-store`, and refuses paths outside `dir`. `TODO(polish)`: detect `package.json` dev scripts.

Errors return `isError: true` with a plain message (for example "No Chrome or Edge found for screenshots").

## Sidecar side (worker B)

Codex reports tool calls as items. Watch `item/completed` where `item.type === 'mcpToolCall'`, `item.server === 'larp_preview'` and `item.status === 'completed'`, and read `item.tool` and `item.result.structuredContent`. Map the thread to an agent with the existing tracker id (`rt.tracker.idFor(thread)`).

- `preview_start` → record the session's `preview: {url}` in state. Sidecar connects to it automatically unless the user picked another source in this session (manual choice wins until they pick the agent preview again).
- `preview_screenshot` → add a session event `{kind:'shot', id:<agent id>, t, file:<basename>}`. The server serves `GET /preview-shots/<basename>` from the screenshot folder; accept only `^\d+-[0-9a-f]{6}\.png$`. The agent card shows the latest shot as a thumbnail.
- `preview_reload`, or any completed `fileChange` item in the session → Sidecar reloads a URL preview, debounced about 800 ms.

## Standing instructions (coordinator wires these)

Sent as `developerInstructions` on new threads: when building something visual, call `preview_start` with the project folder early, take `preview_screenshot` after meaningful changes, check `preview_errors` when something looks wrong, and look at the screenshot before saying the work is done.
