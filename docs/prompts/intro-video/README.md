# Intro video prompts (3 separate chats)

Run each prompt in its own Codex chat with `--model gpt-6.3-astra --effort low`, after the dinner prompt's work has been merged into `visual-preview`. All three share `BRIEF.md`, which sets the fixed 60-second timeline at 124 BPM, the file contracts and who owns which files, so the chats never need to talk to each other.

1. Start all three at once:
   - **1 CAPTURE:** films the app footage, using the replay or a separate test copy (never your app on :4174)
   - **2 MOTION AND SOUND:** makes the wordmark, captions, end card, original music, sound effects and a VO script
   - **3 ASSEMBLY AND QA:** builds `npm run intro` on stand-ins
2. When 1 and 2 report done, merge `intro/capture` and `intro/motion` into `intro/assembly`, then tell chat 3: "real assets are merged, do round 2."
3. Chat 3 renders the final cuts into `marketing/intro/out/` and runs QA. Then merge `intro/assembly` into `visual-preview`.

Each chat works in its own git worktree and branch, and none of them push.
