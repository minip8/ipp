# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

interview++ is a prep site for quant and software interviews: collaborative coding pads (C++,
Python, Java) with an AI interviewer that speaks up on its own, quant question banks (numeric
answers, multiple choice, and open questions the interviewer asks and talks through in an
interview) and fundamentals quizzes for developers. A header switch splits the site into a Software track and a Quant track,
each with the same three tabs: Interviews, Practice and Roadmap.
`docs/ARCHITECTURE.md` is the design and security reference; `docs/DEPLOY.md` covers production.

## Git and deploys

You may commit, push, open pull requests and merge them without asking first.

Pushing to `main` deploys to production: `.github/workflows/deploy.yml` runs typecheck, lint and
tests on every push and pull request, and a push to `main` that passes is then deployed to the
live app host (build, **migrate**, seed, restart). So anything merged or pushed to `main` should
be ready to go live; use a branch and pull request for work that is not. The judge host is never
deployed by the workflow; changes under `crates/`, `apps/judge` or `infra/sandbox` need the
manual steps in `docs/DEPLOY.md` ("Updating").

## Commands

Needs Node 22+, pnpm, Docker and a Rust toolchain. Postgres and Redis run in Docker
(`pnpm infra:up`); the env file is `/.env` at the repo root (`cp .env.example .env`).

```sh
pnpm install
pnpm infra:up && pnpm db:migrate && pnpm db:seed   # seed is idempotent; it loads packages/content

# Run the stack (three processes)
pnpm --filter @ipp/api dev                                              # :4000
SANDBOX_RUNTIME=runc JUDGE_ALLOW_INSECURE_RUNTIME=1 target/release/judge  # after infra/sandbox/build.sh && cargo build --release -j 4
pnpm --filter @ipp/web dev                                              # :3000

# Checks (what CI runs)
pnpm typecheck && pnpm lint && pnpm test
pnpm format                                    # biome check --write

# One package / file / test
pnpm --filter @ipp/api test
pnpm --filter @ipp/api exec vitest run test/quiz.test.ts -t "part of the test name"
pnpm --filter @ipp/web exec playwright test library -g "categories"      # browser tests

# Rust
cargo test -j 4 && cargo clippy --all-targets -- -D warnings
cargo test -p ipp-judge-contracts -j 4         # crate names carry an ipp- prefix

# Content and database
pnpm --filter @ipp/content check               # validates problems/quiz; Python references reproduce the tests,
                                               # and every quant numeric answer is recomputed
pnpm --filter @ipp/content exec tsx scripts/judge-all.ts   # every reference solution through the real judge
pnpm --filter @ipp/db generate --name <what_changed>       # after editing packages/db/src/schema.ts
```

The machine is small (about 7 GB RAM): build Rust with `-j 4`, prefer `tsc --noEmit` and tests
over `next build`, and do not run several heavy builds at once.

### Test infrastructure

- **API and db tests use the real Postgres and Redis**, not mocks. They create and migrate their
  own databases: `API_TEST_DATABASE_URL` (default `…/ipp_test`), `API_TEST_REDIS_URL` (default
  Redis DB 15), `DB_TEST_DATABASE_URL` (default `…/ipp_test_db`). API test setup truncates its
  database, so two runs at once must be given different URLs. Never point tests at the dev
  database `ipp`.
- **Browser tests (`apps/web/e2e`) run against a mock of the API**, `e2e/mock-api.ts`, built from
  fixtures in `e2e/fixtures*.ts`. A feature that adds or changes an endpoint must be mirrored
  there or its spec cannot pass. Playwright starts `next dev` on fixed ports (3100, plus 4100 for
  a real collab server) and reuses a server that is already listening, so only one run at a time
  and never from two checkouts.
- `SCREENS=1 pnpm --filter @ipp/web exec playwright test screens` writes light/dark screenshots at
  1440 and 390 px to `apps/web/e2e/.screens/` (`ONLY=dashboard,new` and `SCREEN_WIDTHS=1440`
  narrow it). Use it to look at UI changes.
- `test:e2e:real` and `packages/interviewer/scripts/simulate.ts` hit the running stack and a live
  model; they are not part of the normal checks. `simulate.ts --quant` plays a quant round against
  a live model: run it after changing `packages/interviewer/src/quant/` (the prompt's behaviour is
  the one thing the tests, which script the model, cannot show).
- `apps/api/test/quant-round-real.test.ts` runs the real interviewer against the real API, database
  and socket with only the model scripted; it is where a mismatch between the two halves of a
  quant round shows up.

## Architecture

```
browser ── /api/* (Next rewrite, same origin, cookie session) ──▶ apps/api (Hono)
   ├─ WS /ws/pads/:id   JSON events (runs, chat, interviewer)        │  Postgres (Drizzle)
   └─ WS /collab        Yjs via Hocuspocus (the editor document)     │  Redis
                                                                     ▼
                     judge:jobs stream ─▶ apps/judge (Rust) ─▶ judge:results stream
                                            one sandboxed container per run (gVisor, no network)
```

- **`packages/contracts`** (Zod) is the source of truth for every shape that crosses a boundary:
  HTTP bodies, WebSocket events, the judge queue protocol, content formats. The web client parses
  every response with these schemas (`apps/web/src/lib/api.ts`), and JSON fixtures in
  `packages/contracts/fixtures` are also read by the Rust crates. Change a contract first, then
  both sides.
- **Internal packages export TypeScript source**; there is no build step (`tsx` for the API,
  `transpilePackages` in Next). `@ipp/db/orm` re-exports the Drizzle helpers the API uses.
- **`apps/api`** owns auth (Better Auth), authorization, rate limits, both WebSocket endpoints and
  the live Yjs document. It is assumed to be a single instance: pad rooms, the collab documents
  and interviewer state are in memory. Routes are thin (`src/routes`), shaping for the browser is
  in `src/views.ts`.
- **Server-only data never reaches the browser**: hidden tests, interviewer notes, reference
  solutions, quiz answers and explanations before a response is recorded, and quiz `hints` and
  `followUps` ever. Runs are stored
  unredacted and passed through `src/runs/redact.ts` on the way out; the interviewer gets the
  unredacted version.
- **Running code**: the API inserts a run, queues a self-contained job on a Redis stream and
  consumes the result stream; the judge extracts the candidate's class, generates a driver,
  compiles and runs it in a container, and compares outputs itself (expected values never enter
  the sandbox). The judge talks only to Redis and Docker: no database, no secrets.
- **`packages/interviewer`** decides when to speak and what to say; the API (`src/interviewer/host.ts`)
  feeds it triggers (`session_started`, `code_changed`, `run_finished`, `tick`, …) and does all
  I/O for it through `InterviewerDeps` (`src/types.ts`). Model calls go through the `ModelClient`
  seam: `src/model.ts` (Anthropic) and `src/openai-compat.ts` (OpenAI, Gemini, OpenRouter), with
  one table entry per provider in `src/providers.ts`. Tests use fakes and an injected `fetch`.
- **Bring your own key** (ARCHITECTURE §7): every model call runs on the key of the user it
  serves; there is no operator key and the server must never fall back to a provider key from its
  environment. Keys live only in Redis, encrypted, with a sliding expiry
  (`apps/api/src/ai/keys.ts`); they are never returned, logged or put in an error message, and
  provider base URLs are fixed server-side. A pad runs on its owner's key and optionally a model
  chosen per interview (`InterviewerSettings.model`); a refused model falls back to the provider
  default without discarding the key. A user may replace the server's daily AI limits with their
  own by estimated cost, tokens or messages (`ai_limits`, `apps/api/src/ai/limits.ts`; prices in
  `packages/interviewer/src/pricing.ts`, an estimate from list prices, never the bill).
- **Interview rooms** (ARCHITECTURE §4.1): a pad of kind `room` is hosted by its owner, who
  interviews whoever joins by the invite link; a candidate needs only a name (a guest user,
  created only by `POST /api/pads/join-guest`). Guests may use the pads they are members of and
  nothing else: a new route that is not about a pad takes `requireAccount`, not `requireUser`.
  A room has no AI in the conversation and may have no problem (`problemSlug` null), and
  host-only data (interviewer notes, reference solutions, `host_notes`, the AI review, the
  report) must never be put in `PadDetail`, the shared Yjs document or a broadcast event. A
  **quant room** (ARCHITECTURE §8.4: `POST /api/pads` with `kind: 'room', format: 'quant'`, no
  key needed) interviews on questions of the bank: its round is `mode: 'hosted'`, moved only by
  the host's steps (`QuantHostStep`, the `…/host/round/*` routes, `apps/api/src/quant/room.ts`),
  with no clock and never recorded as anyone's quiz answer. Its host-only data (solutions, hint
  ladders, follow-ups, verdicts, the queue) goes out only through `GET …/host` and
  `…/host/round/*` behind `roomForHost`; a candidate gets `publicRound` (no total, no budgets),
  and while the room is active the quiz routes that reveal answers refuse them
  (`refuseDuringQuantInterview`, 409 `in_quant_interview`: a deterrent, not a control).
- **Staged interviews** (ARCHITECTURE §4.2, `packages/contracts/src/interview.ts`): a mock
  interview in several stages (`coding`, `questions` on chosen quiz topics of either home, `game`),
  built from a preset or from nothing on the Interviews tab. The interview (`interviews`) is only
  a parent record: each stage is an ordinary practice pad (`pads.interview_id`, `stage_index`)
  created when the stage starts and never before, so nothing of a later stage exists to leak, and
  each has its own clock. `POST /api/interviews/:id/next` ends the stage being left and starts the
  next behind a compare-and-swap on `current`; the last stage's pad ending ends the interview; a
  stage's pad is deleted only with its interview (409 `in_interview`). A round assembled from
  topics has no `path` and carries a `QuantSubject` (`quant`, `technical`, `mixed`) that chooses
  the interviewer's frame; never assume an AI round has a path. An interview is listed on the
  track it was built in (`interviews.track`), and its pads are never listed on their own. All
  routes take `requireAccount` and are the owner's alone. A plan can be saved under a name
  (`interview_templates`, `/api/interview-templates`): only a named plan, unique per user and
  track, checked against the content when an interview is started from it and not when saved.
  In the builder the selection and the custom draft are separate state: nothing but the user's
  own edit, confirmed when it would lose work, replaces a draft.
- **The mental math drill** (ARCHITECTURE §8.1) is generated and marked in the browser; the API
  only stores finished runs (`drill_runs`, `POST`/`GET /api/drill/runs`) after the contract's
  consistency checks, computing totals, score and `finishedAt` itself. Bests count full-mix runs only.
- **Assessment games** (ARCHITECTURE §8.5, the Games view of Quant's Practice,
  `/quant/practice?view=games`, which also lists the drill): short cognitive and speed
  games like those of trading firms' online assessments, called **minigames** in the code
  (`QuantGame` is the market-making game, a different thing). Like the drill they are generated
  and marked in the browser and the API only stores finished runs (`minigame_runs`,
  `/api/minigames…`), but they share one framework: a game's spec in
  `packages/contracts/src/minigame/<game>.ts` (modes, the schema of what a run reports, a
  `check`, the `score`) and its module in `apps/web/src/features/minigames/<game>/` (pure
  `logic.ts`, and `game.tsx` exporting `Play`, `Review`, `summarize`, `rules`), around which
  `features/minigames/shell/` does everything else. The score is always computed from the
  result by `minigameScore`, never sent. A new game touches only its two files' directories,
  `MINIGAMES`, the contract index and `shell/registry.ts`. Its browser spec must pause the clock
  (`e2e/minigame-helpers.ts`: `begin`, `finished`). Generic names only: no firm's test is named.
- **Quant rounds** (ARCHITECTURE §8.2): a practice pad of `format: 'quant'` (`POST /api/pads/quant`)
  has no problem, code or runs; the AI interviewer asks quant-track questions one by one while the
  candidate works on the scratchpad. The round's state (`quant_rounds`) is server-only and changes
  only through the pure `advanceRound` in contracts, applied by `apps/api/src/quant/round.ts` behind
  a compare-and-swap on its version. A stored state without `mode` is an AI round (`quantMode`);
  a quant room's is `hosted` (§8.4), and each refuses the other's steps (`wrong_mode`). The
  browser gets `publicRound` (`PadDetail.round`,
  `round.updated`), and question ids, answers, verdicts, hints and later questions reach it only in
  the report after the pad ended (hint and follow-up text never). Assembly is
  `apps/api/src/quant/assemble.ts`; the interviewer's side is `packages/interviewer/src/quant/`
  (one structured turn per message, the books and the clock kept in code); the web's is
  `apps/web/src/features/quant-pad/`, loaded only for a quant pad. A route or event that assumes code or a problem must refuse a
  quant pad, a quant room included (409 `wrong_format`). A slot may hold a market-making game (ARCHITECTURE §8.3,
  `packages/contracts/src/quant-game.ts`): its hidden values, quotes, position and P&L live in the
  round's state and change only through `advanceRound`; a stored trade names the interviewer's
  side, everything shown names the candidate's, and the browser gets `gameView` only (never a
  hidden value or the fair value). A trader round has one in its second slot
  (`includeGame` overrides); the candidate quotes through `POST /api/pads/:id/round/quote`, posted
  as their chat message and handed to the interviewer as one, a refusal being 409 with the
  round's reason as the code; every step's game entries become `game` timeline events. The
  interviewer reads a game's slot as a `kind: 'game'` entry of `QuantContext.questions` (content
  and `gameBooks`), whose books, counterparty notes and explanation stay out of every prompt
  until it can make moves.
- **Site tracks** (`packages/contracts/src/track.ts`): the header switch chooses a `Track`
  (`software` or `quant`), remembered on `user.track` (null until chosen; `GET /api/me`,
  `PUT /api/me/track`, accounts only) and set by the switch or by arriving on a track page. The
  pages are `/{track}/interviews`, `/{track}/practice` and `/{track}/roadmap`
  (`apps/web/src/lib/track.ts` has every href and the redirects from the old `/dashboard`, `/new`,
  `/quiz` and `/quant`); `/dashboard` stays as the app's home and asks an account with no track
  which one it wants. A pad, its report, a quiz and a question bank keep track-free URLs.
  Everything on a track page is scoped to it: pads by `padTrack` (their format), topics by
  `topicInTrack`. A quiz topic's `track` (`fundamentals` or `quant`) is its home, not the site
  track: it decides the content rules and what a quant round draws from, and `also` lists the
  other site tracks the topic shows in. Scope with the helpers, never by comparing `track`, and do
  not group or head anything by track inside a page: the switch replaces that.
- **`apps/web`** is UI only. Read `apps/web/AGENTS.md` first: this Next.js version differs from
  older ones, and the relevant guide under `apps/web/node_modules/next/dist/docs/` should be read
  before writing Next-specific code. Features live in `src/features/<name>/`, with pure logic in
  a `logic.ts` beside the components and unit-tested there; shared primitives are in
  `src/components/ui`. Pages carry a per-request CSP nonce (`src/proxy.ts`, `src/lib/csp.ts`).

## Content

- A coding problem is a directory under `packages/content/problems/<slug>/` (`two-sum` shows the
  shape): `problem.yaml`, `statement.md`, `notes.md` (interviewer-only), `tests.json`, and
  reference solutions (C++ and Python required unless `languages:` restricts the problem). A
  problem may add `starter.<ext>` and a server-only `harness.<ext>` appended to the candidate's
  code for judged runs (ARCHITECTURE §6.1): C++-only problems such as `vector`, and checker
  problems that accept many answers (`local-minimum`, a harness per language). The judge keeps
  only the imports, definitions and top-level assignments of a Python file (no top-level loops),
  so build lookup tables inside the class. `problem.yaml` needs a `category`
  (`dsa`, `implementation`, `data-structure`), and every tag must belong to a topic group in
  `packages/contracts/src/taxonomy.ts` or be listed in its excluded tags; a content test fails
  otherwise. `companies` (`packages/contracts/src/company.ts`) names the firms candidates reported
  the problem at, by round (`oa`, `interview`) and match (`reported`, or `similar` for the closest
  public problem to a reported one); a problem with companies needs a `source`. Firms are named
  only there: titles and statements are our own words, never a firm's problem name.
- Quiz questions are YAML arrays under `packages/content/quiz/<topic>/`; topics are declared in
  `quiz/topics.yaml` (in study order), each with a `track`, its home: `fundamentals` (the default)
  or `quant`. A topic shows in its home's site track; `also: [quant]` (or `[software]`) on its
  entry shows it in the other one too, without changing its content rules (Python is in both). A
  `numeric` question's `answer` is an integer, a fraction (`5/36`), a decimal or a
  percentage; without a `tolerance` a typed decimal or whole number within 0.5% (three
  significant figures) counts for a non-integer answer and everything else must be exact (`numericMatches` in
  `packages/contracts/src/numeric.ts`), with a `tolerance` (`abs`/`rel`) anything within it counts.
  `short` and `numeric` questions may add `hints` (gentlest first) and `followUps` for the
  interviewer that asks them (a quant round or an interview's questions stage, and the old quiz
  discussions the API still serves); both are server-only.
- Quiz Markdown renders `$...$` as KaTeX math. In a fundamentals topic write a dollar as `\$`
  (the content test rejects any math and any bare `$` there); in a quant topic every formula must
  typeset. `quiz/roadmap.yaml` groups each topic's subtopics into the
  roadmap's study areas, with prerequisites between areas of the same topic and a few `related`
  links to areas of other topics (written on one side, shown on both). Every subtopic a
  question uses must be on exactly one area of its topic (and every listed subtopic must have
  questions), so a question with a new subtopic fails the content check until it is placed
  there.
- Every `numeric` question of a quant topic needs an independent recomputation of its answer in
  `packages/content/scripts/quant_checks/<topic>.py` (`@check("<id>")`: enumerate, run the
  recurrence, or simulate; never restate the explanation's formula). The content check runs them
  (`scripts/verify-quant-quiz.py [topic]` runs them alone) and a content test fails when one is
  missing.
- A market-making game (ARCHITECTURE §8.3) is one file, `packages/content/games/<id>.yaml`
  (`QuantGame`; `mm-game-dice-sum` shows the shape): the id is the file name and no quiz
  question's, the topic a quant topic, and its prompt and explanation quant Markdown (every
  formula must typeset). `expect` (fair value, sd, min and max before anything is shown; fair,
  min and max exact, sd to four significant figures) must be what the engine computes from the
  game's components, and every game needs a `@check("<id>")` in
  `packages/content/scripts/quant_checks/games.py` that recomputes them by its own enumeration or
  simulation of the game as its prompt describes it (returning `GameFigures`); the content check
  and a content test fail otherwise. `counterparty`, `hints` and `expect` are server-only.
- After changing content: run the content check, then `pnpm db:seed`.

## Database

Schema is `packages/db/src/schema.ts`; migrations in `packages/db/drizzle` are generated by
`drizzle-kit` and not hand-edited. A new `NOT NULL` column needs a default so the migration
applies to a populated table (the seed then writes real values).
