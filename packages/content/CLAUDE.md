# packages/content

After any change run `pnpm --filter @ipp/content check`, then `pnpm db:seed`. For solutions also run
`pnpm --filter @ipp/content exec tsx scripts/judge-all.ts` (needs the judge).

## Coding problems: `problems/<slug>/` (copy `two-sum`)

- `problem.yaml`, `statement.md`, `notes.md` (interviewer-only), `tests.json`, and C++ and Python
  solutions unless `languages:` restricts the problem.
- `category` is `dsa`, `implementation` or `data-structure`. Every tag must be in a group, or in the
  excluded tags, of `packages/contracts/src/taxonomy.ts`.
- `harness.<ext>` (server-only) is appended to the candidate's code for judged runs, for problems that
  pass the candidate a callback (`local-minimum`) or drive a C++ type (`vector`); it needs a
  `starter.<ext>`. It returns what the candidate's code returned, never a verdict such as `"ok"`:
  expected and actual are shown to the candidate. If many answers are valid, make each test have one.
- Problems with real threads (copy `blocking-queue`) have a harness that starts the threads and returns what it
  saw. It waits for what a correct solution will do, with a long deadline, and never expects that something has
  happened after a fixed sleep. Judge the typical wrong versions too, several times each. A wrong memory order
  cannot be shown this way.
  Judge the correct ones under load: threads that only yield while they wait starve the others on one CPU.
- In a "repair this code" problem (`hay-for-the-islands`) the starter is the faulty program and the statement is
  its specification. Each fault, put back alone, must fail a hidden test, and has a line in `notes.md`.
- A time limit that is meant to fail a slow solution needs room on both sides on the production judge, which is
  slower than a laptop. Measure plain correct versions too, not only the reference.
- Give every visible sample an `explanation` of why the expected output is right, without hinting at
  the approach. `tests.json` is generated: edit `gen_tests.py` and run it.
- The judge keeps only imports, definitions and top-level assignments of a Python file: build lookup
  tables inside the class, not in a top-level loop.
- `companies` records where a problem was reported (`reported`, or `similar` for the closest public
  one) and needs a `source`. Name firms only there; write titles and statements in our own words.

## Quizzes: `quiz/<topic>/*.yaml`

- Topics are declared in `quiz/topics.yaml` in study order. `track` is the topic's home
  (`fundamentals` or `quant`) and decides its content rules; `also` only shows it in the other site
  track too.
- Every subtopic must be on exactly one area of its topic in `quiz/roadmap.yaml`, and every listed
  subtopic must have questions.
- Math is `$...$` (KaTeX) in quant topics only. A literal dollar is `\$` everywhere.
- A `numeric` answer is an integer, fraction, decimal or percentage. Without a `tolerance`, a decimal
  within 0.5% counts for a non-integer answer and everything else must be exact.
- Every numeric question of a quant topic needs a `@check("<id>")` in
  `scripts/quant_checks/<topic>.py` that recomputes the answer independently (enumerate, recur or
  simulate), never by restating the explanation's formula.
- `hints` go gentlest first. `hints` and `followUps` are server-only.
- `companies` is as for a coding problem, but only where that question itself was reported (no
  `similar`), and needs a `source`.

## Market-making games: `games/<id>.yaml` (copy `mm-game-dice-sum`)

The id is the file name. `expect` must match what the engine computes (sd to four significant
figures), and `scripts/quant_checks/games.py` needs a check that recomputes it from the prompt.
`counterparty`, `hints` and `expect` are server-only.
