# interview++

Practise coding interviews in your own editor. The tests run on your machine, and an AI interviewer
watches you work, asks questions and gives feedback, on the Claude or ChatGPT subscription you already
have. You can also practise without an interviewer.

![The solution on the left; the problem, the tests and the conversation beside it](media/panel.png)

![The written feedback at the end of an interview](media/feedback.png)

The interviewer's words in these pictures are examples.

## Start

VS Code shows these steps under **Get started with interview++** after installing. The interview++ view in the
activity bar has your unfinished interviews and the problems by topic.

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
| Every language | `python3`, 3.9 or later | `python3`, 3.9 or later | |
| Python | | | [Python](https://www.python.org), 3.9 or later |
| C++ | `g++` 11 or later, or Clang | `xcode-select --install` | g++ from [MSYS2](https://www.msys2.org) |
| Java | a JDK, 17 or later | a JDK, 17 or later | a JDK, 17 or later |

The first C++ run prepares your compiler, which takes some seconds and about 160 MB of disk.

Your solutions run on your own Python, compiler or JDK. Newer syntax than yours knows may work on the website
and fail here.

**The folder has to be trusted.** interview++ runs the code you write, so in Restricted Mode it is off and its
commands are missing. Run **Workspaces: Manage Workspace Trust** to change that.

## Commands

All of them are in the Command Palette, under **interview++**.

| | |
|---|---|
| **Start practice** | Goes back to the open interview, or starts one |
| **Choose another problem** | |
| **Start this problem over in a new file** | With the same language and interviewer |
| **Past interviews** | Your last 20, with their feedback |
| **Back to the interview** | Shows the panel and your solution. The status bar does the same |
| **Run samples**, **Submit**, **Stop the run** | Submit also runs the hidden tests |
| **Talk to the interviewer** | |
| **Stop everything** | Closes the interview. You can continue it later |
| **Sign in to the interviewer** | Signs in to Claude Code or Codex |
| **Sign in to the website**, **Sign out of the website** | |
| **Save problems for offline use** | |
| **Refresh the problems** | |
| **Clear cache** | Removes downloaded problems and prepared compilers |
| **Sign out and remove local data** | |

## Settings

| `interviewpp.` | |
|---|---|
| `language`, `interviewer.agent` | Use the same one each time instead of being asked |
| `interviewer.style` | `supportive`, `neutral` or `tough` |
| `interviewer.proactivity` | How often the interviewer speaks of its own accord |
| `durationMinutes` | A time limit for new interviews. 0 for none |
| `inlineSuggestions` | Turn suggestions such as Copilot's off while you practise |
| `solutionsFolder` | Where solutions are saved |
| `pythonPath`, `cppCompiler`, `javaHome` | Your tools, if they are not found |
| `claudePath`, `codexPath` | Claude Code and Codex, if they are not found |
| `site` | The website your account is on |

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
