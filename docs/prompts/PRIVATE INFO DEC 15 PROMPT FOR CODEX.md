# PRIVATE INFO DEC 15 PROMPT FOR CODEX

Run with `--model gpt-6.3-astra --effort high` in one Codex chat on `visual-preview`. Run `git pull` first. Paste everything below the line.

---

You're working in the Larp Code repo on visual-preview. Read AGENTS.md, CLAUDE.md and HANDOFF.md first. Don't start streams or enter credentials, and don't run the installer or setup steps. Only test real prompts in a separate test copy of the app, never the user's app on :4174.

## Goal

Streamers show Larp Code live. Anything private that ends up on screen must be hidden automatically, **even with Stream safe off and the chat visible**. That covers emails, IP addresses, API keys, tokens, passwords, billing details (card numbers, security codes, bank accounts) and the username in file paths. It includes text the user pastes or types into the prompt box, Codex's replies, agent cards, diffs, toasts, tooltips and the window title.

This hides values on screen only. The saved chat, the copy buttons and the text sent to Codex keep the real value. If the user pastes a key so Codex can use it, Codex still gets it.

## Starting point (already committed, not wired up)

- **`shared/private.js`:** `findPrivate(text,{partial})` returns `{start,end,kind}` ranges. Also `hasPrivate` and `hidePrivate`. It covers private keys, provider API key prefixes, JWTs, URL passwords, `secret=`-style assignments, Bearer tokens, emails, Luhn-checked card numbers, CVV/CVC, IBANs (mod-97), SSNs, phone numbers, non-loopback IPv4 and IPv6, usernames in `/Users/…` and `C:\Users\…`, and long random strings (not plain hex, so commit hashes stay visible). `partial` also hides an email that's still being typed.
- **`public/studio/private-info.js`:** `privateInfo({header,lab})`. It isn't loaded anywhere yet and has never been run. It does three things:
  - a MutationObserver replaces private text in the page with `.pv-mask` chips such as "email hidden". It scans each block's text across nodes, so a value split by syntax highlighting is still caught.
  - private values in `title`, `aria-label`, `alt`, `placeholder` and `document.title` get masked.
  - text fields get an aligned mirror overlay (`.pv-mirror` with `.pv-cover` spans) that covers private values while they stay editable, plus a "Hidden on screen · sent as typed" hint.

  There's a header toggle, "Private info", with Ctrl/Cmd+Shift+H. It's on by default and saved in localStorage.

Review both files critically before building on them. Fix anything wrong rather than working around it.

## Do

1. **Wire it up.** Call `privateInfo({header:streamHeader,lab})` in `public/studio/app.js` next to `streamSafety`, before any chat renders. Add both files to the `assets` allow-list in `studio.mjs` and to `packaging/build.ps1`. Make sure the offline replay (`npm run replay`) still builds.
2. **Styling** in `public/studio/stream-safe.css` or a new CSS file (register it if new). Use the app's hairline look:
   - **`.pv-mask`:** a small inline chip with a lock glyph, a muted hatch pattern and the kind label in `--sans`. `.pv-tail` is invisible.
   - **`.pv-mirror`:** absolutely positioned and `pointer-events:none`, with transparent text. Each `.pv-cover` is an opaque block in `var(--pv-bg)` with a subtle hatch.
   - **`.pv-hint`:** small dim text, right-aligned at the field's edge.
   - Make it work in all three styles (Terminal, Arcade, Broadcast), in Full talk and under reduced motion.
3. **No leaks in any frame.**
   - Text streamed in token by token must never paint a full secret. Check that the observer runs before paint, and handle values that grow across updates (e.g. `sk-pro` → `sk-proj-…`).
   - Pasting a key into the prompt must be covered in the same frame.
   - Turning the toggle off restores the original text exactly, and turning it back on hides it again.
4. **Cut false positives** that would make the chat ugly: version strings like `1.2.3.4`, `localhost` and `127.0.0.1` URLs, `pkg@1.2.3`, commit hashes, CSS colors, UUIDs in code (decide and document), and `process.env.X` or `<your-key>` placeholders. Keep the rules in `shared/private.js` and explain any trade-offs in comments.
5. **Don't break the app.** Code that reads or rewrites text (copy buttons, the markdown renderer, `textContent` diffing, Stream safe's parking, the composer's autoresize, dictation, drafts and the queue) must keep working. Copy must give the original value. Keep the observer cheap with a long chat open.
6. **Tests.**
   - Add `tests/private.test.mjs`: a table of strings that must be hidden and strings that must stay visible, with exact ranges.
   - Add `scripts/private-check.mjs` (add it to `npm run test:ui`). It runs in Playwright against an isolated Studio:
     - paste a fake key, email, card and IP into the prompt, screenshot it, and check the pixels for coverage
     - feed a streamed reply containing secrets and check that no intermediate frame shows them (sample the DOM every animation frame)
     - toggle with the shortcut
     - check copy returns the original
   - `npm test` and `npm run test:ui` must pass.
7. **Docs.** Add a line about Private info to the README's "Try Main" section, and a short note to Stream safe's description (Stream safe hides chat; Private info hides values while chat is visible).

Commit each step separately. Push to `origin/visual-preview` once everything is green. Never force-push, and never push to `main`.

**Report:**
- what you changed in the starting files, and why
- the false-positive decisions you made
- screenshots of the prompt with a pasted key and of a chat reply with masks
- the test results
