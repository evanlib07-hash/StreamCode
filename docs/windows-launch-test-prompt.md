# Windows beta launch test

Replace `[PRIVATE REPO URL]` with the repository URL. Paste the prompt into an agent running locally on the Windows test laptop with repository access.

```text
Test four ways to launch Stream Code in my interactive Windows desktop session. Clone [PRIVATE REPO URL] into a stable folder under my user profile, or reuse an existing checkout and preserve local changes. Keep the repo private. Record the Windows version and Smart App Control status. Leave security settings as they are and skip the bundled installer.

1. Browser baseline. Run Start Stream Code.cmd from the checkout and verify Main and the prompt box load.
2. Edge app window. Open the same working loopback URL in Edge app mode and verify Main and the prompt box load in a dedicated window without tabs or an address bar.
3. Existing desktop shell. Use the repo's Windows build tooling to build StreamCode.exe, then launch it directly from the build output. Verify Main and the prompt box load in its own window. If the tooling only produces an installer or the build fails, report the exact blocker.
4. Electron. In a temporary folder, use an official Windows x64 Electron release to open the working loopback URL in a standalone window. Record the Electron version and whether the runtime launches and displays Main and the prompt box. Keep the prototype outside the repo.

For each path, report PASS, BLOCKED, or UNTESTED, how long it took to reach Main, what the window looked like, and the exact error or Windows warning if one appeared. Verify each window visually. Continue to the next test if one is blocked. Preserve any session that was already open. If Git or Codex asks for sign-in, let me enter my credentials. I'll send the first prompt myself.

Recommend the best path that actually worked. Prefer a standalone Stream Code window if it launches reliably. Leave the winning window open and give me a short comparison I can paste back.
```

Record whether Smart App Control was enabled when interpreting the results. A test with it disabled can compare the launch experiences.
