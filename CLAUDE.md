# interview++

Prep site for quant and software interviews: collaborative coding pads with an AI interviewer,
quant question banks, quizzes and games. Each package has its own `CLAUDE.md` with the rules for
working in it. `docs/ARCHITECTURE.md` holds the cross-cutting design and security model.

## Rules

- You may commit, push, open pull requests and merge them without asking. The owner confirmed on
  2026-12-24 that this includes merging to `main`, which deploys. Wait for the checks to pass, and keep to
  any order the pull request gives (such as "not before the extension is released").
- **Pushing to `main` deploys to production** (checks and image builds, then pull, migrate, seed, restart). Use a
  branch and pull request for anything not ready to go live.
- The judge host is not deployed by CI. Changes under `crates/`, `apps/judge` or `infra/sandbox`
  need the manual steps in `docs/DEPLOY.md` ("Updating").
- The machine has about 7 GB of RAM: `cargo -j 4`, `tsc --noEmit` rather than `next build`, one
  heavy build at a time.
- `packages/contracts` is the source of truth for every shape that crosses a boundary. Change a
  contract first, then both sides.
- Comments and docs say what the code cannot: a reason, a hazard, an outside constraint. Do not
  restate names, narrate changes or list what tests cover.
- Test invariants, authorization, leaks and races. Do not test wording, formatting or getters.

## Never

- Send server-only data to the browser: hidden tests, interviewer notes, reference solutions,
  harnesses, quiz answers before a response is recorded, quiz `hints` and `followUps` ever.
  Only a room's host may see notes and solutions, through the `host` routes.
  Exception: local practice (`apps/vscode`, `apps/companion`) has hidden tests, harnesses and
  interviewer notes, because it runs them on the user's machine. Never reference solutions.
- Return, log or put in an error a user's API key, or fall back to a provider key from the
  environment. Every model call runs on the key of the user it serves.
- Name a trading firm's test in a game, or a firm's own problem title in content.

## Commands

Setup is in `README.md`. The env file is `/.env`.

```sh
pnpm typecheck && pnpm lint && pnpm test      # what CI runs
pnpm format
pnpm --filter @ipp/api exec vitest run test/quiz.test.ts -t "part of the name"
pnpm --filter @ipp/web exec playwright test pad       # browser tests, not in CI
cargo test -j 4 && cargo clippy --all-targets -- -D warnings
```
