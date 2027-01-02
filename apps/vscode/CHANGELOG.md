# Changelog

## 0.2.1

- Problems with real threads work. On Linux and WSL nearly all of them failed with "can't start new thread" or ended
  early, and in Python on Windows too.
- On macOS and Windows a solution with threads has more time, because waking a thread takes longer there.
- Five C++ problems about memory are not offered on Windows, and two of them not on macOS: their tests need Linux.

## 0.2.0

- **No interviewer**: solve problems on your own, without Claude Code or Codex.
- **Past interviews** opens your last 20 interviews, with their feedback. It can still be written for one
  you closed too early, and copied as Markdown.
- A view in the activity bar, a walkthrough, and the open interview in the status bar.
- The list of problems opens at once and finds several words together, such as "medium graph". It can be narrowed
  to unsolved ones, a difficulty or a topic, and marks what works offline. Topics are hidden unless you show them.
- Settings for the language and interviewer to use every time, and a way back while choosing.
- **Start from your website attempt**: the code you began on the website, in a new file here.
- **Custom tests**: run your solution on input of your own.
- Compile errors are marked in the editor, and places in your solution are links.
- Interviewer style, how often it speaks, and a **time limit**, with a clock in the panel.
- Offers to turn inline suggestions, such as Copilot's, off while you practise.
- Samples, signature and limits below the problem, and parts of the panel that can be resized.
- The panel works better with the keyboard and with screen readers.
- Signing in to the website: open the page again or copy its link while waiting.
- Commands, shortcuts and editor buttons for **Run samples** and **Submit**.
- Failed samples show their input. Hidden tests are numbered, and shown one at a time.
- What is missing on your machine is said before the interview starts, with a way to install it.
- When the interviewer cannot answer, you can try again or go on with the other one.
- Ending an interview is asked first.
- Runs made before you sign in are saved once you do.
- The panel can be read in light and high contrast themes.

## 0.1.1

**Open in VS Code** on a problem's page on the website now opens that problem here.

## 0.1.0

First version: Python, C++ and Java on Linux, WSL, macOS and Windows, an interviewer on your own
Claude or ChatGPT subscription, and solves saved to your interview++ account.
