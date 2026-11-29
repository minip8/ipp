import {
  LIKELIHOOD_QUESTIONS,
  LIKELIHOOD_TEXT_MAX,
  likelihood,
  likelihoodGapsOk,
  likelihoodQuestionMs,
  likelihoodValidEvents,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { type Rational, rat, ratEq } from '@/features/drill/logic';
import { COUNTDOWN_MS } from '../shell/logic';
import { LIBRARY, TEMPLATES } from './events';
import {
  anchorFigures,
  dealRun,
  FEEDBACK_MS,
  GUESS_BLIND,
  GUESS_KNOWING_TOP,
  initRun,
  percent,
  pickCard,
  type RunAction,
  type RunState,
  resultOf,
  reviewOf,
  rightOrderOf,
  runReducer,
  scoreOf,
  shortFraction,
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
/** Dice faces 1–6 of `n` dice. */
const diceSpace = (n: number) =>
  (function* () {
    for (const s of sequences(n, 6)) yield s.map((x) => x + 1);
  })();
const coinSpace = (n: number) => sequences(n, 2); // 1 is heads
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** The deck: rank 0–12 (0 an ace, 10–12 face cards), suit 0–3 (0 hearts, 1 diamonds: red). */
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
/** No card of `good` among `k` dealt: draw by draw. */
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
  // Flip on to k − 1: the first head is at k or later when those are all tails.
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
  // Aces high: rank 0 counts as 13.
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
  it('has at least twenty templates, each with events in range', () => {
    expect(TEMPLATES.length).toBeGreaterThanOrEqual(20);
    for (const t of TEMPLATES)
      expect(
        LIBRARY.some((e) => e.template === t.id),
        t.id,
      ).toBe(true);
    expect(new Set(TEMPLATES.map((t) => t.setting))).toEqual(
      new Set(['dice', 'coins', 'cards', 'urns', 'mixed']),
    );
  });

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

  it('says each event in one short sentence, never the same words for two events', () => {
    const texts = new Set<string>();
    for (const e of LIBRARY) {
      expect(e.text.length, e.text).toBeLessThanOrEqual(Math.min(80, LIKELIHOOD_TEXT_MAX));
      expect(e.text).toMatch(/^[A-Z0-9][^.]*:[^.]*\.$/);
      expect(e.text).not.toMatch(/undefined|NaN|\b1 times\b|\b1 heads\b/);
      expect(texts.has(e.text), e.text).toBe(false);
      texts.add(e.text);
      expect(e.p.num * 50n >= e.p.den && e.p.num * 50n <= e.p.den * 49n).toBe(true);
    }
    expect(LIBRARY.length).toBeGreaterThan(200);
  });
});

describe('dealing', () => {
  it('is the same run for the same seed and mode, and another for another', () => {
    const keys = (seed: number, mode: string) =>
      dealRun(seed, mode).map((t) => t.map((e) => e.key).join('|'));
    expect(keys(7, 'standard')).toEqual(keys(7, 'standard'));
    expect(keys(7, 'standard')).not.toEqual(keys(8, 'standard'));
    expect(keys(7, 'tight')).not.toEqual(keys(7, 'standard'));
  });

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
      // Mostly different settings, and close enough to be a comparison worth making.
      expect(mixedSettings / total).toBeGreaterThan(0.9);
      expect(spreadSum / total).toBeLessThan(mode === 'tight' ? 8 : 25);
    });
  }
});

// ---------------------------------------------------------------- the run

const play = (s: RunState, ...actions: RunAction[]) => actions.reduce(runReducer, s);
const tick = (now: number): RunAction => ({ type: 'tick', now });
const picks = (...cards: number[]): RunAction[] => cards.map((card) => ({ type: 'pick', card }));
const started = (mode = 'standard', seed = 11) =>
  runReducer(initRun(mode, seed, 0), tick(COUNTDOWN_MS));

describe('ranking', () => {
  it('ranks in tap order, fills in the third, and unranks from a tapped card on', () => {
    expect(pickCard([], 2)).toEqual([2]);
    expect(pickCard([2], 0)).toEqual([2, 0, 1]);
    expect(pickCard([2, 0, 1], 0)).toEqual([2]);
    expect(pickCard([2, 0, 1], 2)).toEqual([]);
    // Taking off the filled-in third leaves two; tapping it again ranks it third.
    expect(pickCard([2, 0, 1], 1)).toEqual([2, 0]);
    expect(pickCard([2, 0], 1)).toEqual([2, 0, 1]);
  });

  it('takes picks only while a question is up; Backspace takes off the last; Submit needs all three', () => {
    let s = initRun('standard', 11, 0);
    expect(play(s, ...picks(0, 1))).toBe(s);
    s = runReducer(s, tick(COUNTDOWN_MS));
    expect([s.phase, s.phaseAt, s.frame]).toEqual(['question', COUNTDOWN_MS, 60]);
    expect(runReducer(s, { type: 'pick', card: 3 })).toBe(s);
    expect(runReducer(s, { type: 'backspace' })).toBe(s);
    s = play(s, ...picks(1));
    expect(s.picked).toEqual([1]);
    expect(runReducer(s, { type: 'submit', now: 4000 })).toBe(s);
    s = play(s, ...picks(2));
    expect(s.picked).toEqual([1, 2, 0]);
    s = runReducer(s, { type: 'backspace' });
    expect(s.picked).toEqual([1, 2]);
    expect(runReducer(s, { type: 'submit', now: 4000 })).toBe(s);
    s = play(s, { type: 'backspace' }, { type: 'backspace' }, ...picks(0, 2));
    expect(s.picked).toEqual([0, 2, 1]);
    s = runReducer(s, { type: 'submit', now: COUNTDOWN_MS + 4321.4 });
    expect(s.phase).toBe('feedback');
    expect(s.answers[0]).toMatchObject({ answer: [0, 2, 1], ms: 4321 });
    expect(play(s, ...picks(1))).toBe(s);
  });

  it('counts the clock down by the second, and a tick that changes nothing is the same state', () => {
    let s = started();
    expect(runReducer(s, tick(COUNTDOWN_MS + 500))).toBe(s);
    s = runReducer(s, tick(COUNTDOWN_MS + 1000));
    expect(s.frame).toBe(59);
    s = runReducer(s, tick(COUNTDOWN_MS + 50_500));
    expect(s.frame).toBe(10);
  });
});

/** A whole run: each question answered by `decide`, `gap` ms after it appears. */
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
  // The result survives JSON (bigints never leak into it).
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

    it(`${mode}: wrong orders cost a point, skips and timeouts nothing`, () => {
      const plan = ['right', 'wrong', 'skip', 'wait', 'wrong'] as const;
      const { s, now, shown } = runThrough(mode, 9, (i) => plan[i % plan.length] ?? 'right');
      const result = accepted(s, mode, now);
      // Three rounds of the plan: 3 right, 6 wrong, 3 skipped, 3 timed out.
      expect(likelihood.score(result, mode)).toBe(-3);
      expect(shown).toEqual([1, 0, 0, 0, -1, 0, -1, -1, -1, -2, -1, -2, -2, -2, -3]);
      const r = reviewOf(result);
      expect(r.tally).toEqual({ right: 3, wrong: 6, skipped: 3, timedOut: 3 });
      expect(result.questions[3]).toMatchObject({
        answer: 'timed-out',
        ms: likelihoodQuestionMs(mode),
      });
      // Each wrong order here swaps the top two: one swapped pair each.
      expect(r.swaps.reduce((a, b) => a + b, 0)).toBe(6);
      expect(r.questions.filter((q) => !q.correct)).toHaveLength(12);
    });
  }

  it('times out at the clock exactly, even when the tick comes late', () => {
    let s = started('tight');
    s = play(s, ...picks(0, 1));
    // The next tick is long after: the question timed out at 40 s, its mark has gone, the next is up.
    s = runReducer(s, tick(COUNTDOWN_MS + 40_000 + FEEDBACK_MS + 10));
    expect(s.answers).toHaveLength(1);
    expect(s.answers[0]).toMatchObject({ answer: 'timed-out', ms: 40_000 });
    expect([s.phase, s.index, s.phaseAt]).toEqual([
      'question',
      1,
      COUNTDOWN_MS + 40_000 + FEEDBACK_MS,
    ]);
    // A submit after the clock is a timeout too.
    s = play(s, ...picks(0, 1), { type: 'submit', now: s.phaseAt + 40_001 });
    expect(s.answers[1]).toMatchObject({ answer: 'timed-out', ms: 40_000 });
  });

  it('reports nothing when stopped before an answer, and what was answered after one', () => {
    let s = initRun('standard', 3, 0);
    s = runReducer(s, { type: 'stop' });
    expect([s.phase, resultOf(s)]).toEqual(['over', null]);
    expect(runReducer(s, tick(99_999))).toBe(s);

    s = started();
    s = runReducer(s, { type: 'skip', now: COUNTDOWN_MS + 1200 });
    s = runReducer(s, tick(COUNTDOWN_MS + 1200 + FEEDBACK_MS));
    s = play(s, ...picks(2, 1), { type: 'stop' });
    expect(s.phase).toBe('over');
    const result = accepted(s, 'standard', COUNTDOWN_MS + 1200 + FEEDBACK_MS + 500);
    expect(result.questions).toHaveLength(1);
    expect(result.questions[0]?.answer).toBe('skipped');
  });
});

describe('the review', () => {
  it('shows chances as percentages and short fractions', () => {
    expect(percent({ num: 1, den: 6 })).toBe('16.7%');
    expect(percent({ num: 671, den: 1296 })).toBe('51.8%');
    expect(shortFraction({ num: 2, den: 12 })).toBe('1/6');
    expect(shortFraction({ num: 1, den: 2598960 })).toBeNull();
  });

  it('works out what a guess is worth and the anchors from the library', () => {
    expect(ratEq(GUESS_BLIND, rat(-2, 3))).toBe(true);
    expect(ratEq(GUESS_KNOWING_TOP, rat(0))).toBe(true);
    const anchors = anchorFigures();
    expect(anchors.map((a) => percent(a.p))).toEqual(['16.7%', '51.8%', '23.5%', '5.9%', '24.6%']);
  });

  it('counts swapped pairs by how close they were', () => {
    const ev = (num: number, den: number) => ({ text: 'x: y.', num, den });
    const r = reviewOf({
      questions: [
        // 50%, 49%, 20%: the top two swapped (1 point), and all reversed in the next.
        { events: [ev(50, 100), ev(49, 100), ev(20, 100)], answer: [1, 0, 2], ms: 1 },
        { events: [ev(50, 100), ev(49, 100), ev(20, 100)], answer: [2, 1, 0], ms: 1 },
      ],
    });
    expect(r.swaps).toEqual([2, 0, 0, 2]);
    expect(r.score).toBe(-2);
  });
});
