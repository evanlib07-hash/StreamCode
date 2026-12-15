# STREAM CODE DEC 15 PROMPT FOR CODEX

Run with `--model gpt-6.3-astra --effort xhigh` in one Codex chat on `visual-preview`. Run `git pull` first. Paste everything below the line.

If you have a licensed music track, add it before you start: `marketing/intro/audio/track.mp3`, plus `track.json` with `{ "bpm", "offset", "drop", "source" }`. Without one, the video is cut to a click track and you swap the song in later.

---

You're working in the repo for Larp Code, which is being renamed **Stream Code**, on the visual-preview branch, unattended. Nobody will answer questions. When something is unclear, make the sensible call, write it in `docs/stream-code-log.md`, and keep going. Read AGENTS.md, CLAUDE.md and HANDOFF.md first.

## Rules

- You are the orchestrator. Use subagents where work can run in parallel, and review every diff. Subagents commit only their own files, with explicit paths.
- **Commit and push as you go**, not only at the end of a phase:
  - Commit every finished step with a clear message and explicit paths: one rename area, one Private info step, one video round.
  - Push after each green milestone, and at least every hour or so of work, so progress is never stuck on this machine. If the run stops partway, whatever finished should already be on GitHub.
  - Before each push, `npm test` must pass. Run `npm run test:ui` too when the push changes the UI. Re-running a known flaky preview test is fine; note it in the log.
  - Push only to `origin/visual-preview`. Never force-push, and never push to `main`.
  - Run `git pull --rebase` before each push, because other work may land.
  - Never push half-broken work just to push. If a step isn't green yet, keep it local until it is.
  - Update `docs/stream-code-log.md` in the same push, so the log always matches GitHub.
- Never touch, restart or record the user's app on :4174.
- Only send real prompts to Codex in a separate test copy of the app, with its own port and data directory.
- Don't start streams or enter credentials, and don't run the installer or setup steps.
- Keep `docs/stream-code-log.md` current: the phase, your decisions, the pushed hashes, what failed and what's left.

Do the phases in order. The video comes last, so it shows the new name and the Private info feature.

## Phase 1: rename to Stream Code

The product is now **Stream Code**:
- the display name is "Stream Code"
- the one-word form, **StreamCode**, is for identifiers, bundles and file names
- the kebab-case form is `stream-code`
- the tagline is "Build games live. Let chat watch the agents work."

Find every user-facing "Larp Code", "Larp" and "larp-code" with `grep -rIn "Larp\|larp" --exclude-dir=node_modules --exclude-dir=.git` and rename it:
- **UI:** the window title, the logo and wordmark text, the header, the dialogs, the Full talk copy, toasts and the replay page. The current wordmark is in `public/studio/larp.svg` and `mark.svg`. Make a clean "Stream Code" wordmark in the same style.
- **Docs:** README.md, SETUP.md, HANDOFF.md, AGENTS.md, CLAUDE.md and packaging/README.md. Update CLAUDE.md's first line and the commands section. Leave the prompt files in `docs/prompts/` as historical records.
- **Launchers:**
  - `package.json` name and description
  - `setup.mjs`, `setup.sh`, `setup.ps1` and `Install.ps1`
  - `Start Larp Code.cmd` becomes `Start Stream Code.cmd`
  - startup and error messages
  - the `/health` app id
- **Desktop shells:** `desktop/mac/*` (bundle name "Stream Code.app", identifier and window title), `desktop/LarpCode.cs`, `.manifest` and `build.ps1` (rename them to StreamCode), and `packaging/Larp.nsi` and `build.ps1` (product name, Start menu shortcut, install directory).
- **Offline replay:** `npm run replay` should write `Stream Code Replay.html`, or a name you choose and document, instead of `Sidecar.html`. Update every reference.
- **Intro outputs:** rename `marketing/intro/out/larp-code-intro*` to `stream-code-intro*` in phase 3.

Don't break existing users or games:
- **Data:** the app stores data under `Larp Code` (for example `LOCALAPPDATA/Larp Code` or `~/.local/share/Larp Code`) and in `larp-*` localStorage keys.
  - On first launch, move or copy the old data directory to the new one only if the new one doesn't exist yet, and never delete the old one.
  - Read old localStorage keys as a fallback, write the new ones, and keep chats, drafts, settings, speech models and projects working.
  - Add tests for this.
- **Game API:** games already built call `window.larp.mark`, `window.larp.outline` and `window.larp.three`. Add `window.streamcode` as the main name, keep `window.larp` as a permanent alias, and teach PREVIEW_GUIDE in `adapters/studio.mjs` the new name.
- **Internal names:** CSS class prefixes (`lc-`, `sc-`), the git repo name and the GitHub remote stay as they are. Don't rename the GitHub repo; that's the user's call.
- **Windows installer:** `install/Larp Code Setup.exe` can only be rebuilt on Windows. Don't modify or delete it. Say clearly in the README and the log that the bundled installer is still the old Larp Code build, and that `npm run release` on Windows produces the renamed one, along with its new `.sha256`.

Run `npm test`, `npm run test:ui` and `npm run replay`. Grep again so that no user-visible "Larp" remains outside the history files, the aliases and the migration code. Commit, push and log.

## Phase 2: Private info

Do everything in `docs/prompts/PRIVATE INFO DEC 15 PROMPT FOR CODEX.md`, using the Stream Code names from phase 1. For example, the storage key is `streamcode-hide-private`, with the old `larp-` key as a fallback. Commit, push and log.

## Phase 3: the intro video in Remotion (under 20 seconds)

Do `docs/prompts/intro-video/REMOTION REDO PROMPT FOR CODEX.md`, together with the brief and prompt 2 that it points to, with these changes:

- **Length:** the main cut is **10 bars at 124 BPM = 19.35 s**, and never more than 20 s. If the real track has a different BPM, pick the bar count that lands between 17 and 20 s.
- **No separate 15 s teaser.** Deliver:
  - `stream-code-intro.mp4` (1080p60)
  - `stream-code-intro-vertical.mp4` (1080×1920)
  - URL and no-URL versions of both
  - `poster.png`
  - a README loop under 8 MB

  Delete the old `larp-code-intro*` files once the new ones pass QA, and update the README.
- **It must hit every major feature, fast.** The timeline replaces the brief's 31-bar one:

| bars | beat |
|---|---|
| 1 | **Cold open:** a game mid-build with 3+ agent cursors outlining different objects in their colors. The "Stream Code" wordmark slams in on the downbeat of bar 2. |
| 2 | **Prompt to crew:** the prompt is typed and sent, the crew spawns, the `$ top` rows fill in, and the cursors fly to their objects with their task lines. The music drop lands here. |
| 1 | **Steer:** Swarm hard during a turn, plus a quick flash of the model picker and effort slider. |
| 1 | **Streamer numbers:** the stats strip rolls (Subagents, Tokens used, Cost). |
| 1 | **Full talk:** a voice prompt, then one focus at a time. |
| 1 | **Stream-ready:** a quick flip through the styles, Stream safe on, then a pasted API key covered by Private info. Caption: "Your keys stay off stream." |
| 2 | **Play it:** the badge changes from "Agent testing" to "Playable", and the player takes over and wins. |
| 1 | **End card:** "Stream Code", the tagline, and `{{URL}}` from a prop. |

- **Feel:** stimulating and professional. There's a cut or move on almost every beat, and nothing sits still for more than about 1 second.
  - Use short captions (at most 5 words, since the video is short).
  - Use punch-in zooms with motion blur, whip transitions and an app frame that floats over an animated background.
  - Polish looks like strong launch videos (Linear, Raycast, Arc) crossed with a game trailer. Not a screen recording.
- **Footage:**
  - Reuse the clips in `marketing/intro/clips/` where they still show the current UI.
  - Reshoot anything showing the old Larp Code name or logo, the Private info shot, and the typed-prompt and model-picker shots, from the saved pilot replays in an isolated test copy.
  - Don't run new real builds unless a beat can't be shown any other way.
- **QA:** do everything the redo prompt asks, with the quality bar and at least three taste passes, and also check:
  - no frame shows "Larp"
  - every feature in the table is clearly readable at phone size in the vertical cut
  - the duration is ≤ 20.0 s

Commit, push and log.

## Report

Finish `docs/stream-code-log.md` with:
- the pushed hashes per phase
- **Rename:** what was renamed, how data migration works, and the remaining "Larp" references and why they stay
- **Private info:** the summary its prompt asks for
- **Video:** the final timeline with timestamps, output sizes and durations, the quality-bar answers, and whether a real track was used
- **For the user to do:**
  - rebuild the Windows installer on Windows
  - optionally rename the GitHub repo
  - add or swap the music track
  - fill in `{{URL}}`
  - approve the poster
  - rebuild the Mac app with `sh desktop/mac/build.sh` to get "Stream Code.app"

Commit and push the log last.
