# OVERNIGHT DEC 15 PROMPT FOR CODEX

Run with `--model gpt-6.3-astra --effort low` in one Codex chat on the `visual-preview` branch, and leave it running overnight. Paste everything below the line. It does the dinner dev work, makes the intro video and pushes. This replaces running the dinner and intro video prompts by hand.

---

You're working in the Larp Code repo on the visual-preview branch, unattended overnight. Nobody will answer questions. When something is unclear, make the sensible call, write it down in `docs/overnight-log.md`, and keep going. Read AGENTS.md, CLAUDE.md and HANDOFF.md first.

## Rules for tonight

- You are the orchestrator. Do the work with subagents in rounds, review every diff, and keep going until each phase is done and verified.
- **Pushing is allowed tonight**, to `origin/visual-preview` only. Never force-push, never rewrite pushed history, and never push to `main`.
  - Before every push, `npm test` and `npm run test:ui` must pass. A known flaky preview test is fine if it passes on a re-run; say so in the log.
  - If a phase can't be made green, push nothing from it. Leave its work on a local branch named `overnight/<phase>` and say why in the log.
- Never touch the user's app on :4174, and never record it. Never use the user's real projects, accounts or desktop.
- Only send real prompts to Codex in a separate test copy of the app (its own port and data directory). Keep the total spend of real test builds reasonable: a few small games, not dozens.
- Don't start streams or enter credentials, and don't run the installer or setup steps.
- Commit in small, well-described commits with explicit paths. Subagents commit only their own files.
- Keep `docs/overnight-log.md` updated as you go, so the user can see progress in the morning even if you stop early. Record:
  - the phase you're in
  - the decisions you made
  - what you pushed (commit hashes)
  - what failed
  - what's left

## Phase 1: dev work (the dinner prompt)

Do everything in `docs/prompts/DINNER DEC 14 PROMPT FOR CODEX.md`, parts 1–9, using its lanes, with these changes:
- Push instead of "don't push", once phase 1 is green.
- Do its part 9 real-user playtests in the separate test copy, and fix what they find before moving on.

When phase 1 is green, commit, push and log it. Then go to phase 2. The video must show the finished phase 1 features: outlines, task lines, Swarm hard and the testing badge.

## Phase 2: intro video

Do everything in `docs/prompts/intro-video/`. Read its README.md, then `BRIEF.md`, then prompts 1, 2 and 3. Instead of three separate chats, run them as three subagent lanes under you:

- Give each lane its own branch and worktree, exactly as the brief says: `intro/capture`, `intro/motion` and `intro/assembly`.
- Run all three lanes in parallel. Lane 3 starts on stand-ins.
- When lanes 1 and 2 are done and you've reviewed their output, **merge them into `intro/assembly` yourself** (this replaces "the user merges"), then have lane 3 do round 2.
- Review the QA contact sheets yourself. If a beat looks bad, send it back to its lane: reshoot it, re-render it, or cut it as the brief allows. Do at least one full review round after the first complete render.
- When the outputs pass QA, merge `intro/assembly` into `visual-preview`. Make sure `npm test` and `npm run test:ui` still pass, then push and log it.
- Check the size of every file before committing. Each finished video must be within the brief's limits. Never commit `marketing/intro/raw/`, stand-ins or `.tmp/`.

## In the morning

Finish `docs/overnight-log.md` with:
- **Pushed:** commit hashes per phase.
- **Phase 1:** each dinner part, marked done, partly done or skipped, and why. Say which playtests you ran and what they found.
- **Phase 2:** the final video timeline, output files with sizes and durations, the QA sheet paths, and beats that were cut and why.
- **Real builds:** about how many tokens they spent.
- **For the user to do by hand:**
  - fill in `{{URL}}`
  - record the optional voiceover
  - approve the poster frame
  - check and delete any `overnight/*` branches that weren't pushed

Commit and push the log last.
