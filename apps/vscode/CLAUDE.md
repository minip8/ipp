# apps/vscode

VS Code extension: solo coding practice with the tests and the interviewer on the user's machine.
Signed out it has one bundled problem; signed in, the site's.

- The interviewer is `packages/interviewer`, unchanged. `src/session.ts` does the API's part in
  memory; `src/interviewer/acp-model.ts` is a `ModelClient` over ACP, one agent session per call.
- **An agent must stay only a model.** `src/interviewer/agents.ts` turns off its tools, the user's own
  instructions and saved history. The adapters are pinned; after bumping one, run
  `test/agents.test.ts` on a machine with both CLIs (`vscode.yml` does).
- Codex cannot leave out a global `AGENTS.md`, so it gets its own `CODEX_HOME` and its own login.
  Its `apply_patch` cannot be turned off: a tool call ends the turn, and permission is always refused.
- Never pass an API key from the environment to an agent: it would be billed instead of the plan.
- The interviewer is optional: with agent `none` there is no model at all, and everything else must work.
- What the panel gets of a hidden test before the user asks is its number and verdict: ids name the edge case.
- The runner limits accidents. It is not a sandbox: programs run with the user's permissions.
- `runner/python/launcher.py` repeats the top-level rule of `crates/judge-harness/src/python.rs`, and
  `run-tests.ts` the verdict rules of `apps/judge/src/runner.rs`. `cpp.ts` and `java.ts` repeat
  `cpp.rs` and `java.rs` without a parser. The drivers are the judge's own files (`scripts/drivers.ts`).
- C++ and Java drivers are built with the user's compiler and kept in `toolchain/` in global storage.
  Tests for a missing compiler are skipped, so check that both ran. What the drivers need outside the
  judge's containers is patched into the copies there, never into `infra/sandbox`.
- `.github/workflows/vscode.yml` tests on Linux, macOS and Windows, inside VS Code too;
  `deploy.yml` leaves these tests out. Limits come
  from `launcher.py` on Linux and macOS (which has no memory limit: the extension watches) and from a
  job in `launcher.cs` on Windows.
- `src/suggestions.ts` changes a setting of the user's own (`editor.inlineSuggest.enabled`) and must always give
  it back: what it was is on disk until then.
- `src/steps.ts` runs the questions of a start again after "Back": between them, do only what can be done twice.
- Never delete or overwrite a solution file. `src/solutions.ts` remembers which files are solutions; one
  that only has the right name is asked about.
- `src/site` talks to `/api/ext/*` and imports no `vscode`, so its tests run the real code. The token
  goes only to the site it was made for. Runs wait in an outbox per account until the site has them.
- State on disk is shared by every open window: write with `writeJson`, and re-read instead of caching.
- `apps/companion` imports the files here that do not import `vscode`: keep them so, and run its typecheck too.

- `pnpm run package` makes the file for the Marketplace, with nothing from `node_modules` outside
  `dist`.

`pnpm bundle`, then open this folder in VS Code and press F5. `pnpm try-interviewer claude` holds a
short real interview in the terminal, on your own subscription. Status and plan: `docs/VSCODE.md`.
