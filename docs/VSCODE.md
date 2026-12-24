# VS Code extension: status and plan

Solo coding practice in the user's own editor: tests and interviewer run on their machine, on their
own Claude or ChatGPT subscription. The website supplies problems and keeps history. Rooms, quant
and the website's own judge stay as they are. Rules for the code are in `apps/vscode/CLAUDE.md`.

## Status (2026-12-24)

Works on Linux, WSL, macOS and Windows, in Python, C++ (g++ 11 or later, or Clang) and Java (JDK 17
or later): sign in through the browser, pick any of the site's problems, practise with the interviewer, and see the runs and solves on the website. Interviews
survive a reload. Checked in real VS Code against a local copy of the site. A live ChatGPT interview
has not been confirmed: it needs its own login ("interview++: Sign in to the interviewer").

How the website side works:

- **Sign-in** is a device flow: the editor shows a code, the browser page shows the same one, the user
  approves and the editor collects a token. Nothing has to get from the browser back to the editor,
  which is what breaks over SSH and WSL. Users disconnect editors under "Editors" in the account menu.
- **Problems** are downloaded when opened, or by topic for offline use, and kept. All of them are under
  40 MB, so the planned 200 MB limit waits until there is something to limit.
- **Runs** go to `local_runs` with their code. The verdict is the user's word: there is no leaderboard.
  The conversation stays on the machine.
- **C++ and Java** compile with the user's tools. The first run builds the judge's driver, which takes
  some seconds and, for C++, about 160 MB. Java solutions get a folder each (`two-sum/Main.java`).
  Unlike the judge, a crash ends the run, and the user's `main` has to compile.
- A candidate in a live room is refused the room's problem. Like the quiz guard, a deterrent only.

## Next

Publishing, once the points under "Before publishing" are settled: create the publisher
`interview-plus-plus` on the Marketplace, then `pnpm run package` and upload the file. It is 1.6 MB and
is tested as installed, on macOS and Windows too.

Known gaps: nobody has used it by hand on macOS or Windows, where it is tested by CI only, without a
login; Windows does not limit the size of files a program writes; `pool-allocator` runs on Linux only,
which its tests assume; when the agent is signed out, the interviewer also posts its generic "connection hiccup"
line; an interview continued in two windows at once keeps only the last one's changes.

## Decided

- Hidden tests, harnesses and interviewer notes may reach the user's machine; solutions may not.
- No Copilot. No language servers for the extension: the user's own VS Code provides them.
- The agent is the CLI the user installed, run over ACP as Zed does, not a login of our own.

## Before publishing

- Ask Anthropic and OpenAI whether subscription use is allowed here. Anthropic's Claude Code legal
  page does not permit third-party apps to offer Claude.ai login or route requests through plan
  credentials, and does not settle an extension launching the user's own Claude Code. OpenAI's
  self-serve plan usage covers open-source and locally hosted apps; hosted ones use an interest form.
- Ask Anthropic whether the package may contain its Agent SDK, which the Claude adapter
  (`@agentclientprotocol/claude-agent-acp`) is built on. The SDK is "all rights reserved", not open
  source. If not, the adapter has to be fetched from npm on the user's machine.
- Hold one full interview by hand on macOS and on Windows, and one with ChatGPT.

## Testing in real VS Code

`pnpm run package && pnpm test-in-vscode` installs the package and runs the runner and the agents
inside a desktop VS Code; CI does so on macOS and Windows. The panel needs a browser:

Microsoft's `server-linux-x64-web` build runs headless under Playwright's Chromium: link
`apps/vscode` into its `--extensions-dir`, and preset `interviewpp.solutionsFolder` and
`interviewpp.site` in `data/Machine/settings.json` under `--server-data-dir` (without `site` it talks to
production). Trust the folder first, or the extension does not load. This build keeps secrets in memory,
so reloading the page signs out. VS Code retires a closed document only after about three minutes, so a
test of closing a file has to wait longer than that.
