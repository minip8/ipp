# Architecture

Strangers can sign up and run code, so code execution is designed as a hostile-input problem. The
operator pays for no model usage: AI runs only on a key each user saves. Shapes are defined in
`packages/contracts`, tables in `packages/db/src/schema.ts`, routes in `apps/api/src/routes`.

## Topology

```
browser ── /api/* (Next rewrite, same origin, cookie session) ──▶ apps/api (Hono)
   ├─ WS /ws/pads/:id   JSON events                                  │  Postgres (Drizzle)
   ├─ WS /collab        Yjs via Hocuspocus (the editor document)     │  Redis
   └─ WS /ws/pads/:id/lsp  completion, live errors ── unix socket ──▶│  apps/lsp (clangd, Pyright)
                                                                     ▼
                     judge:jobs stream ─▶ apps/judge (Rust) ─▶ judge:results stream
                                            one sandboxed container per run (gVisor, no network)
```

- The API is a single instance. Scaling out would need the Hocuspocus Redis extension and pub/sub for
  room events.
- All three sockets authenticate with a single-use ticket (30 s, bound to user and pad).
- The API holds the live Y.Doc, so the interviewer reads the code without the browser sending it.
- Internal packages export TypeScript source; there is no build step.

## Running code

The API stores a run, queues a self-contained job and consumes the result. The judge extracts the
candidate's declarations with tree-sitter, adds a driver, compiles, runs and compares.

- Expected outputs reach the judge but **never the sandbox**: the driver prints results, the judge
  compares. Tests are sent one at a time, so later hidden inputs are not there to read either.
- Results are framed with a per-run nonce, so candidate output cannot pass for a result.
- Delivery is at least once; results are idempotent on `runId`. A run with no result within
  `totalMs + 30 s` becomes `internal_error`, and a full queue refuses new runs with 503.
- The judge talks only to Redis and Docker. In production it has its own host, a Redis ACL limited to
  `judge:*`, and no route to Postgres or the API.

The sandbox, queue protocol and gVisor details are in `apps/judge/README.md`.

## Code intelligence

`apps/lsp` runs clangd (C++) or Pyright (Python) for an editor once someone types in it. They parse
strangers' code on the app host, so:

- The container has no network, no secrets, a read-only disk and capped memory, CPU and processes.
  The API reaches it through a unix socket on a shared volume.
- Each language server runs as a user of its own and sees only the text its own browser sent.
- The browser speaks a small protocol, not LSP, so it cannot name files, compiler flags or settings.
- Servers that hang, outgrow their memory or sit idle for 10 minutes are killed. About four C++
  editors fit at once; the next is refused and falls back to words from the file.

It is not gVisor: a clangd exploit would hold an empty container, one kernel bug from the app host.

## AI interviewer

It reads and talks; it has no tools. Candidate messages always get a reply. Everything else (code
changes, runs, idleness, the clock) passes a policy in code before the model is asked whether to
speak. Spend is bounded by daily caps (the user's own, or the server's defaults) checked before every
call, a per-pad message cap and chat rate limits. Costs are estimates from list prices.

### Users' API keys

The interviewer runs server-side, which makes the operator a custodian of strangers' secrets:

- Stored only in Redis, AES-256-GCM with a fresh IV, under a key derived from
  `AI_KEY_ENCRYPTION_SECRET` (else `BETTER_AUTH_SECRET`). User id and provider are associated data, so
  a record cannot be moved to another user or relabelled to send the key to another provider.
- Sliding expiry (`AI_KEY_TTL_HOURS`, 24) from the last use; also removed on sign-out.
- Checked with one cheap call when saved, rate limited per user and address so it is not a
  key-checking oracle.
- Provider URLs are constants; nothing a user sends changes where a key goes.
- Never returned, logged or put in an error; at most the last four characters are shown.
- Resolved before every call, so deleting it takes effect at once. When the provider refuses the key
  the ciphertext is dropped and the pad says so once. A refused *model* is not a refused key: the pad
  falls back to the provider's default.

## Pads

A pad is `practice` (AI interviewer) or `room` (a person interviews), and `coding` or `quant`.

- **Rooms.** A candidate joins by link with only a name, as a guest user; that is the only way a guest
  is created. A candidate's runs count against the host's allowance, so minting guests buys no runs.
  Deleting a room deletes guests who are in no other room.
  A second link lets observers in: the shared document is read-only to them on the collab server.
  An ended room's candidate may open the next one with the roles swapped (`follows_id`): a new pad, so
  nothing of either host is in the other's room. Only the earlier host is handed its link.
  Removing someone replaces the link in the same transaction, and joining locks the same row, so a
  join under way is undone or refused. A socket checks membership again once it is registered.
- **Quant rounds.** Questions are asked one by one on a scratchpad. The server keeps every book of the
  round; the interviewer only says what to say and which step to ask for. A step names the version it
  was decided on and is refused as `stale` if the round moved on. A sweeper applies the clock when
  nobody is connected.
- **Quant rooms.** The same round moved only by the host's steps, with no clock, never recorded as
  anyone's quiz answer. Refusing quiz answers to the candidate meanwhile is a deterrent, not a control.
- **Market-making games.** Hidden values, quotes, position and P&L live in the round's state. A quote
  that lands while the model is writing makes that turn stale, so nothing of it is booked.
- **Staged interviews.** An ordered plan whose stages become ordinary pads one at a time. The overall
  recommendation is arithmetic over the stages, not a model's judgement.
- **Mock assessments.** Two or three solo pads created together, joined only by `assessment_id`: one start,
  one length, no parent row to disagree with them. No pad ends when the time is up. The deadline decides
  what counts as solved in time.

## Results marked in the browser

The mental math drill and the assessment games are generated and marked in the browser. The server
checks that a result is self-consistent and possible, and computes the score itself. There is no
leaderboard, so a run is otherwise the user's word.

A finished run stays in the browser's storage until the server has it, and may be sent twice or late.
It carries an id, unique per user in the database, and its owner: a session of anyone else is refused.

## VS Code extension

It runs tests and the interviewer on the user's machine (`docs/VSCODE.md`), and holds a token of its own.

- The token opens `/api/ext/*` and nothing else; those routes read no cookie. Only its hash is stored,
  it dies after 90 unused days, and its owner can revoke it.
- An account approves an editor by comparing a short code. The short code cannot collect the token; the
  long one never leaves the editor. Both last 10 minutes and work once.
- It reads the code of its owner's solo attempts, never an interview or a room: the page that connects it says so.
- It downloads hidden tests, harnesses and interviewer notes, so any account can read those. Reference
  solutions are removed by the contract (`EditorProblem`).
- Runs it reports are the user's word, like the results marked in the browser; ids are unique per user, so a resend or
  someone else's id changes nothing.

## Accounts

- **Password reset** exists only when a mail service is configured. The request is answered before the
  address is looked up and limited per address asked for, so neither the answer nor its timing tells
  whether there is an account. A link works once, for an hour, and only its hash is stored. A reset ends
  every session, disconnects the editors and drops live sockets.
- **Deleting an account** needs a typed phrase and the password, or a sign-in in the last 15 minutes for
  an account without one. The user's row is locked first, so nothing can be created under it meanwhile.
  Tables cascade from it; the AI key, the guests of the user's rooms and live sockets are removed in
  `apps/api/src/account/delete.ts`. What they said in other people's rooms stays, without an author.
- Guests may sign in, up or out, and call nothing else that manages an account.

## Security controls

- Sessions are httpOnly, SameSite=Lax, Secure in production; state-changing requests check Origin.
- Authorization is per resource on every route and socket. Non-members get the same 404 as a missing pad.
- `X-Forwarded-For` is honoured only from `TRUSTED_PROXIES`.
- Bodies are size-capped, and refused when nested deeper than 64 levels.
- `/collab` takes 64 KB and one document before authentication, drops sockets that do not authenticate
  in 15 s, and caps a pad's accumulated updates at 16 MiB. Presence identity must match the session.
- Hidden test detail is removed in one place, and hidden times are rounded to 1-2-5 steps so
  candidate code cannot encode hidden inputs in them.
- Markdown renders without raw HTML; shared-document content is validated before rendering.
- Pages carry a per-request nonce CSP with `strict-dynamic` (Monaco loads its own scripts).

## Known limitations

- Start-up work gets a fixed allowance rather than the per-test limit, so a solution can precompute.
- Each hidden test reveals its verdict and a coarse time.
- Keys are in the API's memory in plaintext while in use. Whoever has the Redis data and the secret,
  or the API process, can read them. The app tells users to create a dedicated, limited key.
- A key used daily never expires, and a rejected key must be saved again after topping up credit.
- OpenAI, Gemini and OpenRouter clients are tested against fakes built from their documentation.
- CSP styles allow `'unsafe-inline'` (Monaco and React inline styles).
- The queue-depth check is not atomic and can overshoot.
- Pads do not end by themselves when the timer reaches zero.
- Email addresses are not verified.
