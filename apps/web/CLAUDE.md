@AGENTS.md

# apps/web

UI only: no business logic, no secrets. Features live in `src/features/<name>/` with pure logic in a
`logic.ts`; shared primitives in `src/components/ui`. `src/lib/api.ts` parses every response with
the contracts' schemas.

- Every page is rendered per request with a CSP nonce (`src/proxy.ts`, `src/lib/csp.ts`). Do not make
  pages static or add inline scripts.
- **Site tracks**: Software and Quant share the same three tabs. `src/lib/track.ts` has every href.
  Scope with `padTrack` and `topicInTrack`, never by comparing a topic's `track` (that is its home,
  a different thing), and do not group by track inside a page.
- A pad renders each panel once into a portal node, so crossing the phone breakpoint does not
  remount the editor. `features/quant-pad` is loaded only for a quant pad, Monaco only for a coding one.
- Show a query's error in place of its content only when `hasNothingToShow(query)` (`src/lib/queries.ts`),
  never on `isError`: a failed background refetch would unmount what the user is typing in.
- `src/lib/early.ts` lists what each page asks for as it opens, sent while the session check runs. Change a
  page's first requests and change it too, or they are sent twice; `e2e/early-data.spec.ts` compares them.
- In the interview builder only the user's own edit may replace the custom draft, after a confirmation
  when it would lose work.

- A button that its own press stops for a while takes `pending` or `aria-disabled`, not `disabled`, which
  loses the keyboard's place. Dialogs give the focus back by themselves (`components/ui/dialog.tsx`).
- `text-fg-subtle` is the faintest text allowed (4.5:1) and `border-control` the faintest edge of a control
  (3:1). `border-border-strong` meets neither. A bar's fill needs `data-bar` to show in forced colours.

## Words

- **Interview**: the event, for the candidate and the host. **Pad**: only the shared workspace. Never "session".
  A problem solved alone is an **attempt**.
- British spelling: **practice** is the noun and the tab, **practise** the verb.
- **Try again** after a failure, **Clear history** for deleting a whole history, "–" for a value that is not there.
- Dates go through `lib/format.ts`; one that says how long ago is a `RelativeTime`.

## Games

Assessment games are **minigames** in the code; `QuantGame` is the market-making game, a different
thing. A run is generated and marked in the browser from a seed; the server computes the score from
the reported result with `minigameScore`. To add one:

1. its id in `MINIGAMES` and a spec in `packages/contracts/src/minigame/<game>.ts`, registered in
   the `index.ts` there; rules both sides need live in the spec;
2. `src/features/minigames/<game>/` with a pure `logic.ts` and `game.tsx`;
3. its loader in `src/features/minigames/shell/registry.ts`.

`resultOf` must answer during a run too, null while there is nothing to record: Stop and leaving the
page ask first only when it is not. Answers whose timing is scored use `PressButton` and `useTickAt`.
A game whose rules need trying once also gives a `Practice`: no clock, and nothing of it is saved. With
a phone's keyboard open about 390 px are left: style for that with `short-run:`, and check it at 390 x 390.
`/try` is public and must ask nothing of the API that needs a session.

## Browser tests

They run on a mock (`e2e/mock-api.ts`, `e2e/fixtures*.ts`), so an endpoint a spec uses must be
mirrored there. Ports are fixed and a listening server is reused: one run at a time, never from two
checkouts. `pnpm --filter @ipp/web screens` writes screenshots to `e2e/.screens/`. `test:e2e:real`
needs the running stack and a live model.
