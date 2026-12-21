/**
 * Market-making games in a live quant round.
 *
 * A game is a contract whose value is built from a few hidden components (dice, coins, cards
 * with replacement: each drawn uniformly and independently from its faces). The candidate makes
 * markets on it (bid, ask, size); the AI interviewer, told the truth privately, only decides how
 * to trade against each quote and when to show the next component; this module keeps every book:
 * the hidden values, the live quote, the event log, the candidate's position and cash, and the
 * settlement. Like the round itself, every change is a pure function, applied by `advanceRound`
 * (quant-round.ts), so the API, the interviewer's tests and the browser tests' mock play the same
 * game.
 *
 * Content: one YAML file per game, `packages/content/games/<id>.yaml`, parsed by `QuantGame`.
 *
 * SIGN CONVENTION (everywhere in this file):
 *  - A stored trade (`QuantGameEvent` of kind `trade`, and the interviewer's move) names the
 *    INTERVIEWER's action in `interviewerSide`: `buy` = the interviewer lifts the candidate's
 *    offer (pays the ask; the candidate sells), `sell` = the interviewer hits the candidate's bid
 *    (receives the bid; the candidate buys).
 *  - Everything the browser sees, and `position` / `cash` in every shape, is from the CANDIDATE's
 *    side: `candidateSide` (`candidateSideOf`), position in contracts (positive = long), cash in
 *    price units (positive = received). P&L = cash + position × value.
 *
 * What may be seen by whom:
 *  - `QuantGameState` is SERVER-ONLY (inside `quant_rounds.state`).
 *  - `gameView` is all the browser gets while the pad is active: never a hidden value, the public
 *    fair value or any mark-to-market figure (working out the fair value is the candidate's task).
 *  - `gameBooks` is what the interviewer is told privately: everything, with the fair value now
 *    and the true value.
 *  - `gameReview` is the report's code-built analysis, only after the pad ended.
 */
import { z } from 'zod';
import { IsoDate, Slug } from './common';
import { ContentSource, NumericLiteral, QuizDifficulty } from './quiz';

const QUANT_GAME_MAX_COMPONENTS = 8;
const QUANT_GAME_MAX_FACES = 1000;
const QUANT_GAME_MAX_OUTCOMES = 200_000;
const QUANT_GAME_VALUE_MAX = 100_000;
export const QUANT_GAME_PRICE_MAX = 1_000_000;
const QUANT_GAME_TICK_MIN = 0.001;
const QUANT_GAME_TICK_MAX = 1000;
const QUANT_GAME_MAX_SIZE = 1000;
export const QUANT_GAME_MAX_QUOTES = 100;

const PRICE_DECIMALS = 3;
const PRICE_SCALE = 10 ** PRICE_DECIMALS;

const QUANT_GAME_PAYOFFS = ['sum', 'product', 'max', 'min'] as const;
export const QuantGamePayoff = z.enum(QUANT_GAME_PAYOFFS);
export type QuantGamePayoff = z.infer<typeof QuantGamePayoff>;

const QuantGameComponent = z.object({
  label: z.string().trim().min(1).max(40),
  faces: z
    .array(
      z.number().refine((x) => Number.isFinite(x) && Math.abs(x) <= QUANT_GAME_VALUE_MAX, {
        message: `a face is a finite number within ±${QUANT_GAME_VALUE_MAX}`,
      }),
    )
    .min(2)
    .max(QUANT_GAME_MAX_FACES),
});

const mechanicsShape = {
  components: z.array(QuantGameComponent).min(1).max(QUANT_GAME_MAX_COMPONENTS),
  payoff: QuantGamePayoff,
  reveal: z.array(z.int().min(0)).max(QUANT_GAME_MAX_COMPONENTS),
  tick: z.number().min(QUANT_GAME_TICK_MIN).max(QUANT_GAME_TICK_MAX),
  maxSize: z.int().min(1).max(QUANT_GAME_MAX_SIZE),
};

/** The rules a schema cannot say field by field; shared by the content and the snapshot. */
function checkMechanics(m: QuantGameMechanics, ctx: z.RefinementCtx): void {
  const n = m.components.length;
  const outcomes = m.components.reduce((p, c) => p * c.faces.length, 1);
  if (outcomes > QUANT_GAME_MAX_OUTCOMES)
    ctx.addIssue({
      code: 'custom',
      path: ['components'],
      message: `${outcomes} outcomes: the product of the face counts must be at most ${QUANT_GAME_MAX_OUTCOMES}`,
    });
  m.reveal.forEach((i, k) => {
    if (i >= n) ctx.addIssue({ code: 'custom', path: ['reveal', k], message: `no component ${i}` });
    if (m.reveal.indexOf(i) !== k)
      ctx.addIssue({ code: 'custom', path: ['reveal', k], message: `component ${i} twice` });
  });
  if (!isMultiple(m.tick, QUANT_GAME_TICK_MIN))
    ctx.addIssue({
      code: 'custom',
      path: ['tick'],
      message: `a tick is a whole multiple of ${QUANT_GAME_TICK_MIN}`,
    });
  if (
    m.components.some(
      (c) =>
        !Array.isArray(c.faces) ||
        c.faces.length === 0 ||
        c.faces.some((f) => typeof f !== 'number' || !Number.isFinite(f)),
    )
  )
    return;
  const { min, max } = gameStats(m);
  if (!(Math.abs(min) <= QUANT_GAME_VALUE_MAX && Math.abs(max) <= QUANT_GAME_VALUE_MAX))
    ctx.addIssue({
      code: 'custom',
      path: ['payoff'],
      message: `the contract ranges over ${min}..${max}; keep it within ±${QUANT_GAME_VALUE_MAX}`,
    });
  if (!(min < max))
    ctx.addIssue({ code: 'custom', path: ['components'], message: 'the contract has one value' });
}

export const QuantGameMechanics = z.object(mechanicsShape).superRefine(checkMechanics);
export type QuantGameMechanics = z.infer<typeof QuantGameMechanics>;

const QuantGameExpect = z.object({
  fair: NumericLiteral,
  sd: z.number().min(0),
  min: NumericLiteral,
  max: NumericLiteral,
});

/**
 * A game as authored in `packages/content/games/<id>.yaml`, stored in `quant_games.data`.
 * SERVER-ONLY: `counterparty`, `hints` and `expect` never reach the browser, and `explanation`
 * only in the report.
 */
export const QuantGame = z
  .object({
    id: Slug,
    topic: Slug,
    title: z.string().trim().min(1).max(80),
    difficulty: QuizDifficulty,
    prompt: z.string().trim().min(1),
    ...mechanicsShape,
    counterparty: z.string().trim().min(1),
    hints: z.array(z.string().trim().min(1)).max(8).default([]),
    explanation: z.string().trim().min(1),
    expect: QuantGameExpect,
    source: ContentSource.optional(),
  })
  .superRefine(checkMechanics);
export type QuantGame = z.infer<typeof QuantGame>;

const QuantGameQuote = z.object({
  bid: z.number(),
  ask: z.number(),
  size: z.int(),
});
type QuantGameQuote = z.infer<typeof QuantGameQuote>;

const QuantGameLiveQuote = QuantGameQuote.extend({ at: IsoDate });
type QuantGameLiveQuote = z.infer<typeof QuantGameLiveQuote>;

export const QuantTradeSide = z.enum(['buy', 'sell']);
export type QuantTradeSide = z.infer<typeof QuantTradeSide>;

export const candidateSideOf = (interviewerSide: QuantTradeSide): QuantTradeSide =>
  interviewerSide === 'buy' ? 'sell' : 'buy';

const QuantGameSettlement = z.object({
  at: IsoDate,
  value: z.number(),
  pnl: z.number(),
});
type QuantGameSettlement = z.infer<typeof QuantGameSettlement>;

/**
 * The game's log, SERVER-ONLY form. A trade names the INTERVIEWER's side; a reveal names only
 * the component (its value is in `values`).
 */
const QuantGameEvent = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('quote'),
    at: IsoDate,
    bid: z.number(),
    ask: z.number(),
    size: z.int(),
  }),
  z.object({
    kind: z.literal('trade'),
    at: IsoDate,
    interviewerSide: QuantTradeSide,
    price: z.number(),
    quantity: z.int().min(1),
  }),
  z.object({ kind: z.literal('reveal'), at: IsoDate, component: z.int().min(0) }),
  z.object({ kind: z.literal('settle'), at: IsoDate, value: z.number(), pnl: z.number() }),
]);
type QuantGameEvent = z.infer<typeof QuantGameEvent>;

/**
 * A game inside a round question (`QuantRoundQuestion.game`). SERVER-ONLY: `values` are the
 * hidden draws. Changed only by the transitions below, through `advanceRound`.
 */
export const QuantGameState = z.object({
  title: z.string(),
  spec: QuantGameMechanics,
  values: z.array(z.number()),
  revealed: z.int().min(0),
  quote: QuantGameLiveQuote.nullable(),
  events: z.array(QuantGameEvent),
  position: z.int(),
  cash: z.number(),
  settlement: QuantGameSettlement.nullable(),
});
export type QuantGameState = z.infer<typeof QuantGameState>;

const clean = (x: number): number => (Number.isFinite(x) ? Number(x.toPrecision(12)) + 0 : x);
const roundPrice = (x: number): number => Math.round(x * PRICE_SCALE) / PRICE_SCALE + 0;

function isMultiple(x: number, step: number): boolean {
  const k = x / step;
  return Number.isFinite(k) && Math.abs(k - Math.round(k)) <= 1e-6;
}

const onTick = (price: number, tick: number): number => roundPrice(Math.round(price / tick) * tick);

export function drawGame(
  spec: Pick<QuantGameMechanics, 'components'>,
  rand: () => number,
): number[] {
  return spec.components.map((c) => {
    const r = rand();
    const i = Number.isFinite(r) ? Math.floor(r * c.faces.length) : 0;
    return c.faces[Math.min(c.faces.length - 1, Math.max(0, i))] as number;
  });
}

export function gameValue(
  spec: Pick<QuantGameMechanics, 'payoff'>,
  values: readonly number[],
): number {
  switch (spec.payoff) {
    case 'sum':
      return clean(values.reduce((s, v) => s + v, 0));
    case 'product':
      return clean(values.reduce((p, v) => p * v, 1));
    case 'max':
      return Math.max(...values);
    case 'min':
      return Math.min(...values);
  }
}

const QuantGameStats = z.object({
  fair: z.number(),
  sd: z.number(),
  min: z.number(),
  max: z.number(),
});
type QuantGameStats = z.infer<typeof QuantGameStats>;

interface Dist {
  values: number[];
  probs: number[];
}

function distOf(faces: readonly number[]): Dist {
  const counts = new Map<number, number>();
  for (const f of faces) counts.set(f, (counts.get(f) ?? 0) + 1);
  const values = [...counts.keys()].sort((a, b) => a - b);
  return { values, probs: values.map((v) => (counts.get(v) ?? 0) / faces.length) };
}

function revealedComponents(
  spec: Pick<QuantGameMechanics, 'reveal'>,
  revealedCount: number,
): number[] {
  return spec.reveal.slice(0, Math.max(0, revealedCount));
}

/**
 * Exact moments and range from the components' distributions, using their independence: a sum's
 * variance is the sum of variances, a product's follows from the factors' means and variances, a
 * maximum's distribution function is the product of the components' (a minimum's, of survivals).
 * The same figures as enumerating every outcome (the tests check that), without doing it.
 * Variances are central sums of non-negative terms, so a near-constant contract has an sd near 0
 * rather than the noise of E[X²] − E[X]².
 */
function statsOf(payoff: QuantGamePayoff, dists: readonly Dist[]): QuantGameStats {
  const mean = (d: Dist) => d.values.reduce((s, v, i) => s + v * (d.probs[i] as number), 0);
  const variance = (d: Dist, mu = mean(d)) =>
    d.values.reduce((s, v, i) => s + (v - mu) ** 2 * (d.probs[i] as number), 0);
  const lo = (d: Dist) => d.values[0] as number;
  const hi = (d: Dist) => d.values[d.values.length - 1] as number;
  let fair: number;
  let vari: number;
  let min: number;
  let max: number;
  switch (payoff) {
    case 'sum': {
      fair = dists.reduce((s, d) => s + mean(d), 0);
      vari = dists.reduce((s, d) => s + variance(d), 0);
      min = dists.reduce((s, d) => s + lo(d), 0);
      max = dists.reduce((s, d) => s + hi(d), 0);
      break;
    }
    case 'product': {
      let mu = 1;
      let v = 0;
      for (const d of dists) {
        const m = mean(d);
        const s2 = variance(d, m);
        v = v * s2 + v * m * m + s2 * mu * mu;
        mu *= m;
      }
      fair = mu;
      vari = v;
      min = Number.POSITIVE_INFINITY;
      max = Number.NEGATIVE_INFINITY;
      for (let mask = 0; mask < 1 << dists.length; mask++) {
        const p = dists.reduce((acc, d, i) => acc * (mask & (1 << i) ? hi(d) : lo(d)), 1);
        min = Math.min(min, p);
        max = Math.max(max, p);
      }
      break;
    }
    case 'max':
    case 'min': {
      const support = [...new Set(dists.flatMap((d) => d.values))].sort((a, b) => a - b);
      const up = payoff === 'max';
      const order = up ? support : [...support].reverse();
      const walk = dists.map((d) => ({ d, next: up ? 0 : d.values.length - 1, cum: 0 }));
      const pmf: Dist = { values: [], probs: [] };
      let prev = 0;
      for (const v of order) {
        let f = 1;
        for (const w of walk) {
          while (
            w.next >= 0 &&
            w.next < w.d.values.length &&
            (up ? (w.d.values[w.next] as number) <= v : (w.d.values[w.next] as number) >= v)
          ) {
            w.cum += w.d.probs[w.next] as number;
            w.next += up ? 1 : -1;
          }
          f *= w.cum;
        }
        pmf.values.push(v);
        pmf.probs.push(Math.max(0, f - prev));
        prev = f;
      }
      fair = mean(pmf);
      vari = variance(pmf, fair);
      const los = dists.map(lo);
      const his = dists.map(hi);
      min = up ? Math.max(...los) : Math.min(...los);
      max = up ? Math.max(...his) : Math.min(...his);
      break;
    }
  }
  return {
    fair: clean(fair),
    sd: clean(Math.sqrt(Math.max(0, vari))),
    min: clean(min),
    max: clean(max),
  };
}

export function gameStats(spec: Pick<QuantGameMechanics, 'components' | 'payoff'>): QuantGameStats {
  return statsOf(
    spec.payoff,
    spec.components.map((c) => distOf(c.faces)),
  );
}

export function gameConditional(
  spec: Pick<QuantGameMechanics, 'components' | 'payoff' | 'reveal'>,
  values: readonly number[],
  revealedCount: number,
): QuantGameStats {
  const shown = new Set(revealedComponents(spec, revealedCount));
  return statsOf(
    spec.payoff,
    spec.components.map((c, i) =>
      shown.has(i) ? { values: [values[i] as number], probs: [1] } : distOf(c.faces),
    ),
  );
}

/**
 * A fresh game over `values` (from `drawGame`): nothing shown, no quote, flat. Copies only the
 * mechanics and the title (never the counterparty notes, hints or explanation). Throws when the
 * values do not fit the components: that is the assembler's bug, not a step to refuse.
 */
export function createGameState(
  game: QuantGameMechanics & { title: string },
  values: readonly number[],
): QuantGameState {
  if (
    values.length !== game.components.length ||
    values.some((v, i) => !game.components[i]?.faces.includes(v))
  )
    throw new Error('the values do not fit the game’s components');
  return {
    title: game.title,
    spec: {
      components: game.components.map((c) => ({ label: c.label, faces: [...c.faces] })),
      payoff: game.payoff,
      reveal: [...game.reveal],
      tick: game.tick,
      maxSize: game.maxSize,
    },
    values: [...values],
    revealed: 0,
    quote: null,
    events: [],
    position: 0,
    cash: 0,
    settlement: null,
  };
}

export const QuantGameEntry = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('quote'),
    at: IsoDate,
    bid: z.number(),
    ask: z.number(),
    size: z.int(),
  }),
  z.object({
    kind: z.literal('trade'),
    at: IsoDate,
    candidateSide: QuantTradeSide,
    price: z.number(),
    quantity: z.int().min(1),
  }),
  z.object({
    kind: z.literal('reveal'),
    at: IsoDate,
    component: z.int().min(0),
    label: z.string(),
    value: z.number(),
  }),
  z.object({ kind: z.literal('settle'), at: IsoDate, value: z.number(), pnl: z.number() }),
]);
export type QuantGameEntry = z.infer<typeof QuantGameEntry>;

function gameEntry(state: QuantGameState, e: QuantGameEvent): QuantGameEntry {
  switch (e.kind) {
    case 'quote':
      return { kind: 'quote', at: e.at, bid: e.bid, ask: e.ask, size: e.size };
    case 'trade':
      return {
        kind: 'trade',
        at: e.at,
        candidateSide: candidateSideOf(e.interviewerSide),
        price: e.price,
        quantity: e.quantity,
      };
    case 'reveal':
      return {
        kind: 'reveal',
        at: e.at,
        component: e.component,
        label: state.spec.components[e.component]?.label ?? `#${e.component + 1}`,
        value: state.values[e.component] as number,
      };
    case 'settle':
      return { kind: 'settle', at: e.at, value: e.value, pnl: e.pnl };
  }
}

/**
 * Why a game transition was refused (each is also a `QuantRefusal`).
 *
 *  bad_quote          the quote fails `quoteProblem`
 *  quote_limit        the game already has `QUANT_GAME_MAX_QUOTES` quotes
 *  no_quote           a trade with no live quote
 *  bad_quantity       a trade's quantity is not a whole number in 1..the quote's size
 *  nothing_to_reveal  every component of `spec.reveal` is already shown
 *  game_settled       the game is settled (cannot happen through `advanceRound`: a game settles
 *                     only when its question closes)
 *  invalid            a trade's side that is neither `buy` nor `sell`
 */
export type QuantGameRefusal =
  | 'bad_quote'
  | 'quote_limit'
  | 'no_quote'
  | 'bad_quantity'
  | 'nothing_to_reveal'
  | 'game_settled'
  | 'invalid';

export type QuantGameAdvance =
  | { ok: true; state: QuantGameState; entry: QuantGameEntry }
  | { ok: false; reason: QuantGameRefusal };

export type QuantQuoteProblem = 'not_finite' | 'out_of_range' | 'off_tick' | 'crossed' | 'size';

export function quoteProblem(
  spec: Pick<QuantGameMechanics, 'tick' | 'maxSize'>,
  quote: { bid: unknown; ask: unknown; size: unknown },
): QuantQuoteProblem | null {
  const { bid, ask, size } = quote;
  if (
    typeof bid !== 'number' ||
    typeof ask !== 'number' ||
    typeof size !== 'number' ||
    !Number.isFinite(bid) ||
    !Number.isFinite(ask) ||
    !Number.isFinite(size)
  )
    return 'not_finite';
  if (Math.abs(bid) > QUANT_GAME_PRICE_MAX || Math.abs(ask) > QUANT_GAME_PRICE_MAX)
    return 'out_of_range';
  if (!isMultiple(bid, spec.tick) || !isMultiple(ask, spec.tick)) return 'off_tick';
  if (!(onTick(bid, spec.tick) < onTick(ask, spec.tick))) return 'crossed';
  if (!Number.isInteger(size) || size < 1 || size > spec.maxSize) return 'size';
  return null;
}

const quoteCount = (state: QuantGameState) => state.events.filter((e) => e.kind === 'quote').length;

const withEvent = (
  state: QuantGameState,
  event: QuantGameEvent,
  patch: Partial<QuantGameState>,
): QuantGameAdvance => {
  const next: QuantGameState = { ...state, ...patch, events: [...state.events, event] };
  return { ok: true, state: next, entry: gameEntry(next, event) };
};

export function postQuote(
  state: QuantGameState,
  quote: QuantGameQuote,
  now: Date,
): QuantGameAdvance {
  if (state.settlement) return { ok: false, reason: 'game_settled' };
  if (quoteCount(state) >= QUANT_GAME_MAX_QUOTES) return { ok: false, reason: 'quote_limit' };
  if (quoteProblem(state.spec, quote)) return { ok: false, reason: 'bad_quote' };
  const at = now.toISOString();
  const live = {
    bid: onTick(quote.bid, state.spec.tick),
    ask: onTick(quote.ask, state.spec.tick),
    size: quote.size,
    at,
  };
  return withEvent(state, { kind: 'quote', ...live }, { quote: live });
}

export interface QuantGameTrade {
  interviewerSide: QuantTradeSide;
  quantity: number;
}

/**
 * The interviewer trades against the live quote: `buy` at the ask (the candidate sells), `sell`
 * at the bid (the candidate buys). The quote is consumed whatever the quantity, so the candidate
 * must quote again.
 */
export function tradeQuote(
  state: QuantGameState,
  trade: QuantGameTrade,
  now: Date,
): QuantGameAdvance {
  if (state.settlement) return { ok: false, reason: 'game_settled' };
  if (trade.interviewerSide !== 'buy' && trade.interviewerSide !== 'sell')
    return { ok: false, reason: 'invalid' };
  const quote = state.quote;
  if (!quote) return { ok: false, reason: 'no_quote' };
  const q = trade.quantity;
  if (!Number.isInteger(q) || q < 1 || q > quote.size) return { ok: false, reason: 'bad_quantity' };
  const buys = trade.interviewerSide === 'buy';
  const price = buys ? quote.ask : quote.bid;
  return withEvent(
    state,
    {
      kind: 'trade',
      at: now.toISOString(),
      interviewerSide: trade.interviewerSide,
      price,
      quantity: q,
    },
    {
      quote: null,
      position: state.position + (buys ? -q : q),
      cash: roundPrice(state.cash + (buys ? price * q : -price * q)),
    },
  );
}

export function revealNext(state: QuantGameState, now: Date): QuantGameAdvance {
  if (state.settlement) return { ok: false, reason: 'game_settled' };
  const component = state.spec.reveal[state.revealed];
  if (component === undefined) return { ok: false, reason: 'nothing_to_reveal' };
  return withEvent(
    state,
    { kind: 'reveal', at: now.toISOString(), component },
    { revealed: state.revealed + 1, quote: null },
  );
}

export function settleGame(state: QuantGameState, now: Date): QuantGameAdvance {
  if (state.settlement) return { ok: false, reason: 'game_settled' };
  const at = now.toISOString();
  const value = gameValue(state.spec, state.values);
  const pnl = clean(state.cash + state.position * value);
  return withEvent(
    state,
    { kind: 'settle', at, value, pnl },
    { quote: null, settlement: { at, value, pnl } },
  );
}

/**
 * `QuantQuestionView.game`: what everyone in the pad sees of a game. Never a hidden value, the
 * public fair value or a mark-to-market figure: working out the fair value is the candidate's
 * task. Everything here happened in front of them.
 */
export const QuantGameView = z.object({
  title: z.string(),
  components: z.array(z.object({ label: z.string(), value: z.number().nullable() })),
  payoff: QuantGamePayoff,
  tick: z.number(),
  maxSize: z.int(),
  quote: QuantGameLiveQuote.nullable(),
  log: z.array(QuantGameEntry),
  position: z.int(),
  cash: z.number(),
  settlement: QuantGameSettlement.nullable(),
  quotesLeft: z.int().min(0),
});
export type QuantGameView = z.infer<typeof QuantGameView>;

export function gameView(state: QuantGameState): QuantGameView {
  const settled = state.settlement !== null;
  const shown = new Set(revealedComponents(state.spec, state.revealed));
  return {
    title: state.title,
    components: state.spec.components.map((c, i) => ({
      label: c.label,
      value: settled || shown.has(i) ? (state.values[i] ?? null) : null,
    })),
    payoff: state.spec.payoff,
    tick: state.spec.tick,
    maxSize: state.spec.maxSize,
    quote: state.quote && {
      bid: state.quote.bid,
      ask: state.quote.ask,
      size: state.quote.size,
      at: state.quote.at,
    },
    log: state.events.map((e) => gameEntry(state, e)),
    position: state.position,
    cash: state.cash,
    settlement: state.settlement && {
      at: state.settlement.at,
      value: state.settlement.value,
      pnl: state.settlement.pnl,
    },
    quotesLeft: Math.max(0, QUANT_GAME_MAX_QUOTES - quoteCount(state)),
  };
}

export const gameTrades = (view: Pick<QuantGameView, 'log'>) =>
  view.log.filter((e): e is Extract<QuantGameEntry, { kind: 'trade' }> => e.kind === 'trade');

/**
 * What the interviewer is told privately about a game (`gameBooks`): everything, worked out in
 * code so the model never has to. Edges are per contract and TO THE INTERVIEWER: `hitBid` is
 * selling at the candidate's bid (bid − value), `liftOffer` buying at their ask (value − ask);
 * positive means the trade is good for the interviewer against that value.
 */
export interface QuantGameBooks {
  title: string;
  components: { label: string; value: number; shown: boolean }[];
  payoff: QuantGamePayoff;
  tick: number;
  maxSize: number;
  revealed: number;
  nextReveal: { component: number; label: string } | null;
  quote:
    | (QuantGameLiveQuote & {
        mid: number;
        width: number;
        fairInside: boolean;
        hitBid: { vsFair: number; vsValue: number };
        liftOffer: { vsFair: number; vsValue: number };
      })
    | null;
  log: QuantGameEntry[];
  quotesPosted: number;
  quotesLeft: number;
  position: number;
  cash: number;
  fair: number;
  sd: number;
  min: number;
  max: number;
  value: number;
  markToFair: number;
  markToValue: number;
  settlement: QuantGameSettlement | null;
}

export function gameBooks(state: QuantGameState): QuantGameBooks {
  const now = gameConditional(state.spec, state.values, state.revealed);
  const value = gameValue(state.spec, state.values);
  const shown = new Set(revealedComponents(state.spec, state.revealed));
  const next = state.spec.reveal[state.revealed];
  const q = state.quote;
  const posted = quoteCount(state);
  return {
    title: state.title,
    components: state.spec.components.map((c, i) => ({
      label: c.label,
      value: state.values[i] as number,
      shown: shown.has(i),
    })),
    payoff: state.spec.payoff,
    tick: state.spec.tick,
    maxSize: state.spec.maxSize,
    revealed: state.revealed,
    nextReveal:
      next === undefined
        ? null
        : { component: next, label: state.spec.components[next]?.label ?? `#${next + 1}` },
    quote: q && {
      bid: q.bid,
      ask: q.ask,
      size: q.size,
      at: q.at,
      mid: clean((q.bid + q.ask) / 2),
      width: clean(q.ask - q.bid),
      fairInside: q.bid <= now.fair && now.fair <= q.ask,
      hitBid: { vsFair: clean(q.bid - now.fair), vsValue: clean(q.bid - value) },
      liftOffer: { vsFair: clean(now.fair - q.ask), vsValue: clean(value - q.ask) },
    },
    log: state.events.map((e) => gameEntry(state, e)),
    quotesPosted: posted,
    quotesLeft: Math.max(0, QUANT_GAME_MAX_QUOTES - posted),
    position: state.position,
    cash: state.cash,
    fair: now.fair,
    sd: now.sd,
    min: now.min,
    max: now.max,
    value,
    markToFair: clean(state.cash + state.position * now.fair),
    markToValue: clean(state.cash + state.position * value),
    settlement: state.settlement,
  };
}

export const QuantGameReview = z.object({
  title: z.string(),
  components: z.array(z.object({ label: z.string(), value: z.number() })),
  payoff: QuantGamePayoff,
  tick: z.number(),
  maxSize: z.int(),
  stats: QuantGameStats,
  value: z.number(),
  quotes: z.array(
    z.object({
      at: IsoDate,
      bid: z.number(),
      ask: z.number(),
      size: z.int(),
      mid: z.number(),
      width: z.number(),
      fair: z.number(),
      sd: z.number(),
      fairInside: z.boolean(),
      traded: z.boolean(),
    }),
  ),
  trades: z.array(
    z.object({
      at: IsoDate,
      candidateSide: QuantTradeSide,
      price: z.number(),
      quantity: z.int(),
      fair: z.number(),
      edgePerContract: z.number(),
      edge: z.number(),
    }),
  ),
  reveals: z.array(
    z.object({
      at: IsoDate,
      component: z.int(),
      label: z.string(),
      value: z.number(),
      fairBefore: z.number(),
      fairAfter: z.number(),
      midBefore: z.number().nullable(),
      midAfter: z.number().nullable(),
    }),
  ),
  finalPosition: z.int(),
  maxAbsPosition: z.int(),
  expectedEdge: z.number(),
  cash: z.number(),
  pnl: z.number(),
});
export type QuantGameReview = z.infer<typeof QuantGameReview>;

export function gameReview(state: QuantGameState): QuantGameReview {
  const fairs = Array.from({ length: state.spec.reveal.length + 1 }, (_, k) =>
    gameConditional(state.spec, state.values, k),
  );
  const fairAt = (k: number) => fairs[Math.min(k, fairs.length - 1)] as QuantGameStats;
  const value = state.settlement?.value ?? gameValue(state.spec, state.values);
  const quotes: QuantGameReview['quotes'] = [];
  const trades: QuantGameReview['trades'] = [];
  const reveals: QuantGameReview['reveals'] = [];
  let revealed = 0;
  let position = 0;
  let maxAbs = 0;
  let lastMid: number | null = null;
  let awaitingMid: QuantGameReview['reveals'][number] | null = null;
  let edgeTotal = 0;
  for (const e of state.events) {
    const now = fairAt(revealed);
    if (e.kind === 'quote') {
      const mid = clean((e.bid + e.ask) / 2);
      quotes.push({
        at: e.at,
        bid: e.bid,
        ask: e.ask,
        size: e.size,
        mid,
        width: clean(e.ask - e.bid),
        fair: now.fair,
        sd: now.sd,
        fairInside: e.bid <= now.fair && now.fair <= e.ask,
        traded: false,
      });
      if (awaitingMid) awaitingMid.midAfter = mid;
      awaitingMid = null;
      lastMid = mid;
    } else if (e.kind === 'trade') {
      const last = quotes[quotes.length - 1];
      if (last) last.traded = true;
      const side = candidateSideOf(e.interviewerSide);
      const per = clean(side === 'sell' ? e.price - now.fair : now.fair - e.price);
      const edge = clean(per * e.quantity);
      edgeTotal += edge;
      position += side === 'buy' ? e.quantity : -e.quantity;
      maxAbs = Math.max(maxAbs, Math.abs(position));
      trades.push({
        at: e.at,
        candidateSide: side,
        price: e.price,
        quantity: e.quantity,
        fair: now.fair,
        edgePerContract: per,
        edge,
      });
    } else if (e.kind === 'reveal') {
      revealed++;
      const r = {
        at: e.at,
        component: e.component,
        label: state.spec.components[e.component]?.label ?? `#${e.component + 1}`,
        value: state.values[e.component] as number,
        fairBefore: now.fair,
        fairAfter: fairAt(revealed).fair,
        midBefore: lastMid,
        midAfter: null,
      };
      reveals.push(r);
      awaitingMid = r;
    }
  }
  return {
    title: state.title,
    components: state.spec.components.map((c, i) => ({
      label: c.label,
      value: state.values[i] as number,
    })),
    payoff: state.spec.payoff,
    tick: state.spec.tick,
    maxSize: state.spec.maxSize,
    stats: fairAt(0),
    value,
    quotes,
    trades,
    reveals,
    finalPosition: state.position,
    maxAbsPosition: maxAbs,
    expectedEdge: clean(edgeTotal),
    cash: state.cash,
    pnl: state.settlement?.pnl ?? clean(state.cash + state.position * value),
  };
}

export const formatGameNumber = (x: number, decimals = PRICE_DECIMALS): string =>
  String(Number(x.toFixed(decimals)) + 0);

export const formatQuote = (q: QuantGameQuote): string =>
  `${formatGameNumber(q.bid)} bid, ${formatGameNumber(q.ask)} offered, ${q.size} ${q.size === 1 ? 'lot' : 'lots'}`;

export const gameSolution = (stats: QuantGameStats): string =>
  `Fair value ${formatGameNumber(stats.fair, 2)}, standard deviation ${formatGameNumber(stats.sd, 2)}, from ${formatGameNumber(stats.min, 2)} to ${formatGameNumber(stats.max, 2)}`;

export const PostQuantQuoteRequest = z.object({
  index: z.int().min(0),
  bid: z.number(),
  ask: z.number(),
  size: z.int(),
});
export type PostQuantQuoteRequest = z.infer<typeof PostQuantQuoteRequest>;
