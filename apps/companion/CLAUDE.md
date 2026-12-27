# apps/companion

`packages/practice` in a browser window of its own, for editors that cannot show a panel (Zed).
On npm it is `interviewpp`. Status, publishing and what was decided: `docs/COMPANION.md`.

- **The server runs code, so any website or local user that could talk to it would own the machine.** It listens
  on 127.0.0.1 only, checks `Host` and `Origin`, and wants a key. The link has a code that works once, because
  command lines are visible to other users. The page itself is public and must hold nothing.
- The window may ask only what is in `ASKS` (`src/app.ts`), and gets of a problem what the panel gets.
- The code comes from disk, so tests and interviewer see what was saved, never what was typed since.
- Never overwrite a solution, nor Zed settings a folder has. Adding them to a folder is the user's choice.
- The account's token is in a file only the user can read: there is no keychain to be had from here.
- `src/window/shim.ts` stands in for VS Code around the panel. The panel's page stays the same from one interview
  to the next, so `init` has to clear whatever the last one left.
- Messages from `packages/practice` name VS Code's settings; `ours` in `shim.ts` translates them.
- Closing the window ends the program, after feedback that is being written. Interviews are kept.

`pnpm bundle`, then `node dist/main.js`. `pnpm run package && pnpm try-package` installs the package and solves
a problem in its window, in a home of its own; `CHROMIUM` names a browser if there is no Chrome.
