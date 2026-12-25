# Handover: resolving the open UX issues (state of 26 December 2026)

For the next session. Temporary: delete this file and its branch when the work is done; it is not meant for `main`.

## How it is organised

Issues are split into lanes by the files they touch. Each lane has a git worktree under `.claude/worktrees/`, a
branch `ux/<lane>-<n>` and a pull request whose body says what is done, half done and next. Later pull requests are
stacked on earlier ones. The rules every agent followed are in `docs/HANDOVER-BRIEF.md` (locks for the 7 GB machine,
test databases, browser tests, pull request form). Copies of it, of the `heavy` and `light` lock scripts and of the
issue texts are in `.claude/worktrees/.shared/` on the owner's machine. The scratchpad under `/tmp` is emptied by a
reboot: copy them back from there, and change the paths in the scripts and the brief if the scratchpad has moved.

## Pull requests

| PR | What | State | Next |
|---|---|---|---|
| #242 | #230 + #231 + #232 + #233 + #236 in one: quizzes, games, interviews, accounts | Being merged as this is written: look at its state | If it is open: wait for its check, merge. Then confirm the 43 issues it names closed, and that the deploy passed |
| #228, #229 | Rooms: notes, access, clock, names, feedback | Finished, CI green | **The owner tries them in a live room first** (steps below). #228, then #229 |
| #237 | Quiz part two: review queue, time limit, search, marks, report a question | Finished, CI to be confirmed | After #242: `git rebase --onto origin/main b58ebc9 ux/quiz-2`, regenerate the migration, merge |
| #234 | Problem library | Finished, CI green, marked draft | After #242: rebase (conflict in `features/problem/solve.tsx`, solution in its body), run the specs never run, merge |
| #235 | Mock assessment | Finished, CI green, marked draft | After #234: rebase, regenerate the migration, merge |
| #240 | Roadmap: #153, #156 | Nearly done | After #242 and #234: rerun its own spec, then quiz and tracks |
| #227 | VS Code extension, part one | Code finished, last commit not seen on screen | Look at the screens listed in its body, merge. Users get it only with a new release |
| #238 | Pads: #91, #93, #94, #95 written; #99, #90, #92 planned | Draft | Type-check web, run pad, rooms, ai-key, quant-round specs |
| #241 | Site: #190, #180, #181 half done; #191, #178, #197 planned | Draft | After #242: rebase, check the table in `lib/early.ts`, run `early-data.spec.ts` |
| #239 | Quant: the design for #61, notes for #112 to #122 | Draft, no code | Start with #61, then #117 |
| Reports | Findings for #131 to #138 and #204, branch `ux/reports-1` | Draft, no code | After #242: start from `main` with #131; #134 and #135 are quick |

## Not started, in no lane yet

- **Pads, part two** (after #238): #96, #97, #98, #200, #201
- **Rooms, part two** (after #229): #106, #107, #111, #202, #203
- **Extension, part two** (after #227): #167, #168, #170 to #177, #179, #210
- **Progress page and stars** (after #234 and #237): #199, #207
- **Across the whole site, last of all**, because they touch nearly every file: #192, #193, #194, #195, #212, #213,
  #214, #215, #216

## What git will not settle when branches meet

- **Migrations.** `main` has `0020_run_client_ids` once #242 is in. #228 (0020), #229 (0021), #235 (0020) and #237
  (0020) each have to delete their generated files, take main's, and generate again. Never edit `drizzle/` by hand.
- **Silent: names missing from the interview lists.** #242 moved the `GET /api/pads` query to
  `apps/api/src/pads/list.ts`. `people` and `titled` of #229 must be put into `padSummaries` there. Both are optional in the
  contract, so no check fails without them.
- **Two `closeUser`.** #228 and #242 (from #233) each add one to `realtime/lsp.ts`, with different arguments, put `lsp` in
  `Ctx`, and change how `collab.ts` closes sockets.
- `cleanName` now lives in contracts, and the pad skeleton in `features/pad/pad-skeleton.tsx` (from #233).
- `pad-lists.tsx` with #229: keep `RoomNote` inside `badges`.
- #238 with #235: `isExtendable` in `packages/contracts/src/pad.ts` must refuse a pad that has an `assessmentId`.
- #234 with #229: the pad timer's tooltip says "45 min interview" for a timed solo attempt.
- `e2e/mock-api.ts` conflicts almost everywhere: keep every endpoint.
- Two lanes together deserve one combined branch, one run of the checks and one merge, as #242 did: each merge to `main`
  deploys and restarts the API, which interrupts live interviews for a moment.

## For the owner

1. **Rooms, by hand** (#228, #229): a room's clock stands still until a guest joins; closing the guest's tab shows
   "disconnected" after about 5 s, and the invite link offers "Rejoin"; removing the guest puts them out at once and kills
   the old link; notes survive a refresh and two devices; adding time and restarting the clock show on both screens;
   feedback reaches the guest after the end, and creating an account keeps the pad; "Share…" on a phone. The first
   and third again in a quant room.
2. **Password reset** (#85) stays off until mail is set up: docs/DEPLOY.md, "Password reset by email".
3. **Privacy text** (#197): what is stored, how the AI key is handled, how to delete an account.
4. **A release of the extension** once #227 is merged, on the Marketplace and Open VSX.
5. After the quant prompts change (#239): `scripts/simulate.ts --quant` with a key.

## Found on the way, not fixed

- `PATCH /api/pads/:id` with a partial `interviewer` fills in defaults: `{voice: true}` parses as enabled, neutral,
  normal, so switching voice on may reset the style. Seen in the parsing, not tried in a pad.
- A socket ticket issued just before a password reset opens a socket for up to 30 seconds.
- `GET /api/interviews/history` reads all of a user's interviews on each request; not measured on a very long history.
