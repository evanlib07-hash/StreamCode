# Working on Stream Code

@AGENTS.md

Stream Code (v2.3.0) is a coding chat with a live game preview, agent activity and chat in **Main**. It drives Codex under the hood.

## Commands

- `npm start` / `sh setup.sh` — run the local browser version (Node >= 22)
- `npm test` — unit tests (`node --test tests/*.test.mjs`)
- `npm run replay` — regenerate the offline replay (`Stream Code Replay.html`)
- `npm run test:ui` — Playwright-based UI checks in `scripts/*-check.mjs`
- `npm run release` — Windows-only: builds Stream Code Setup.exe and its checksum via `packaging/build.ps1`

## Layout

- `setup.mjs`, `studio.mjs` — launcher and local server
- `adapters/` — Codex RPC/events, dictation, snippets
- `shared/` — code shared between server and UI (chat, state, stream stats, safe)
- `public/studio`, `public/stream` — app UI and shared agent rendering
- `desktop/`, `packaging/`, `install/` — Windows native shell, NSIS installer and checksummed build
- `tests/` — node:test suites; `scripts/` — replay generator and UI checks

## Notes

- Setup steps in AGENTS.md are for installing the app for a user; don't run them while doing ordinary dev work unless asked.
- If you change `packaging/dist/Stream Code Setup.exe`, update its `.sha256` too.
- Never send prompts, start streams, or enter credentials on the user's behalf.
