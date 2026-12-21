import { describe, expect, it } from 'vitest';
import {
  candidateSideOf,
  createGameState,
  drawGame,
  gameBooks,
  gameConditional,
  gameTrades,
  gameValue,
  gameView,
  postQuote,
  QUANT_GAME_MAX_QUOTES,
  QUANT_GAME_PRICE_MAX,
  type QuantGameAdvance,
  type QuantGameMechanics,
  type QuantGameState,
  QuantGameState as QuantGameStateSchema,
  quoteProblem,
  revealNext,
  settleGame,
  tradeQuote,
} from '../src';

const T0 = Date.parse('2026-11-26T10:00:00.000Z');
const at = (sec: number) => new Date(T0 + sec * 1000);
const DIE = [1, 2, 3, 4, 5, 6];

const mech = (over: Partial<QuantGameMechanics> = {}): QuantGameMechanics & { title: string } => ({
  title: 'Three dice',
  components: [
    { label: 'Die 1', faces: DIE },
    { label: 'Die 2', faces: DIE },
    { label: 'Die 3', faces: DIE },
  ],
  payoff: 'sum',
  reveal: [0, 1],
  tick: 0.5,
  maxSize: 5,
  ...over,
});

function ok(res: QuantGameAdvance): QuantGameState {
  if (!res.ok) throw new Error(`refused: ${res.reason}`);
  expect(() => QuantGameStateSchema.parse(res.state)).not.toThrow();
  return res.state;
}
const refused = (res: QuantGameAdvance) => (res.ok ? 'accepted' : res.reason);

function enumerate(spec: QuantGameMechanics, values: number[], revealed: number) {
  const shown = new Set(spec.reveal.slice(0, revealed));
  const comps = spec.components.map((c, i) =>
    shown.has(i) ? [values[i] as number] : (c.faces as number[]),
  );
  let outcomes: { v: number[]; p: number }[] = [{ v: [], p: 1 }];
  for (const faces of comps)
    outcomes = outcomes.flatMap((o) =>
      faces.map((f) => ({ v: [...o.v, f], p: o.p / faces.length })),
    );
  const xs = outcomes.map((o) => ({ x: gameValue(spec, o.v), p: o.p }));
  const fair = xs.reduce((s, o) => s + o.x * o.p, 0);
  const sd = Math.sqrt(xs.reduce((s, o) => s + (o.x - fair) ** 2 * o.p, 0));
  return {
    fair,
    sd,
    min: Math.min(...xs.map((o) => o.x)),
    max: Math.max(...xs.map((o) => o.x)),
  };
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('gameStats and gameConditional', () => {
  it('agrees with enumerating every outcome, for any payoff, faces and reveals', () => {
    const rand = rng(7);
    for (let trial = 0; trial < 200; trial++) {
      const n = 1 + Math.floor(rand() * 4);
      const components = Array.from({ length: n }, (_, i) => ({
        label: `C${i}`,
        faces: Array.from(
          { length: 2 + Math.floor(rand() * 5) },
          () => Math.round((rand() * 20 - 8) * 4) / 4,
        ),
      }));
      const reveal = [...Array(n).keys()].filter(() => rand() < 0.6);
      const payoff = (['sum', 'product', 'max', 'min'] as const)[Math.floor(rand() * 4)] as
        | 'sum'
        | 'product'
        | 'max'
        | 'min';
      const spec = mech({ components, reveal, payoff });
      const values = drawGame(spec, rand);
      for (let k = 0; k <= reveal.length; k++) {
        const got = gameConditional(spec, values, k);
        const want = enumerate(spec, values, k);
        const tol = (x: number) => 1e-8 * Math.max(1, Math.abs(x));
        for (const key of ['fair', 'sd', 'min', 'max'] as const)
          expect(Math.abs(got[key] - want[key]), `${trial} ${payoff} ${key}`).toBeLessThanOrEqual(
            tol(want[key]),
          );
      }
    }
  });
});

describe('quotes', () => {
  const game = (over: Partial<QuantGameMechanics> = {}) => createGameState(mech(over), [6, 2, 5]);

  it('every quote problem, in the order they are checked', () => {
    const spec = game().spec;
    const p = (bid: unknown, ask: unknown, size: unknown) => quoteProblem(spec, { bid, ask, size });
    expect(p(9.5, 11.5, 1)).toBeNull();
    expect(p(Number.NaN, 11.5, 1)).toBe('not_finite');
    expect(p(9.5, Number.POSITIVE_INFINITY, 1)).toBe('not_finite');
    expect(p(9.5, 11.5, Number.NaN)).toBe('not_finite');
    expect(p('9.5', 11.5, 1)).toBe('not_finite');
    expect(p(9.5, QUANT_GAME_PRICE_MAX + 0.5, 1)).toBe('out_of_range');
    expect(p(-QUANT_GAME_PRICE_MAX - 0.5, 11.5, 1)).toBe('out_of_range');
    expect(p(-QUANT_GAME_PRICE_MAX, QUANT_GAME_PRICE_MAX, 1)).toBeNull();
    expect(p(9.4, 11.5, 1)).toBe('off_tick');
    expect(p(11.5, 11.5, 1)).toBe('crossed');
    expect(p(12, 11.5, 1)).toBe('crossed');
    expect(p(9.5, 11.5, 0)).toBe('size');
    expect(p(9.5, 11.5, 6)).toBe('size');
    expect(p(9.5, 11.5, 1.5)).toBe('size');
    expect(p(9.5, 11.5, 5)).toBeNull();
    for (const bad of [
      { bid: 11.5, ask: 11.5, size: 1 },
      { bid: 9.5, ask: 11.5, size: 0 },
      { bid: 9.4, ask: 11.5, size: 1 },
    ])
      expect(refused(postQuote(game(), bad, at(1)))).toBe('bad_quote');
  });

  it('at most QUANT_GAME_MAX_QUOTES quotes, so the log cannot grow without bound', () => {
    let s = game();
    for (let i = 0; i < QUANT_GAME_MAX_QUOTES; i++)
      s = ok(postQuote(s, { bid: 9.5, ask: 11.5, size: 1 }, at(i)));
    expect(gameView(s).quotesLeft).toBe(0);
    expect(refused(postQuote(s, { bid: 9.5, ask: 11.5, size: 1 }, at(999)))).toBe('quote_limit');
    s = ok(tradeQuote(s, { interviewerSide: 'buy', quantity: 1 }, at(1000)));
    s = ok(revealNext(s, at(1001)));
    s = ok(settleGame(s, at(1002)));
    expect(s.events.length).toBe(QUANT_GAME_MAX_QUOTES + 3);
  });
});

describe('trades, reveals and settlement', () => {
  const start = () => createGameState(mech(), [6, 2, 5]);

  it('position and cash from the candidate’s side through trades on both sides', () => {
    let s = start();
    s = ok(postQuote(s, { bid: 9.5, ask: 11.5, size: 2 }, at(1)));
    const lifted = tradeQuote(s, { interviewerSide: 'buy', quantity: 2 }, at(2));
    s = ok(lifted);
    expect(lifted.ok && lifted.entry).toEqual({
      kind: 'trade',
      at: at(2).toISOString(),
      candidateSide: 'sell',
      price: 11.5,
      quantity: 2,
    });
    expect([s.position, s.cash, s.quote]).toEqual([-2, 23, null]);
    expect(s.events.at(-1)).toMatchObject({ kind: 'trade', interviewerSide: 'buy', price: 11.5 });
    expect(refused(tradeQuote(s, { interviewerSide: 'buy', quantity: 1 }, at(3)))).toBe('no_quote');
    s = ok(postQuote(s, { bid: 10, ask: 11, size: 3 }, at(4)));
    s = ok(tradeQuote(s, { interviewerSide: 'sell', quantity: 3 }, at(5)));
    expect([s.position, s.cash]).toEqual([1, -7]);
    expect(candidateSideOf('buy')).toBe('sell');
    expect(candidateSideOf('sell')).toBe('buy');
    expect(gameTrades(gameView(s)).map((t) => [t.candidateSide, t.price, t.quantity])).toEqual([
      ['sell', 11.5, 2],
      ['buy', 10, 3],
    ]);
  });

  it('reveals follow the order, withdraw the quote, and run out', () => {
    let s = ok(postQuote(start(), { bid: 9.5, ask: 11.5, size: 1 }, at(1)));
    const first = revealNext(s, at(2));
    s = ok(first);
    expect(first.ok && first.entry).toEqual({
      kind: 'reveal',
      at: at(2).toISOString(),
      component: 0,
      label: 'Die 1',
      value: 6,
    });
    expect([s.revealed, s.quote]).toEqual([1, null]);
    s = ok(revealNext(s, at(3)));
    expect(refused(revealNext(s, at(4)))).toBe('nothing_to_reveal');
    expect(refused(revealNext(createGameState(mech({ reveal: [] }), [1, 2, 3]), at(1)))).toBe(
      'nothing_to_reveal',
    );
    const reversed = ok(revealNext(createGameState(mech({ reveal: [2, 0] }), [1, 2, 3]), at(1)));
    expect(gameView(reversed).components.map((c) => c.value)).toEqual([null, null, 3]);
  });

  it('settlement: P&L is cash + position × value; nothing moves afterwards', () => {
    let s = ok(postQuote(start(), { bid: 9.5, ask: 11.5, size: 2 }, at(1)));
    s = ok(tradeQuote(s, { interviewerSide: 'buy', quantity: 2 }, at(2)));
    s = ok(postQuote(s, { bid: 10, ask: 11, size: 1 }, at(3)));
    s = ok(settleGame(s, at(4)));
    expect(s.settlement).toEqual({ at: at(4).toISOString(), value: 13, pnl: 23 - 2 * 13 });
    expect(s.quote).toBeNull();
    const q = { bid: 9.5, ask: 11.5, size: 1 };
    expect(refused(postQuote(s, q, at(5)))).toBe('game_settled');
    expect(refused(tradeQuote(s, { interviewerSide: 'buy', quantity: 1 }, at(5)))).toBe(
      'game_settled',
    );
    expect(refused(revealNext(s, at(5)))).toBe('game_settled');
    expect(refused(settleGame(s, at(5)))).toBe('game_settled');
    expect(ok(settleGame(start(), at(1))).settlement?.pnl).toBe(0);
  });
});

describe('gameView', () => {
  const odd = mech({
    tick: 1,
    components: [
      { label: 'Die 1', faces: [1001, 2002, 3003] },
      { label: 'Die 2', faces: [4004, 5005, 6006] },
      { label: 'Die 3', faces: [7007, 8008, 9009] },
    ],
    reveal: [1],
  });
  const fresh = () => createGameState(odd, [2002, 6006, 9009]);

  it('shows no hidden value, fair value or mark before the settlement', () => {
    let s = ok(postQuote(fresh(), { bid: 15000, ask: 16000, size: 2 }, at(1)));
    s = ok(tradeQuote(s, { interviewerSide: 'sell', quantity: 2 }, at(2)));
    const hidden = (view: unknown) => {
      const json = JSON.stringify(view);
      expect(json).not.toMatch(/"(values|fair|sd|markToFair|markToValue|interviewerSide|spec)"/);
      expect(json).not.toContain('15015');
      expect(json).not.toContain('17017');
      return json;
    };
    let json = hidden(gameView(s));
    for (const v of ['2002', '6006', '9009']) expect(json).not.toContain(v);
    s = ok(revealNext(s, at(3)));
    json = hidden(gameView(s));
    expect(json).toContain('6006');
    for (const v of ['2002', '9009']) expect(json).not.toContain(v);
    expect(gameView(s).components).toEqual([
      { label: 'Die 1', value: null },
      { label: 'Die 2', value: 6006 },
      { label: 'Die 3', value: null },
    ]);
    s = ok(settleGame(s, at(4)));
    expect(gameView(s).components.map((c) => c.value)).toEqual([2002, 6006, 9009]);
    expect(gameView(s).settlement).toEqual({ at: at(4).toISOString(), value: 17017, pnl: 4034 });
  });
});

describe('gameBooks', () => {
  it('tells the interviewer the fair value now, the true value and both marks', () => {
    let s = createGameState(mech(), [6, 2, 5]);
    s = ok(postQuote(s, { bid: 9.5, ask: 11.5, size: 1 }, at(1)));
    s = ok(tradeQuote(s, { interviewerSide: 'buy', quantity: 1 }, at(2)));
    s = ok(revealNext(s, at(3)));
    s = ok(postQuote(s, { bid: 12.5, ask: 13.5, size: 2 }, at(4)));
    const b = gameBooks(s);
    expect(b).toMatchObject({
      revealed: 1,
      nextReveal: { component: 1, label: 'Die 2' },
      fair: 13,
      min: 8,
      max: 18,
      value: 13,
      position: -1,
      cash: 11.5,
      markToFair: -1.5,
      markToValue: -1.5,
      quotesPosted: 2,
      settlement: null,
    });
    expect(b.sd).toBeCloseTo(Math.sqrt(35 / 6), 9);
    expect(b.components).toEqual([
      { label: 'Die 1', value: 6, shown: true },
      { label: 'Die 2', value: 2, shown: false },
      { label: 'Die 3', value: 5, shown: false },
    ]);
    expect(b.quote).toMatchObject({
      mid: 13,
      width: 1,
      fairInside: true,
      hitBid: { vsFair: -0.5, vsValue: -0.5 },
      liftOffer: { vsFair: -0.5, vsValue: -0.5 },
    });
    s = ok(revealNext(s, at(5)));
    expect(gameBooks(s)).toMatchObject({ fair: 11.5, nextReveal: null, quote: null });
  });
});
