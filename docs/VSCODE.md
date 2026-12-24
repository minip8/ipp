# VS Code extension: status and plan

Solo coding practice in the user's own editor: tests and interviewer run on their machine, on their
own Claude or ChatGPT subscription. The website supplies problems and keeps history. Rooms, quant
and the website's own judge stay as they are. Rules for the code are in `apps/vscode/CLAUDE.md`.

## Status (2026-12-24)

Step 1, the prototype, is done on branch `vscode-extension` (draft PR #45, not merged; merging
deploys the website). One bundled Python problem, Linux and WSL, no website connection. The owner has
used it with Claude and it works. A live ChatGPT interview has not been confirmed: it needs its own
login ("interview++: Sign in to the interviewer").

## Next

The order of 2 and 3 is open. Swapping them was suggested, since syncing brings every Python problem
at once; the owner has not chosen.

2. **Runner:** C++ and Java with the judge's drivers, then macOS and Windows (process handling reads
   `/proc`, and the Python driver imports `resource`, which Windows lacks).
3. **Website:** contracts first.
   - Browser sign-in giving a revocable token, limited to problems and practice history, kept in VS
     Code's secret storage.
   - Problem downloads without reference solutions. Cache capped at 200 MB, oldest removed first.
   - After a run, send code, language, verdict and time. An accepted run marks the problem solved.
     Offline results queue, each with its own id so a retry never counts twice. The server stores
     them as "ran locally" and trusts the verdict: there is no leaderboard, so faking is accepted.
   - Chat stays local unless the user opts in.
4. **Release:** "Save for offline" by topic, "Clear cache", "Sign out and remove local data" (warns
   about unsynced solves), help when a compiler is missing, Marketplace packaging (the adapters now
   load from `node_modules`).

Known gaps: conversations are lost on reload; when signed out, the interviewer also posts its generic
"connection hiccup" line.

## Decided

- Hidden tests, harnesses and interviewer notes may reach the user's machine; solutions may not.
- No Copilot. No language servers for the extension: the user's own VS Code provides them.
- The agent is the CLI the user installed, run over ACP as Zed does, not a login of our own.

## Before publishing

- Add a licence. The repository is public without one.
- Ask Anthropic and OpenAI whether subscription use is allowed here. Anthropic's Claude Code legal
  page does not permit third-party apps to offer Claude.ai login or route requests through plan
  credentials, and does not settle an extension launching the user's own Claude Code. OpenAI's
  self-serve plan usage covers open-source and locally hosted apps; hosted ones use an interest form.

## Testing in real VS Code

Microsoft's `server-linux-x64-web` build runs headless under Playwright's Chromium: link
`apps/vscode` into its `--extensions-dir`, and preset `interviewpp.solutionsFolder` in
`data/Machine/settings.json`. VS Code retires a closed document only after about three minutes, so a
test of closing a file has to wait longer than that.
