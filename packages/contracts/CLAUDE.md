# packages/contracts

Zod schemas for HTTP, WebSocket events, the judge queue and content, plus the pure rules both sides
must agree on (`advanceRound`, `numericMatches`, `minigameScore`).

- `fixtures/*.json` are also read by the Rust crates: a change to the judge protocol needs both.
- Stored JSON is parsed with these schemas, so a new field needs a default old rows can take.
- `advanceRound` must stay pure and total. `publicRound` and `gameView` are built field by field: a
  new state field is hidden until added there on purpose.
