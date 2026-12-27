# interview++ beside your editor

Practise coding interviews in [Zed](https://zed.dev), or in any other editor. The problem, the tests and the
interviewer are in a window beside it. The tests run on your machine, and the interviewer works on the Claude or
ChatGPT subscription you already have. You can also practise without one.

![The problem, a test run and the conversation with the interviewer](https://github.com/minip8/ipp/raw/HEAD/apps/companion/media/interview.png)

For VS Code, Cursor and Antigravity there is [an extension](https://marketplace.visualstudio.com/items?itemName=minip8.interview-plus-plus-vscode).

## Start

```sh
npx interviewpp@latest
```

A window opens. Sign in to [interview++](https://ipp.minip8.com) to get all the problems, or try the one that needs
no account. When you start, your solution opens in Zed; put the two side by side. To go straight to a problem, add its
name on the website:

```sh
npx interviewpp@latest two-sum
```

**The tests and the interviewer see your code when it is saved.** To have Zed save as you type, add this to your
Zed settings:

```json
"autosave": { "after_delay": { "milliseconds": 1000 } }
```

With another editor, open the solution yourself: the window says where it is.

## What you need

- [Node.js](https://nodejs.org) 22 or later.
- For an interviewer, [Claude Code](https://code.claude.com) or [Codex](https://developers.openai.com/codex).
- Chrome, Edge, Brave or Chromium, for a window of its own. Otherwise it opens as a page in your browser.

| | Linux and WSL | macOS | Windows |
|---|---|---|---|
| Every language | `python3`, 3.9 or later | `python3`, 3.9 or later | |
| Python | | | [Python](https://www.python.org), 3.9 or later |
| C++ | `g++` 11 or later, or Clang | `xcode-select --install` | g++ from [MSYS2](https://www.msys2.org) |
| Java | a JDK, 17 or later | a JDK, 17 or later | a JDK, 17 or later |

The first C++ run prepares your compiler, which takes some seconds and about 160 MB of disk.

## Good to know

- **Your files are yours.** Solutions are saved in a folder you choose and are never overwritten or deleted.
- **Zed's AI suggestions** can be turned off in that folder. They stay off only there, once you have trusted the
  folder in Zed. Settings the folder already has are not touched.
- **Closing the window** or pressing `Ctrl+C` stops it. Interviews are kept, and can be continued.
- **Your code runs with your permissions.** Time, memory and processes are limited to stop accidents, but it is
  not a sandbox.
- **Settings** has the language, the interviewer and its style, a time limit, and the paths of your tools.

## What leaves your machine

- To Anthropic or OpenAI, through your own Claude Code or Codex: the problem, your code, your test results and the
  conversation.
- To interview++, only when you are signed in: the code you run and its result. Never the conversation. You can see
  and delete your runs on each problem's page, and disconnect under **Editors**.

What it keeps is in `~/.local/share/interviewpp` on Linux, `~/Library/Application Support/interviewpp` on macOS and
`%LOCALAPPDATA%\interviewpp` on Windows. Sign out before you delete it.

interview++ is not affiliated with Zed, Anthropic or OpenAI.
