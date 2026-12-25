# Brief for every implementation agent

You resolve a set of GitHub issues of interview++ (repo minip8/ipp). Several agents work at the same time in
separate git worktrees. Work ONLY in the worktree named in your prompt: use absolute paths into it, never edit
`/home/matt/Documents/code/ipp` itself. If this file or the issue files vanish (the folder can be cleared), there
is a copy in `/home/matt/Documents/code/ipp/.claude/worktrees/.shared/`.

## Read first
- The root `CLAUDE.md` and the `CLAUDE.md` of each package you touch. Their rules bind you, above all the
  "Never" list (server-only data, API keys, naming firms) and the comment and test style.
- Your issues, whole, evidence included: `/tmp/claude-1000/s/314327088912/scratchpad/issues/<number>.md`
  (or `gh issue view <number>`). They were written against commit 2b4547d; line numbers have moved and parts may
  be fixed already. Check the current code before changing it. If something is already fixed, say so.

## How to resolve an issue
- Follow the issue's Suggestion, including its "Leave out" list. Take the smallest version that really solves the
  stated problem; do not gold-plate. Where the issue offers options, take the one it calls best if it is
  reasonable in size, else the smallest honest one, and say which in the PR.
- Do every numbered part of a grouped issue. If you cannot finish a part, do not claim it: write "Part of #N"
  instead of "Closes #N" and say what is left.
- Reuse the existing components, helpers and patterns. Put shared rules in `packages/contracts`, contract first.
- Stored JSON and API responses must stay compatible: old rows, browser tabs still running the previous build,
  and the released VS Code extension 0.1.1 against `/api/ext/*`.
- Do not change `crates/`, `apps/judge` or `infra/sandbox` (deployed by hand). Do not add a dependency unless
  there is no sensible way without it, and name it in your report.
- Keep out of files that belong to other agents' areas where you can. Where you must touch a shared file
  (`globals.css`, `components/ui`, `workspace.tsx`, contracts index), keep the edit small and local.
- User-visible text: plain, short, British spelling as the site has it, no em dashes. Never guess a pronoun.

## Shared machine: 7 GB of RAM, 12 cores
- Two locks shared by all agents, in `/tmp/claude-1000/s/314327088912/scratchpad/`:
  - `heavy <command>`: ONE slot. For what takes much memory: type-checking apps/web or the whole repo, Playwright,
    `next`, bundling the extension, its in-editor test, C++ or Java driver builds.
  - `light <command>`: THREE slots. For vitest on named files or one package, type-checking a small package, lint,
    pnpm install.
  Every such command goes through one of them. They wait for their turn, so give a timeout of 600000 ms or run them
  in the background. Never hold a slot with a server you leave running, and never go round the locks.
- Keep commands quick without checking less. Run every check you normally would, just as often, but split slow ones
  into parts that do not depend on each other and start the parts together in one message, as parallel tool calls:
  test files in two groups, lint beside tests, type-checks of separate packages. Narrow a run to the files that
  matter while you iterate, then run the full set of affected files once before pushing.
- A script you write to check or measure something should end within about a minute, unless a reliable answer needs
  longer.
- Before deleting anything you did not create, look at what it holds; if in doubt leave it and report it.
- API tests: always set your own databases, given in your prompt, on the same command line, for example
  `API_TEST_DATABASE_URL=postgres://ipp:ipp@127.0.0.1:5432/ipp_test_<lane>_a API_TEST_REDIS_URL=redis://127.0.0.1:6379/<n>`.
  You have two pairs (`_a` with your first Redis number, `_b` with your second), so two groups of files can run at
  once; the same pair must never be used by two runs at once. For packages/db:
  `DB_TEST_DATABASE_URL=postgres://ipp:ipp@127.0.0.1:5432/ipp_test_db_<lane>`. Tests truncate: never point anything
  at the dev database `ipp`, and do not migrate or seed it.
- Run the tests that concern your change, not whole suites; CI runs those. Type-check the packages you touched and
  run `pnpm lint` before pushing.
- Stop only processes you started. After a browser run, check that nothing of yours still listens on 3100.
- A database change: edit `packages/db/src/schema.ts` and run the generate command from `packages/db/CLAUDE.md`.
  Other branches add migrations too, so yours may be generated again at merge time: say so in the PR. Never
  hand-edit `drizzle/`. One migration per PR.

## Tests
Test invariants, authorization, leaks and races; pure logic in `logic.ts` tests. No tests of wording or formatting.
For anything with a visible effect, look at it: extend or run the nearest Playwright spec, or take a screenshot on
desktop and at 390 px wide and Read the picture. An endpoint a spec uses must be in `e2e/mock-api.ts`.

## Browser tests: quick, with nothing left out
- Playwright uses fixed ports: only under `heavy`, one server at a time.
- A filter matches the whole path, and your worktree's folder has a name too: `playwright test quiz` in
  worktrees/quiz runs EVERY spec. Name files, as `e2e/quiz.spec.ts`.
- The API mock belongs to each page, so one dev server can serve several workers. Give specs that open no pad
  `--workers=3 --fully-parallel`. Keep the default single worker for those that may share a document on the collab
  server: ai-key, csp, language-server, pad, quant-room, quant-round, recovery, rooms, scrollbars, staged-interview,
  tracks. Never more than 3 workers, never a second server.
- A test that fails with 3 workers is run again alone before you judge it, and you say so if only the parallel run
  fails.
- Few, short holds of the lock: no exploring or screenshots by hand while holding it for minutes.

## Git and the pull request
- You are on a branch already. One commit per issue where practical, message as in `git log`, ending with:
  `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`
- Commit and push finished parts as you go, so that nothing is lost if you are stopped.
- Before opening the PR read your whole diff once as a hostile reviewer (authorization, guests, rooms' host-only
  data, races, old rows, offline, ended pads) and fix what you find.
- Rebase on the base your prompt names (else `origin/main`), push, then `gh pr create` with that base. The body has:
  one bullet per issue saying what changed in behaviour and any choice you made, "Closes #N" for each finished issue
  (one per line so that GitHub links them), what you checked and how, and anything risky. It ends with:
  `🤖 Generated with [Claude Code](https://claude.com/claude-code)`
- Never write a bare `@name` in a PR. No personal details of the owner anywhere.
- Wait for the PR's checks (`gh pr checks <n> --watch`, in the background) and fix failures.
- Do NOT merge, push to `main`, deploy, publish the extension, close issues, or start further agents.

## Your final message
It goes to the coordinator, not a person. Keep it under 400 words: PR number and check status; per issue: done /
partial (what is left) / already fixed / needs the owner (what); migration yes or no; new dependency or env
variable; the two or three places in the diff that most deserve a second look; what you did not verify. Report
failures plainly.
