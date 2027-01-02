# VS Code extension: status and plan

Solo coding practice in the user's own editor: tests and interviewer run on their machine, on their
own Claude or ChatGPT subscription. The website supplies problems and keeps history. Rooms, quant
and the website's own judge stay as they are. Rules for the code are in `apps/vscode/CLAUDE.md`
and `packages/practice/CLAUDE.md`.

## Status (2026-12-24)

Works on Linux, WSL, macOS and Windows, in Python, C++ (g++ 11 or later, or Clang) and Java (JDK 17
or later): sign in through the browser, pick any of the site's problems, practise with the interviewer, and see the runs and solves on the website. Interviews
survive a reload, and the last 20 can be opened again. Neither agent is needed to solve problems alone. Checked in real VS Code against a local copy of the site. A live ChatGPT interview
has not been confirmed: it needs its own login ("interview++: Sign in to the interviewer").

How the website side works:

- **Sign-in** is a device flow: the editor shows a code, the browser page shows the same one, the user
  approves and the editor collects a token. Nothing has to get from the browser back to the editor,
  which is what breaks over SSH and WSL. Users disconnect editors under "Editors" in the account menu.
- **Problems** are downloaded when opened, or by topic for offline use, and kept. All of them are under
  40 MB, so the planned 200 MB limit waits until there is something to limit.
- **Runs** go to `local_runs` with their code. The verdict is the user's word: there is no leaderboard.
  The conversation stays on the machine.
- **From a website attempt**: when the user has changed code in a solo pad, starting that problem offers it in a
  new file. The other way is "Continue here" on a run on the website. Nothing is kept in step after that.
- **C++ and Java** compile with the user's tools. The first run builds the judge's driver, which takes
  some seconds and, for C++, about 160 MB. Java solutions get a folder each (`two-sum/Main.java`).
  Unlike the judge, a crash ends the run, and the user's `main` has to compile.
- **Custom tests** run on the machine only: the website keeps runs of a problem's own tests.
- **Signed out**, the runs of the open interview wait in memory for whoever signs in, and are forgotten when
  it is closed.
- **Links** (`<scheme>://minip8.interview-plus-plus-vscode/problem/<slug>`, from 0.1.1) go through the same
  choices as the list. Any website can open one, so signing in and leaving an open interview are asked first.
- A candidate in a live room is refused the room's problem. Like the quiz guard, a deterrent only.

## Next

Publishing is one button: `release-extension` under Actions, or `gh workflow run release-extension.yml`.

1. In a pull request, raise `version` in `apps/vscode/package.json` and give the changelog's first heading
   the same number. Merging it publishes nothing.
2. Run the workflow on `main`. It tests on Linux, macOS and Windows, publishes the package it tested to the
   Marketplace and [Open VSX](https://open-vsx.org/extension/minip8/interview-plus-plus-vscode) (which
   Antigravity, Cursor and the other editors made from VS Code install from), then makes the tag
   `vscode-v<version>` and a release with the changelog. If one store fails, choose "Re-run failed jobs".

A published version cannot be replaced, only followed by another. Neither store needs a token: each has a
trusted publisher, set once by hand, for repository `minip8/ipp` and workflow `release-extension.yml`, at the
[Marketplace](https://marketplace.visualstudio.com/manage/publishers/minip8) ("Trusted Publishing") and at
[Open VSX](https://open-vsx.org/user-settings/trusted-publishers). No environment is set in either.

Release 0.1.1 before the website's "Open in VS Code" button: 0.1.0 ignores its links.

Known gaps: links are tested in VS Code on the desktop only, not in WSL or over SSH, nor in Antigravity or
Cursor; nobody has used it by hand on macOS or Windows, where it is tested by CI only, without a
login; Windows does not limit the size of files a program writes; a few C++ problems about memory are not offered on Windows or macOS (`NOT_ON` in `packages/practice/src/languages.ts`),
which its tests assume; how each agent words a used-up limit has not been seen, only guessed at in
`trouble.ts`; an interview continued in two windows at once keeps only the last one's changes.

## Decided

- Hidden tests, harnesses and interviewer notes may reach the user's machine; solutions may not.
- No Copilot. No language servers for the extension: the user's own VS Code provides them.
- The package contains Anthropic's Agent SDK, which the Claude adapter is built on. It is not open source;
  the owner confirmed on 2026-12-24 that it may be included.
- It runs on people's own Claude and ChatGPT subscriptions; the owner confirmed on 2026-12-24 that both
  may ship.
- Antigravity is not an interviewer. `agy acp` exists since 1.5.0, but Google's
  [terms](https://antigravity.google/terms), read on 2026-12-24, allow a UI over ACP and forbid use "as a
  raw model proxy for an external agent loop", which is how the interviewer uses an agent. The penalty is
  suspension of the user's Antigravity access.
- The agent is the CLI the user installed, run over ACP as Zed does, not a login of our own.

## Before publishing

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
