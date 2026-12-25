# interview++

Practise coding interviews in your own editor. The tests run on your machine, and an AI interviewer
watches you work, asks questions and gives feedback, on the Claude or ChatGPT subscription you already
have. You can also practise without an interviewer.

## Start

1. For an interviewer, install [Claude Code](https://code.claude.com) or
   [Codex](https://developers.openai.com/codex) and sign in to it.
2. Open the Command Palette and run **interview++: Start practice**.
3. Sign in to [interview++](https://ipp.minip8.com) to get all the problems, or try the one that comes
   with the extension.

Write your solution in the file that opens. **Run samples** (`Ctrl+'`) and **Submit** (`Ctrl+Shift+'`) are
in the panel beside it and above the editor; on macOS, use `Cmd`.

## What you need

| | Linux and WSL | macOS | Windows |
|---|---|---|---|
| Every language | `python3` | `python3` | |
| Python | | | [Python](https://www.python.org) |
| C++ | `g++` 11 or later, or Clang | `xcode-select --install` | g++ from [MSYS2](https://www.msys2.org) |
| Java | a JDK, 17 or later | a JDK, 17 or later | a JDK, 17 or later |

The first C++ run prepares your compiler, which takes some seconds and about 160 MB of disk.

## Good to know

- **Your files are yours.** Solutions are saved in a folder you choose and are never overwritten or
  deleted.
- **It works offline** for problems you have opened, or saved with **Save problems for offline use**.
  The interviewer needs a connection. Solves made offline are sent later.
- **Interviews survive a reload.** Choose the same problem again to continue one you left.
- **Feedback is kept.** **Past interviews** opens your last 20 interviews.
- **Your code runs with your permissions.** Time, memory and processes are limited to stop accidents,
  but it is not a sandbox.

## What leaves your machine

- To Anthropic or OpenAI, through your own Claude Code or Codex: the problem, your code, your test
  results and the conversation.
- To interview++, only when you are signed in: the code you run and its result. Never the conversation.
  You can see and delete your runs on each problem's page, and disconnect the editor under **Editors**.

**Sign out and remove local data** removes everything the extension keeps, except your solutions.

interview++ is not affiliated with Anthropic or OpenAI.
