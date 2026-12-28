# apps/api

Hono API, auth, both WebSocket endpoints, the live Yjs documents, and the interviewer's host.
A **single instance** is assumed: pad rooms, collab documents and interviewer state are in memory.

- Routes are thin (`src/routes`); shaping for the browser is in `src/views.ts`. Runs are stored
  unredacted and leave only through `src/runs/redact.ts`.
- `requireUser` admits guests. Guests may use the pads they are members of and nothing else, so a
  route that is not about a pad takes `requireAccount`.
- A route or event that assumes code or a problem must refuse a quant pad (409 `wrong_format`).
- A pad runs on its **owner's** key. A refused model falls back to the provider's default without
  discarding the key.

## Rooms (a pad of kind `room`: a person interviews)

- No AI in the conversation, and `problemSlug` may be null.
- Host-only data (notes, solutions, `host_notes`, the AI review, the report, a quant room's
  verdicts, hint ladders and queue) never goes in `PadDetail`, the shared Yjs document or a
  broadcast event. It leaves only through `GET …/host` and `…/host/round/*`, behind `roomForHost`.
- Three kinds of people: the host (`owner`), candidates (`collaborator`) and observers, who watch and
  chat. A route that changes the pad takes `padForParticipant`; what is about the candidate (telemetry,
  the clock, feedback, message counts, the AI's transcript) must leave observers out. The browser is
  sent an observer as a `collaborator` marked `observer` (`roleView`).
- While a quant room is active, quiz routes that reveal answers refuse its candidate
  (`refuseDuringQuantInterview`). A new route that reveals answers must too.

## Quant rounds

- State (`quant_rounds`) changes only through the pure `advanceRound` in contracts, applied by
  `src/quant/round.ts` behind a compare-and-swap on its version. The browser gets `publicRound`.
- A stored state without `mode` is an AI round; a quant room's is `hosted`. Each refuses the
  other's steps. A round assembled from topics has no `path`: never assume one.
- A stored game trade names the interviewer's side; everything shown names the candidate's.

## Staged interviews

Each stage is an ordinary practice pad, created only when the stage starts so nothing later exists
to leak. `next` is a compare-and-swap on `current`. A stage's pad is deleted only with its interview.

## Tests

They use the real Postgres and Redis and create their own database (`API_TEST_DATABASE_URL`, default
`ipp_test`; `API_TEST_REDIS_URL`, default DB 15), which setup **truncates**: two runs at once need
different URLs, and never point them at the dev database `ipp`. Files run in four processes: the others
use `ipp_test_w2` to `_w4` and the three Redis databases below (`test/helpers/env.ts`).
`quant-round-real.test.ts` runs the real interviewer with only the model scripted.
