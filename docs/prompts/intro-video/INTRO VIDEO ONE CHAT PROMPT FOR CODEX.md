# INTRO VIDEO: ONE CHAT

Run with `--model gpt-6.3-astra --effort xhigh` in a single Codex chat on `visual-preview`. Run `git pull` first. Paste everything below the line. It replaces running prompts 1 and 2 in two chats.

---

You're making the Larp Code intro video, start to finish, in this one chat. Read `docs/prompts/intro-video/BRIEF.md` first, then `1 CAPTURE PROMPT FOR CODEX.md` and `2 REMOTION VIDEO PROMPT FOR CODEX.md` in the same folder. Do everything in all three files, with these changes:

- **Branches:** ignore the brief's two-chat branch and ownership table. Work directly on `visual-preview`. Nobody else is editing the files under `marketing/intro/`.
- **Pushing:** push to `origin/visual-preview` at the end of each stage below, once `npm test` passes. Never force-push, and never push to `main`.
- **No waiting:** nobody will answer questions or merge anything for you. Make the sensible call, note it in `marketing/intro/NOTES.md`, and keep going.
- **Parallel work:** you may run subagents. For example, start the Remotion project on stand-ins while capture is still running, then swap in the real clips. Every subagent commits only its own files with explicit paths.
- **Rules from the brief still apply:**
  - Never touch or record the user's app on :4174.
  - Only send real prompts in a separate test copy of the app.
  - Keep Stream safe on.
  - Don't synthesize music.
  - Use Remotion's agent skills (`npx remotion skills add`) before writing any Remotion code.

## Order

1. **Capture.** Do prompt 1 in full: plan the sources, do one real build in a test copy, run Playwright capture with 2+ takes per beat, and write `clips.json` plus the frame checks. Commit and push.
2. **Edit.** Do prompt 2 round 1, then round 2, on the real clips.
   - If `marketing/intro/audio/track.*` and `track.json` exist, cut to that track.
   - If they don't, cut to a 124 BPM click track and say so clearly, so the user can drop a track in and re-run `npm run intro`.

   Commit and push.
3. **Polish.** Look at every QA contact sheet yourself. List the 5 weakest moments and fix them. Then do it once more: two taste passes in total. Re-render from a clean `out/`. Commit and push.

## Report

Combine prompt 1's report and prompt 2's report, then add:
- the pushed commit hashes
- the tokens spent on the real build
- the exact steps for the user to swap in a music track, change `{{URL}}` and tweak the video in Remotion Studio
