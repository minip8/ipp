# apps/companion

The VS Code extension's panel in a browser window of its own, for editors that cannot show one (Zed).
A first version, to judge the feel: one bundled problem, no website account, not published.

- The panel, runner, session and agents are `apps/vscode`'s, imported by path. Nothing imported from there may
  import `vscode`. `src/interview.ts` repeats what `practice.ts` does around them: if this
  goes further, move the common part to a package instead of growing both.
- **The server runs code, so any website or local user that could talk to it would own the machine.** It listens
  on 127.0.0.1 only, checks `Host` and `Origin`, and wants a key. The link has a code that works once, because
  command lines are visible to other users. The page itself is public and must hold nothing.
- The code comes from disk, so tests and interviewer see what was saved, never what was typed since.
- Never overwrite a solution, and write `.zed/` only into a folder that was made here.
- Closing the window ends the program. The interview is kept and continued at the next start.

`pnpm bundle`, then `node dist/main.js --help`.
