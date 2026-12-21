import {
  LIKELIHOOD_QUESTIONS,
  likelihood,
  likelihoodGapsOk,
  likelihoodQuestionMs,
  likelihoodValidEvents,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { type Rational, rat, ratEq } from '@/features/drill/logic';
import { COUNTDOWN_MS } from '../shell/logic';
import { TEMPLATES } from './events';
import {
  dealRun,
  FEEDBACK_MS,
  initRun,
  type RunAction,
  type RunState,
  resultOf,
  rightOrderOf,
  runReducer,
  scoreOf,
} from './logic';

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

const frac = (hits: number, total: number) => rat(hits, total);
function count<T>(space: Iterable<T>, ok: (x: T) => boolean): Rational {
  let hits = 0;
  let total = 0;
  for (const x of space) {
    total++;
    if (ok(x)) hits++;
  }
  return frac(hits, total);
}
const diceSpace = (n: number) =>
  (function* () {
    for (const s of sequences(n, 6)) yield s.map((x) => x + 1);
  })();
const coinSpace = (n: number) => sequences(n, 2);
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

const DECK = Array.from({ length: 52 }, (_, i) => ({ rank: i % 13, suit: Math.floor(i / 13) }));
function* orderedPairs<T>(xs: readonly T[]): Generator<[T, T]> {
  for (let i = 0; i < xs.length; i++)
    for (let j = 0; j < xs.length; j++) if (i !== j) yield [xs[i] as T, xs[j] as T];
}
function* orderedTriples<T>(xs: readonly T[]): Generator<[T, T, T]> {
  for (let i = 0; i < xs.length; i++)
    for (let j = 0; j < xs.length; j++)
      for (let k = 0; k < xs.length; k++)
        if (i !== j && j !== k && i !== k) yield [xs[i] as T, xs[j] as T, xs[k] as T];
}
function noneOf(good: number, k: number): Rational {
  let num = 1n;
  let den = 1n;
  for (let i = 0; i < k; i++) {
    num *= BigInt(52 - good - i);
    den *= BigInt(52 - i);
  }
  return rat(num, den);
}
const complement = (r: Rational) => rat(r.den - r.num, r.den);
const red = (c: { suit: number }) => c.suit < 2;
const balls = (r: number, b: number) => [
  ...Array.from({ length: r }, () => 'r'),
  ...Array.from({ length: b }, () => 'b'),
];

const BRUTE: Record<string, (p: readonly number[]) => Rational> = {
  'sum2-eq': ([s]) => count(diceSpace(2), (d) => sum(d) === s),
  'sum2-ge': ([s = 0]) => count(diceSpace(2), (d) => sum(d) >= s),
  'sum2-le': ([s = 0]) => count(diceSpace(2), (d) => sum(d) <= s),
  'sum3-eq': ([s]) => count(diceSpace(3), (d) => sum(d) === s),
  'sum3-ge': ([s = 0]) => count(diceSpace(3), (d) => sum(d) >= s),
  'sum3-le': ([s = 0]) => count(diceSpace(3), (d) => sum(d) <= s),
  'six-some': ([n = 0]) => count(diceSpace(n), (d) => d.includes(6)),
  'six-none': ([n = 0]) => count(diceSpace(n), (d) => !d.includes(6)),
  'dice-distinct': ([n = 0]) => count(diceSpace(n), (d) => new Set(d).size === n),
  'three-dice-match': ([k]) => count(diceSpace(3), (d) => 4 - new Set(d).size === k),
  'product-multiple': ([k = 1]) => count(diceSpace(2), ([a = 0, b = 0]) => (a * b) % k === 0),
  'product-gt': ([m = 0]) => count(diceSpace(2), ([a = 0, b = 0]) => a * b > m),
  'max2-eq': ([m]) => count(diceSpace(2), (d) => Math.max(...d) === m),
  'min2-eq': ([m]) => count(diceSpace(2), (d) => Math.min(...d) === m),
  'diff2-eq': ([d]) => count(diceSpace(2), ([a = 0, b = 0]) => Math.abs(a - b) === d),
  'heads-exactly': ([n = 0, k]) => count(coinSpace(n), (c) => sum(c) === k),
  'heads-at-least': ([n = 0, k = 0]) => count(coinSpace(n), (c) => sum(c) >= k),
  'no-hh': ([n = 0]) => count(coinSpace(n), (c) => !c.join('').includes('11')),
  'first-head': ([k = 0]) => count(coinSpace(k - 1), (c) => sum(c) === 0),
  'more-heads': ([n = 0]) => count(coinSpace(n), (c) => sum(c) > n - sum(c)),
  'two-cards': ([i]) =>
    count(
      orderedPairs(DECK),
      ([x, y]) =>
        [
          x.suit === y.suit,
          x.rank === y.rank,
          red(x) && red(y),
          red(x) !== red(y),
          x.suit === 0 && y.suit === 0,
          x.rank >= 10 && y.rank >= 10,
          x.suit === 0 || y.suit === 0,
        ][i ?? 0] === true,
    ),
  'card-higher': () => count(orderedPairs(DECK), ([x, y]) => (y.rank || 13) > (x.rank || 13)),
  'aces-some': ([k = 0]) => complement(noneOf(4, k)),
  'hearts-none': ([k = 0]) => noneOf(13, k),
  urn2: ([r = 0, b = 0, v]) =>
    count(orderedPairs(balls(r, b)), ([x, y]) =>
      v === 0 ? x === 'r' && y === 'r' : v === 1 ? x !== y : x === 'r' || y === 'r',
    ),
  urn3: ([r = 0, b = 0, v]) =>
    count(orderedTriples(balls(r, b)), (t) => {
      const reds = t.filter((x) => x === 'r').length;
      return v === 0 ? reds === 3 : v === 1 ? reds === 1 || reds === 2 : reds > 0;
    }),
  'die-beats': ([d = 0]) => count(diceSpace(2), ([a = 0, b = 0]) => a - b >= d),
  'coin-die': ([or, k = 0]) =>
    count(grid2(2, 6), ([c = 0, die = 0]) =>
      or ? c === 1 || die + 1 >= k : c === 1 && die + 1 >= k,
    ),
};
function grid2(a: number, b: number) {
  const out: number[][] = [];
  for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) out.push([i, j]);
  return out;
}

describe('the events', () => {
  it('gives every template’s exact probability, recomputed by enumeration over its whole range', () => {
    for (const t of TEMPLATES) {
      const brute = BRUTE[t.id];
      expect(brute, `no brute force for ${t.id}`).toBeDefined();
      if (!brute) continue;
      for (const p of t.params) {
        const got = t.prob(p);
        const want = brute(p);
        expect(
          ratEq(got, want),
          `${t.id}(${p}): ${got.num}/${got.den} vs ${want.num}/${want.den}`,
        ).toBe(true);
      }
    }
  });
});

describe('dealing', () => {
  for (const mode of ['standard', 'tight']) {
    it(`${mode}: every question meets the mode's rule, over 300 seeds`, () => {
      let mixedSettings = 0;
      let total = 0;
      let spreadSum = 0;
      const problems: string[] = [];
      const fail = (seed: number, q: number, what: string) => {
        if (problems.length < 10) problems.push(`seed ${seed}, question ${q + 1}: ${what}`);
      };
      for (let seed = 1; seed <= 300; seed++) {
        const run = dealRun(seed * 7919, mode);
        if (run.length !== LIKELIHOOD_QUESTIONS) fail(seed, 0, `${run.length} questions`);
        const used = new Set<string>();
        run.forEach((t, q) => {
          const ps = t.map((e) => e.p);
          if (!likelihoodValidEvents(ps)) fail(seed, q, 'out of range or equal');
          if (!likelihoodGapsOk(ps, mode)) fail(seed, q, 'breaks the gap rule');
          if (new Set(t.map((e) => e.template)).size !== 3) fail(seed, q, 'a template twice');
          for (const e of t) {
            if (used.has(e.key)) fail(seed, q, `${e.key} again`);
            used.add(e.key);
          }
          const order = rightOrderOf(t);
          if ([...order].sort().join() !== '0,1,2') fail(seed, q, 'order not a permutation');
          const fs = order.map((i) => Number(t[i]?.p.num) / Number(t[i]?.p.den));
          if (!((fs[0] ?? 0) > (fs[1] ?? 1) && (fs[1] ?? 0) > (fs[2] ?? 1)))
            fail(seed, q, 'order not most likely first');
          spreadSum += ((fs[0] ?? 0) - (fs[2] ?? 0)) * 100;
          if (new Set(t.map((e) => e.setting)).size >= 2) mixedSettings++;
          total++;
        });
      }
      expect(problems).toEqual([]);
      expect(total).toBe(300 * LIKELIHOOD_QUESTIONS);
      expect(mixedSettings / total).toBeGreaterThan(0.9);
      expect(spreadSum / total).toBeLessThan(mode === 'tight' ? 8 : 25);
    });
  }
});

const play = (s: RunState, ...actions: RunAction[]) => actions.reduce(runReducer, s);
const tick = (now: number): RunAction => ({ type: 'tick', now });
const picks = (...cards: number[]): RunAction[] => cards.map((card) => ({ type: 'pick', card }));

function runThrough(
  mode: string,
  seed: number,
  decide: (i: number, right: number[]) => 'right' | 'wrong' | 'skip' | 'wait',
  gap = 2500,
) {
  let now = COUNTDOWN_MS;
  let s = runReducer(initRun(mode, seed, 0), tick(now));
  const shown: number[] = [];
  for (let i = 0; s.phase !== 'over' && i < 40; i++) {
    expect(s.phase).toBe('question');
    expect(s.index).toBe(i);
    const t = s.questions[s.index];
    if (!t) throw new Error('no question');
    const right = rightOrderOf(t);
    const what = decide(i, right);
    if (what === 'wait') {
      now += likelihoodQuestionMs(mode);
      s = runReducer(s, tick(now));
    } else {
      now += gap;
      if (what === 'skip') s = runReducer(s, { type: 'skip', now });
      else {
        const order = what === 'right' ? right : [right[1] ?? 0, right[0] ?? 0, right[2] ?? 0];
        s = play(s, ...picks(order[0] ?? 0, order[1] ?? 0), { type: 'submit', now });
      }
    }
    expect(s.phase).toBe('feedback');
    shown.push(scoreOf(s));
    now += FEEDBACK_MS;
    s = runReducer(s, tick(now));
  }
  return { s, now, shown };
}

function accepted(s: RunState, mode: string, elapsed: number) {
  const result = resultOf(s);
  expect(result).not.toBeNull();
  expect(likelihood.result.safeParse(result).success).toBe(true);
  expect(likelihood.check?.(result as never, mode, elapsed)).toEqual([]);
  expect(JSON.parse(JSON.stringify(result))).toEqual(result);
  return result as NonNullable<ReturnType<typeof resultOf>>;
}

describe('the run', () => {
  for (const mode of ['standard', 'tight']) {
    it(`${mode}: a perfect run scores every question`, () => {
      const { s, now, shown } = runThrough(mode, 5, () => 'right');
      expect(s.phase).toBe('over');
      const result = accepted(s, mode, now);
      expect(result.questions).toHaveLength(LIKELIHOOD_QUESTIONS);
      expect(likelihood.score(result, mode)).toBe(LIKELIHOOD_QUESTIONS);
      expect(shown.at(-1)).toBe(LIKELIHOOD_QUESTIONS);
    });
  }
});
