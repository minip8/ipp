# apps/vscode

VS Code extension: solo coding practice with the tests and the interviewer on the user's machine.
Signed out it has one bundled problem; signed in, the site's. The interview, the runner, the agents and the
website's client are `packages/practice`, with rules of their own; here is what VS Code needs around them.

- `.github/workflows/vscode.yml` tests on Linux, macOS and Windows, inside VS Code too;
  `deploy.yml` leaves these tests out.
- `src/suggestions.ts` changes a setting of the user's own (`editor.inlineSuggest.enabled`) and must always give
  it back: what it was is on disk until then.
- `src/steps.ts` runs the questions of a start again after "Back": between them, do only what can be done twice.
- State on disk is shared by every open window: write with `writeJson`, and re-read instead of caching.
- `pnpm run package` makes the file for the Marketplace, with nothing from `node_modules` outside
  `dist`.

`pnpm bundle`, then open this folder in VS Code and press F5. Status and plan: `docs/VSCODE.md`.
