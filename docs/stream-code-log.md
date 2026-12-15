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

Next come Private info and the Remotion intro. No licensed track was supplied. Use the 124 BPM click track for timing.
