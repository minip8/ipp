# packages/interviewer

Decides when to speak and what to say. The API does all I/O through `InterviewerDeps` (`src/types.ts`).

- Policy is decided in code first (`src/policy.ts`); the model is asked only when the moment is worth
  it, and staying silent is the common outcome.
- Candidate code and chat are untrusted: only in user turns, neutralised, never in a system message.
- `system[0]` and `system[1]` are cached prefixes. Anything that changes during a pad goes in the last
  system message.
- In a quant round the books and the clock are kept in code: a model failure never stops the clock
  (only a key the provider rejected does, for a limited time: `QuantPause` in contracts), and every
  trade or price shown comes from the engine, not the model's words.
- No prompt may contain a later question of the round, or an earlier one's text or answer.
- Providers are one table entry each in `src/providers.ts`; base URLs are constants, never user input.
  Prices in `src/pricing.ts` are list-price estimates, never the bill.

Tests script the model, so they cannot show how a prompt behaves. After changing `src/quant/`, run
`scripts/simulate.ts --quant` (`--game <id>` for a market-making game) against a live model.
