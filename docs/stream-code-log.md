# Stream Code · December 15

Started from `ef9d7c2` on `visual-preview`. Five upstream commits brought in the [three-stage brief](prompts/STREAM%20CODE%20DEC%2015%20PROMPT%20FOR%20CODEX.md) and an unconnected privacy prototype. The working tree was clean. All work and testing uses the private checkout and isolated fixtures. The live workspace on port 4174, the installer, sign-in and streams stay untouched.

## 1. Rename

The package is `stream-code`. The display name is **Stream Code**. The offline file is [Stream Code Replay.html](../Stream%20Code%20Replay.html). The browser check passed offline, including the new title. A manual check caught the old name on the replay car. The new plate reads STREAM.

The bundled Windows installer remains the old Larp Code build. On Windows, `npm run release` creates `packaging/dist/Stream Code Setup.exe` and its `.sha256` after the build prerequisites are installed. The previous binary and checksum are preserved.

| Area | Commits on visual-preview |
| --- | --- |
| UI, SVG wordmark, native icons and car | `8121fea`, `a493e8e`, `dd937a0` |
| Package, docs, self-contained replay and screenshot | `486d529`, `3b05ead`, `937245c`, `cf32c06` |
| Windows and macOS shells, install script and NSIS | `fd3a0f0`, `12c98e0` |
| Browser settings, launcher and local storage | `ca87356`, `7cd7802` |
| Game API and preview tools | `cbea8bd` |

The launcher checks for an active older workspace first. If the new data directory is absent, it copies the previous profile to a staging directory beside it, then renames the complete copy. It leaves the source alone, excludes launch locks, process records and disposable capture profiles, and redirects only project paths under the copied Projects directory. External paths, saved conversations and speech models survive. Test directories bypass migration. Private Node downloads use a separate StreamCodeRuntime folder to avoid creating the destination too soon.

Browser settings recover old values on first read in the same profile and origin. New `streamcode-*` values take precedence, even when cleared. Save any in-memory draft before switching applications. Windows waits for the copied WebView2 profile and macOS imports the old WebKit store before opening a new one. Native packaging and shell scripts were checked statically. No native build, install or live profile migration was attempted.

The name audit leaves the original repository address, installer and checksum, historical prompts, previous production material, migration inputs and compatibility tests. Games use `window.streamcode`. The permanent `window.larp` alias shares its marks, outlines and Three.js hooks. Older demo hooks, events, MCP names, embedded messages, scratch-directory exclusions and CSS selectors remain compatible.

The sandbox closed Chromium early in three preview tests and the first UI capture. With isolated browser processes allowed, all **108 unit tests** passed. All **18 UI checks** passed, including offline replay, live captures, dictation, 3D outlines and Full talk. The replay was regenerated and tested offline again after the last branding edits.

The rename reached origin/visual-preview at `54e3aa3`.

## 2. Private info

Private info starts enabled, independently of Stream safe. Use the eye in Main, Full talk or compact chat, or Ctrl/Cmd+Shift+H. The preference is `streamcode-hide-private`, with first-read fallback to the previous key. [Pasted test values](private-info/prompt.png) and [masked reply](private-info/reply.png) show the actual UI with synthetic data.

- The prototype scanned only visible fragments. The new observer rechecks changed blocks across markup, including the original contents of earlier chips. It follows growing text before paint, restores changed attributes and titles safely, and handles a conversation detached by Stream safe. Weak maps keep originals out of HTML. An isolated 5,000-row fixture took about 55 ms to mask initially and 0.2 ms to update one row on the test computer.
- The old overlay could reveal underlying letters when it drifted. The field now hides all native glyphs and selection ink for a matched value. An aligned mirror paints the ordinary words and opaque hatched spans. The editable field still controls the caret and receives changes from dictation, pasted text, queued edits and restored drafts. A width observer refits the prompt after a split or mobile resize.
- Copy buttons and Codex use the originals. The clipboard fallback avoids a native plaintext dialog when protected. A private Markdown link keeps its destination in memory while hidden so hovering it cannot reveal a secret in the status bar. Opening links, game pixels, captured windows, the system clipboard and files on disk are outside this filter.
- Provider prefixes and unfinished emails are covered while growing. The detector recognizes URL-encoded addresses, quoted passwords, labelled bank and routing numbers, validated cards and IBANs, IP addresses and account names in paths. Bare UUIDs, hex hashes, CSS colors, loopback URLs, package versions, unqualified `1.2.3.4` and environment or placeholder references stay readable. Explicit credential and network context takes priority. Detection is heuristic. Review the broadcast before going live.

Implementation commits were `d2284fb` and `3e8f913` for DOM updates, `bb70259` for detection, `c2cafb4` for editing, `7154254`, `ec4eaee` and `3508645` for wiring and layout, `3ae8660` for documentation, and `b045ff9`, `e482208` and `283efe3` for tests and screenshots.

All **113 unit tests** and **19 UI checks** passed. The browser test compares real pixels with both suppressed text and missing covers. It checks the first paste frame, every rendered reply frame, keyboard and touch controls, preserving the originals for copy, queue edits, saving and sending, all three styles and Full talk. The first version of the test sometimes captured a copy confirmation over the field. Waiting for that toast to clear gave three consecutive clean runs with 73, 75 and 74 sampled reply frames. Recreate the screenshots with `node scripts/private-check.mjs --record`. Native WebKit remains untested.

Next comes the Remotion intro. No licensed track was supplied. Use the 124 BPM click track for timing.
