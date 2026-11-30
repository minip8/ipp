import {
  BEST_BET_ROUNDS,
  BEST_BET_TEXT_MAX,
  bestBet,
  bestBetEdgesOk,
  bestBetEv,
  bestBetGapOk,
  bestBetRoundMs,
  bestBetRoundPoints,
  bestBetValidWager,
  bestBetWagerCount,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import { CHANCE_KINDS, CHANCE_TEMPLATES, CHANCES } from './chances';
import {
  bestOf,
  chanceText,
  type DealtRound,
  dealRun,
  evText,
  FEEDBACK_MS,
  initRun,
  isFavourite,
  isLongShot,
  type RunAction,
  type RunState,
  recordOf,
  resultOf,
  reviewOf,
  runReducer,
  scoreOf,
  workedEv,
} from './logic';

// ---------------------------------------------------------------- brute force

/** Every sequence of `n` values from `0 … k−1`. */
function* sequences(n: number, k: number): Generator<number[]> {
  const xs = Array.from({ length: n }, () => 0);
  while (true) {
    yield xs;
    let i = n - 1;
    while (i >= 0 && xs[i] === k - 1) xs[i--] = 0;
    if (i < 0) return;
    xs[i] = (xs[i] ?? 0) + 1;
  }
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
function count<T>(space: Iterable<T>, ok: (x: T) => boolean): [number, number] {
  let hits = 0;
  let total = 0;
  for (const x of space) {
    total++;
    if (ok(x)) hits++;
  }
  const g = gcd(hits, total);
  return [hits / g, total / g];
}
const dice = (n: number) =>
  (function* () {
    for (const s of sequences(n, 6)) yield s.map((x) => x + 1);
  })();
const coins = (n: number) => sequences(n, 2); // 1 is heads
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** Rank 0–12 (0 an ace, 9 a ten, 10–12 face cards), suit 0–3 (0 hearts, 1 diamonds: red; 3 spades). */
const DECK = Array.from({ length: 52 }, (_, i) => ({ rank: i % 13, suit: Math.floor(i / 13) }));
type Card = (typeof DECK)[number];
function* orderedPairs<T>(xs: readonly T[]): Generator<[T, T]> {
  for (let i = 0; i < xs.length; i++)
    for (let j = 0; j < xs.length; j++) if (i !== j) yield [xs[i] as T, xs[j] as T];
}
const red = (c: Card) => c.suit < 2;
const face = (c: Card) => c.rank >= 10;
const ONE_CARD: ((c: Card) => boolean)[] = [
  (c) => c.suit === 0,
  red,
  (c) => c.rank === 0,
  face,
  (c) => c.suit === 0 || face(c),
  (c) => c.suit !== 0,
  (c) => c.rank === 0 || c.rank >= 9,
  (c) => red(c) && face(c),
  (c) => c.rank >= 1 && c.rank <= 9,
  (c) => c.rank === 0 || c.rank === 12,
  (c) => !face(c),
  (c) => c.suit === 3 || c.rank === 0,
];
const TWO_CARDS: ((x: Card, y: Card) => boolean)[] = [
  (x, y) => red(x) && red(y),
  (x, y) => x.suit === 0 && y.suit === 0,
  (x, y) => x.suit === y.suit,
  (x, y) => x.rank === y.rank,
  (x, y) => x.rank === 0 || y.rank === 0,
  (x, y) => !(red(x) && red(y)),
  (x, y) => x.suit !== y.suit,
];

const BRUTE: Record<string, (p: readonly number[]) => [number, number]> = {
  percent: ([k = 0]) => count(sequences(1, 100), ([x = 0]) => x < k),
  in: ([k = 0, n = 1]) => count(sequences(1, n), ([x = 0]) => x < k),
  'die-at-least': ([k = 0]) => count(dice(1), ([d = 0]) => d >= k),
  'die-six': () => count(dice(1), ([d]) => d === 6),
  'sum2-eq': ([s]) => count(dice(2), (d) => sum(d) === s),
  'sum2-ge': ([s = 0]) => count(dice(2), (d) => sum(d) >= s),
  doubles: () => count(dice(2), ([a, b]) => a === b),
  'six-some': ([n = 0]) => count(dice(n), (d) => d.includes(6)),
  'six-none': ([n = 0]) => count(dice(n), (d) => !d.includes(6)),
  'heads-all': ([n = 0]) => count(coins(n), (c) => sum(c) === n),
  'heads-some': ([n = 0]) => count(coins(n), (c) => sum(c) > 0),
  'heads-exactly': ([n = 0, k]) => count(coins(n), (c) => sum(c) === k),
  'heads-at-least': ([n = 0, k = 0]) => count(coins(n), (c) => sum(c) >= k),
  card: ([i = 0]) => count(DECK, (c) => ONE_CARD[i]?.(c) === true),
  'two-cards': ([i = 0]) => count(orderedPairs(DECK), ([x, y]) => TWO_CARDS[i]?.(x, y) === true),
};

describe('the chances', () => {
  it('gives every chance’s exact probability, recomputed by enumeration', () => {
    const wrong: string[] = [];
    for (const c of CHANCES) {
      const brute = BRUTE[c.template];
      if (!brute) {
        wrong.push(`no brute force for ${c.template}`);
        continue;
      }
      const [num, den] = brute(c.params);
      if (num !== c.num || den !== c.den)
        wrong.push(`${c.key}: ${c.num}/${c.den} vs ${num}/${den}`);
    }
    expect(wrong).toEqual([]);
    expect(new Set(CHANCE_TEMPLATES.map((t) => t.kind))).toEqual(new Set(CHANCE_KINDS));
  });

  it('says each chance in a short phrase, never the same words twice, strictly between 0 and 1', () => {
    const texts = new Set<string>();
    const bad: string[] = [];
    for (const c of CHANCES) {
      if (c.text.length > Math.min(45, BEST_BET_TEXT_MAX)) bad.push(`${c.text} is long`);
      if (!/^(if|with) [a-z0-9]/.test(c.text) || /undefined|NaN|\b1 heads\b/.test(c.text))
        bad.push(c.text);
      if (/\ba (8|11|18)\b/.test(c.text)) bad.push(`${c.text}: an`);
      if (texts.has(c.text)) bad.push(`${c.text} twice`);
      texts.add(c.text);
      if (!(c.num >= 1 && c.num < c.den && c.den <= 1000)) bad.push(`${c.key} out of range`);
    }
    expect(bad).toEqual([]);
    expect(CHANCES.length).toBeGreaterThan(100);
  });
});

describe('dealing', () => {
  const keys = (seed: number, mode: string) =>
    dealRun(seed, mode).map((r) => r.map((w) => `${w.key}/${w.stake}/${w.payout}`).join('|'));

  it('is the same run for the same seed and mode, and another for another', () => {
    expect(keys(7, 'standard')).toEqual(keys(7, 'standard'));
    expect(keys(7, 'standard')).not.toEqual(keys(8, 'standard'));
    expect(keys(7, 'four-wagers')).not.toEqual(keys(7, 'standard'));
  });

  for (const mode of ['standard', 'four-wagers']) {
    it(`${mode}: every round meets the mode's rule, over 200 seeds`, () => {
      const problems: string[] = [];
      const fail = (seed: number, q: number, what: string) => {
        if (problems.length < 10) problems.push(`seed ${seed}, round ${q + 1}: ${what}`);
      };
      let total = 0;
      let passes = 0;
      let traps = 0;
      let bestLongShots = 0;
      let bestFavourites = 0;
      const bestAt = [0, 0, 0, 0];
      const passesPerRun = new Set<number>();
      for (let seed = 1; seed <= 200; seed++) {
        const run = dealRun(seed * 7919, mode);
        if (run.length !== BEST_BET_ROUNDS) fail(seed, 0, `${run.length} rounds`);
        const used = new Set<string>();
        let runPasses = 0;
        run.forEach((round, q) => {
          total++;
          if (round.length !== bestBetWagerCount(mode)) fail(seed, q, `${round.length} wagers`);
          if (!round.every(bestBetValidWager)) fail(seed, q, 'a wager that is not a gamble');
          if (!bestBetEdgesOk(round)) fail(seed, q, 'a wager too close to even');
          if (!bestBetGapOk(round, mode)) fail(seed, q, 'breaks the gap rule');
          if (new Set(round.map((w) => w.kind)).size !== round.length)
            fail(seed, q, 'two wagers of one kind');
          for (const w of round) {
            if (used.has(w.key)) fail(seed, q, `${w.key} again`);
            used.add(w.key);
          }
          const best = bestOf(round);
          if (best === 'pass') {
            passes++;
            runPasses++;
          } else {
            bestAt[best] = (bestAt[best] ?? 0) + 1;
            const w = round[best];
            if (w && isLongShot(w)) bestLongShots++;
            if (w && isFavourite(w)) bestFavourites++;
          }
          const losing = round.filter((w) => bestBetEv(w).num < 0);
          if (losing.some((w) => isLongShot(w) || isFavourite(w))) traps++;
        });
        passesPerRun.add(runPasses);
      }
      expect(problems).toEqual([]);
      // A fifth to a third of rounds are a pass, and every run has a few.
      expect(passes / total).toBeGreaterThan(0.18);
      expect(passes / total).toBeLessThan(0.3);
      expect([...passesPerRun].sort()).toEqual([2, 3, 4]);
      // Most rounds hold a trap; a long shot or a favourite is sometimes the best too.
      expect(traps / total).toBeGreaterThan(0.6);
      expect(bestLongShots).toBeGreaterThan(total * 0.03);
      expect(bestFavourites).toBeGreaterThan(total * 0.03);
      // The best sits anywhere.
      const slots = bestBetWagerCount(mode);
      for (let i = 0; i < slots; i++)
        expect(bestAt[i] ?? 0).toBeGreaterThan(((total - passes) / slots) * 0.7);
    });
  }
});

// ---------------------------------------------------------------- the run

const play = (s: RunState, ...actions: RunAction[]) => actions.reduce(runReducer, s);
const tick = (now: number): RunAction => ({ type: 'tick', now });
const started = (mode = 'standard', seed = 11) =>
  runReducer(initRun(mode, seed, 0), tick(COUNTDOWN_MS));

/** A choice by plan: the best, a positive wager that is not the best, a losing one, or pass. */
function choiceFor(round: DealtRound, plan: Plan): number | 'pass' | null {
  const best = bestOf(round);
  if (plan === 'best') return best;
  if (plan === 'pass') return 'pass';
  const i = round.findIndex((w, k) => k !== best && bestBetEv(w).num < 0 === (plan === 'lose'));
  return i >= 0 ? i : null;
}
type Plan = 'best' | 'short' | 'lose' | 'pass' | 'wait';

describe('choosing', () => {
  it('takes a choice only while a round is up, and only of a wager it has', () => {
    let s = initRun('standard', 11, 0);
    expect(runReducer(s, { type: 'choose', choice: 0, now: 100 })).toBe(s);
    s = runReducer(s, tick(COUNTDOWN_MS));
    expect([s.phase, s.phaseAt, s.frame]).toEqual(['round', COUNTDOWN_MS, 25]);
    expect(runReducer(s, { type: 'choose', choice: 3, now: 4000 })).toBe(s);
    expect(runReducer(s, { type: 'choose', choice: -1, now: 4000 })).toBe(s);
    expect(runReducer(s, { type: 'choose', choice: 0.5, now: 4000 })).toBe(s);
    s = runReducer(s, { type: 'choose', choice: 2, now: COUNTDOWN_MS + 4321.4 });
    expect(s.phase).toBe('feedback');
    expect(s.answers[0]).toMatchObject({ choice: 2, ms: 4321 });
    expect(s.answers[0]?.wagers[0]).not.toHaveProperty('key');
    expect(runReducer(s, { type: 'choose', choice: 1, now: COUNTDOWN_MS + 5000 })).toBe(s);
  });

  it('counts the clock down by the second, and a tick that changes nothing is the same state', () => {
    let s = started('four-wagers');
    expect(s.frame).toBe(30);
    expect(runReducer(s, tick(COUNTDOWN_MS + 500))).toBe(s);
    s = runReducer(s, tick(COUNTDOWN_MS + 1000));
    expect(s.frame).toBe(29);
  });

  it('times out at the clock exactly, even when the tick comes late', () => {
    let s = started('standard');
    s = runReducer(s, tick(COUNTDOWN_MS + 25_000 + FEEDBACK_MS + 10));
    expect(s.answers[0]).toMatchObject({ choice: 'timed-out', ms: 25_000 });
    expect([s.phase, s.index, s.phaseAt]).toEqual([
      'round',
      1,
      COUNTDOWN_MS + 25_000 + FEEDBACK_MS,
    ]);
    s = runReducer(s, { type: 'choose', choice: 'pass', now: s.phaseAt + 25_001 });
    expect(s.answers[1]).toMatchObject({ choice: 'timed-out', ms: 25_000 });
  });

  it('reports nothing when stopped before a choice, and what was chosen after one', () => {
    let s = runReducer(initRun('standard', 3, 0), { type: 'stop' });
    expect([s.phase, resultOf(s)]).toEqual(['over', null]);
    expect(runReducer(s, tick(99_999))).toBe(s);
    s = started();
    s = play(s, { type: 'choose', choice: 'pass', now: COUNTDOWN_MS + 1200 }, { type: 'stop' });
    expect(resultOf(s)?.rounds).toHaveLength(1);
  });
});

/** A whole run: each round decided by `decide`, `gap` ms after it appears. */
function runThrough(mode: string, seed: number, decide: (i: number) => Plan, gap = 4000) {
  let now = COUNTDOWN_MS;
  let s = runReducer(initRun(mode, seed, 0), tick(now));
  const plans: Plan[] = [];
  for (let i = 0; s.phase !== 'over' && i < 40; i++) {
    const round = s.rounds[s.index];
    if (s.phase !== 'round' || !round) throw new Error(`not a round at ${i}`);
    let plan = decide(i);
    let choice = plan === 'wait' ? null : choiceFor(round, plan);
    // A round with no such wager: take the best instead.
    if (plan !== 'wait' && choice === null) {
      plan = 'best';
      choice = bestOf(round);
    }
    plans.push(plan);
    if (choice === null) {
      now += bestBetRoundMs(mode);
      s = runReducer(s, tick(now));
    } else {
      now += gap;
      s = runReducer(s, { type: 'choose', choice, now });
    }
    now += FEEDBACK_MS;
    s = runReducer(s, tick(now));
  }
  return { s, now, plans };
}

function accepted(s: RunState, mode: string, elapsed: number) {
  const result = resultOf(s);
  expect(result).not.toBeNull();
  expect(bestBet.result.safeParse(result).success).toBe(true);
  expect(bestBet.check?.(result as never, mode, elapsed)).toEqual([]);
  expect(JSON.parse(JSON.stringify(result))).toEqual(result);
  return result as NonNullable<ReturnType<typeof resultOf>>;
}

describe('the run', () => {
  for (const mode of ['standard', 'four-wagers']) {
    it(`${mode}: the best choice every round scores 100 a round`, () => {
      const { s, now } = runThrough(mode, 5, () => 'best');
      expect(s.phase).toBe('over');
      const result = accepted(s, mode, now);
      expect(result.rounds).toHaveLength(BEST_BET_ROUNDS);
      expect(bestBet.score(result, mode)).toBe(BEST_BET_ROUNDS * 100);
      expect(scoreOf(s)).toBe(BEST_BET_ROUNDS * 100);
      const r = reviewOf(result);
      expect(r.tally.best).toBe(BEST_BET_ROUNDS);
      expect(r.captured).toBeCloseTo(r.available, 9);
    });

    it(`${mode}: worse wagers score their share, losing ones and missed passes cost`, () => {
      const order: Plan[] = ['best', 'short', 'lose', 'pass', 'wait'];
      const { s, now, plans } = runThrough(mode, 9, (i) => order[i % order.length] ?? 'best');
      const result = accepted(s, mode, now);
      const r = reviewOf(result);
      const sumOf = (p: Plan) =>
        r.rounds.filter((_, i) => plans[i] === p).reduce((a, x) => a + x.points, 0);
      const n = (p: Plan) => plans.filter((x) => x === p).length;
      expect(sumOf('best')).toBe(n('best') * 100);
      expect(sumOf('lose')).toBe(n('lose') * -50);
      expect(sumOf('wait')).toBe(0);
      for (const [i, x] of r.rounds.entries()) {
        if (plans[i] === 'short') expect(x.points > 0 && x.points < 100).toBe(true);
        if (plans[i] === 'pass') expect(x.points).toBe(x.best === 'pass' ? 100 : 0);
      }
      expect(r.tally.timedOut).toBe(n('wait'));
      expect(r.tally.losing).toBe(n('lose'));
      expect(r.score).toBe(bestBet.score(result, mode));
      expect(r.captured).toBeLessThan(r.available);
    });
  }

  it('cannot be beaten by pressing one key', () => {
    const always = (choice: number | 'pass') => {
      let total = 0;
      for (let seed = 1; seed <= 20; seed++)
        for (const round of dealRun(seed, 'standard'))
          total += bestBetRoundPoints(recordOf(round, choice, 1000));
      return total / 20;
    };
    // Of 1200 a run: always passing, or always taking one slot, earns little.
    expect(always('pass')).toBeLessThan(400);
    for (const slot of [0, 1, 2]) expect(always(slot)).toBeLessThan(400);
  });
});

describe('showing the numbers', () => {
  it('writes EVs signed to the cent, and each wager’s working', () => {
    expect(evText({ num: 25, den: 6 })).toBe('+$4.17');
    expect(evText({ num: -12, den: 6 })).toBe('−$2.00');
    expect(evText(0)).toBe('$0');
    const w = { text: 'with a 35% chance', num: 7, den: 20, stake: 20, payout: 1200 };
    expect(chanceText(w)).toBe('35%');
    expect(workedEv(w)).toBe('35% × $1,200 − $20 = +$400.00');
    expect(workedEv({ text: 'if two dice sum to 7', num: 1, den: 6, stake: 20, payout: 90 })).toBe(
      '1/6 × $90 − $20 = −$5.00',
    );
  });
});
