import {
  INTERVALS_MARK_MS,
  INTERVALS_QUESTIONS,
  INTERVALS_TEXT_MAX,
  intervals,
  intervalsKindsFor,
  intervalsMixProblems,
  intervalsPoints,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import { Rng } from '../shell/rng';
import {
  deckFor,
  initRun,
  lessonOf,
  type RunAction,
  type RunState,
  resultOf,
  reviewOf,
  runReducer,
  runScore,
} from './logic';
import { type IntervalsQuestion, questionFrom, TEMPLATES, type Template } from './questions';

function forEachRoll(k: number, s: number, visit: (faces: number[]) => void) {
  const faces = new Array<number>(k).fill(1);
  const go = (i: number) => {
    if (i === k) return visit(faces);
    for (let f = 1; f <= s; f++) {
      faces[i] = f;
      go(i + 1);
    }
  };
  go(0);
}
const rollChance = (k: number, s: number, event: (faces: number[]) => boolean) => {
  let hits = 0;
  forEachRoll(k, s, (f) => {
    if (event(f)) hits++;
  });
  return hits / s ** k;
};
const rollMean = (k: number, s: number, f: (faces: number[]) => number) => {
  let sum = 0;
  forEachRoll(k, s, (faces) => {
    sum += f(faces);
  });
  return sum / s ** k;
};

const flipChance = (n: number, event: (bits: string) => boolean) => {
  let hits = 0;
  for (let m = 0; m < 2 ** n; m++) if (event(m.toString(2).padStart(n, '0'))) hits++;
  return hits / 2 ** n;
};
const longestOnes = (bits: string) => Math.max(0, ...bits.split('0').map((r) => r.length));

const CARDS = Array.from({ length: 52 }, (_, i) => ({ rank: i % 13, suit: Math.floor(i / 13) }));
type Card = (typeof CARDS)[number];

const handCounts = new Map<
  number,
  { hands: number; ace: number; heart: number; suit: number; rank: number }
>();
function hands(k: number) {
  const known = handCounts.get(k);
  if (known) return known;
  const c = { hands: 0, ace: 0, heart: 0, suit: 0, rank: 0 };
  const hand: Card[] = [];
  const go = (from: number) => {
    if (hand.length === k) {
      c.hands++;
      if (hand.some((x) => x.rank === 0)) c.ace++;
      if (hand.some((x) => x.suit === 0)) c.heart++;
      if (new Set(hand.map((x) => x.suit)).size === k) c.suit++;
      if (new Set(hand.map((x) => x.rank)).size === k) c.rank++;
      return;
    }
    for (let i = from; i < 52; i++) {
      hand.push(CARDS[i] as Card);
      go(i + 1);
      hand.pop();
    }
  };
  go(0);
  handCounts.set(k, c);
  return c;
}

function pairChance(event: (a: Card, b: Card) => boolean) {
  let hits = 0;
  let all = 0;
  for (const a of CARDS)
    for (const b of CARDS) {
      if (a === b) continue;
      all++;
      if (event(a, b)) hits++;
    }
  return hits / all;
}
const red = (c: Card) => c.suit < 2;
const PAIR_EVENTS: Record<string, (a: Card, b: Card) => boolean> = {
  rank: (a, b) => a.rank === b.rank,
  suit: (a, b) => a.suit === b.suit,
  red: (a, b) => red(a) && red(b),
  colours: (a, b) => red(a) !== red(b),
  faces: (a, b) => a.rank >= 10 && b.rank >= 10,
  hearts: (a, b) => a.suit === 0 && b.suit === 0,
  'ace-king': (a, b) => (a.rank === 0 && b.rank === 12) || (a.rank === 12 && b.rank === 0),
};

function stepsToAbsorb<S extends string | number>(
  start: S,
  sides: number,
  step: (state: S, face: number) => S | 'done',
): number {
  let dist = new Map<S, number>([[start, 1]]);
  let e = 0;
  for (let t = 0; t < 200_000; t++) {
    let mass = 0;
    for (const p of dist.values()) mass += p;
    if (mass < 1e-13) return e;
    e += mass;
    const next = new Map<S, number>();
    for (const [state, p] of dist)
      for (let f = 1; f <= sides; f++) {
        const to = step(state, f);
        if (to !== 'done') next.set(to, (next.get(to) ?? 0) + p / sides);
      }
    dist = next;
  }
  throw new Error('the chain did not settle');
}

function sumDistribution(k: number, s: number): Map<number, number> {
  let dist = new Map([[0, 1]]);
  for (let i = 0; i < k; i++) {
    const next = new Map<number, number>();
    for (const [t, p] of dist)
      for (let f = 1; f <= s; f++) next.set(t + f, (next.get(t + f) ?? 0) + p / s);
    dist = next;
  }
  return dist;
}

const bigPow = (b: bigint, e: number) => {
  let r = 1n;
  for (let i = 0; i < e; i++) r *= b;
  return r;
};
const ratio = (num: bigint, den: bigint) => {
  const SCALE = 10n ** 12n;
  return Number((num * SCALE) / den) / 1e12;
};
const pascal = (n: number, k: number) => {
  let row = [1];
  for (let i = 0; i < n; i++) row = [1, ...row.slice(1).map((x, j) => x + (row[j] as number)), 1];
  return row[k] as number;
};

const p = (q: IntervalsQuestion, key: string) => q.params[key] as number;
const s = (q: IntervalsQuestion, key: string) => String(q.params[key]);

const RECOMPUTE: Record<string, (q: IntervalsQuestion) => number | { value: number; tol: number }> =
  {
    'dice-sum-at-least': (q) =>
      rollChance(p(q, 'k'), 6, (f) => f.reduce((a, b) => a + b, 0) >= p(q, 's')),
    'dice-sum-exactly': (q) =>
      rollChance(p(q, 'k'), 6, (f) => f.reduce((a, b) => a + b, 0) === p(q, 's')),
    'sixes-at-least': (q) => {
      const n = p(q, 'n');
      let chance = 0;
      for (let m = 0; m < 2 ** n; m++) {
        const sixes = m
          .toString(2)
          .split('')
          .filter((b) => b === '1').length;
        if (sixes >= p(q, 'm')) chance += (1 / 6) ** sixes * (5 / 6) ** (n - sixes);
      }
      return chance;
    },
    'no-repeat': (q) => {
      const sides = p(q, 's');
      const k = p(q, 'k');
      let count = 0;
      const used = new Set<number>();
      const go = (i: number) => {
        if (i === k) {
          count++;
          return;
        }
        for (let f = 1; f <= sides; f++)
          if (!used.has(f)) {
            used.add(f);
            go(i + 1);
            used.delete(f);
          }
      };
      go(0);
      return count / sides ** k;
    },
    'heads-exactly': (q) =>
      flipChance(p(q, 'n'), (b) => b.split('').filter((x) => x === '1').length === p(q, 'h')),
    'heads-run': (q) => flipChance(p(q, 'n'), (b) => b.includes('1'.repeat(p(q, 'r')))),
    'two-cards': (q) => pairChance(PAIR_EVENTS[s(q, 'case')] ?? (() => false)),
    'hand-at-least-one': (q) => {
      const c = hands(p(q, 'k'));
      return (s(q, 'target') === 'ace' ? c.ace : c.heart) / c.hands;
    },
    'hand-all-different': (q) => {
      const c = hands(p(q, 'k'));
      return (s(q, 'by') === 'suit' ? c.suit : c.rank) / c.hands;
    },
    'largest-at-least': (q) => rollChance(p(q, 'k'), 6, (f) => Math.max(...f) >= p(q, 'v')),
    birthday: (q) => {
      const n = p(q, 'n');
      const rng = new Rng(1000 + n);
      const trials = 40_000;
      let hits = 0;
      for (let t = 0; t < trials; t++) {
        const seen = new Set<number>();
        for (let i = 0; i < n; i++) seen.add(rng.int(0, 364));
        if (seen.size < n) hits++;
      }
      return { value: hits / trials, tol: 4 * Math.sqrt(0.25 / trials) };
    },
    'double-six': (q) => {
      let none = 1;
      for (let i = 0; i < p(q, 'n'); i++) {
        let stay = 0;
        forEachRoll(2, 6, (f) => {
          if (!(f[0] === 6 && f[1] === 6)) stay++;
        });
        none *= stay / 36;
      }
      return 1 - none;
    },
    'dice-sum': (q) => {
      let mean = 0;
      for (const [t, pr] of sumDistribution(p(q, 'k'), p(q, 's'))) mean += t * pr;
      return mean;
    },
    'dice-product': (q) => rollMean(p(q, 'k'), p(q, 's'), (f) => f.reduce((a, b) => a * b, 1)),
    'largest-of-dice': (q) => rollMean(p(q, 'k'), p(q, 's'), (f) => Math.max(...f)),
    'rolls-until': (q) => {
      const what = s(q, 'what');
      if (what === 'sixes') {
        const r = p(q, 'r');
        return stepsToAbsorb<number>(0, 6, (n, f) =>
          f === 6 ? (n + 1 === r ? 'done' : n + 1) : n,
        );
      }
      if (what === 'sixes-in-a-row') {
        const r = p(q, 'r');
        return stepsToAbsorb<number>(0, 6, (n, f) =>
          f === 6 ? (n + 1 === r ? 'done' : n + 1) : 0,
        );
      }
      const sides = p(q, 's');
      const all = 2 ** sides - 1;
      if (what === 'every-face')
        return stepsToAbsorb<number>(0, sides, (seen, f) => {
          const next = seen | (1 << (f - 1));
          return next === all ? 'done' : next;
        });
      return stepsToAbsorb<number>(0, sides, (seen, f) =>
        seen & (1 << (f - 1)) ? 'done' : seen | (1 << (f - 1)),
      );
    },
    'longest-run': (q) => {
      const n = p(q, 'n');
      let sum = 0;
      for (let m = 0; m < 2 ** n; m++) sum += longestOnes(m.toString(2).padStart(n, '0'));
      return sum / 2 ** n;
    },
    'sum-sd': (q) => {
      const dist = sumDistribution(p(q, 'k'), p(q, 's'));
      let mean = 0;
      for (const [t, pr] of dist) mean += t * pr;
      let variance = 0;
      for (const [t, pr] of dist) variance += (t - mean) ** 2 * pr;
      return Math.sqrt(variance);
    },
    'distinct-faces': (q) => {
      const sides = p(q, 's');
      let dist = new Map([[0, 1]]);
      for (let i = 0; i < p(q, 'k'); i++) {
        const next = new Map<number, number>();
        for (const [d, pr] of dist)
          for (let f = 1; f <= sides; f++) {
            const to = f <= d ? d : d + 1;
            next.set(to, (next.get(to) ?? 0) + pr / sides);
          }
        dist = next;
      }
      let mean = 0;
      for (const [d, pr] of dist) mean += d * pr;
      return mean;
    },
    'coin-pattern': (q) => {
      const pattern = s(q, 'pattern');
      return stepsToAbsorb<string>('', 2, (seen, f) => {
        const next = seen + (f === 1 ? 'H' : 'T');
        return next.endsWith(pattern) ? 'done' : next.slice(-(pattern.length - 1));
      });
    },
    product: (q) => Number(BigInt(p(q, 'a')) * BigInt(p(q, 'b'))),
    division: (q) => ratio(BigInt(p(q, 'n')), BigInt(p(q, 'd'))),
    'power-of-n': (q) => Number(bigPow(BigInt(p(q, 'n')), p(q, 'e'))),
    sqrt: (q) => {
      let lo = 0;
      let hi = p(q, 'n');
      for (let i = 0; i < 200; i++) {
        const mid = (lo + hi) / 2;
        if (mid * mid < p(q, 'n')) lo = mid;
        else hi = mid;
      }
      return lo;
    },
    power: (q) => {
      const b = p(q, 'b');
      const k = p(q, 'k');
      if (Number.isInteger(b)) return Number(bigPow(BigInt(b), k));
      const hundredths = BigInt(Math.round(b * 100));
      return ratio(bigPow(hundredths, k), bigPow(100n, k));
    },
    'percent-of': (q) => ratio(BigInt(p(q, 'p')) * BigInt(p(q, 'n')), 100n),
    compound: (q) => {
      const y = p(q, 'years');
      return ratio(BigInt(p(q, 'start')) * bigPow(BigInt(100 + p(q, 'rate')), y), bigPow(100n, y));
    },
    factorial: (q) => {
      let f = 1n;
      for (let i = 2n; i <= BigInt(p(q, 'n')); i++) f *= i;
      return Number(f);
    },
    binomial: (q) => pascal(p(q, 'n'), p(q, 'k')),
    units: (q) => {
      const n = p(q, 'n');
      const day = 24 * 60 * 60;
      const per: Record<string, number> = {
        's-week': 7 * day,
        's-day': day,
        'min-year': 365 * 24 * 60,
        'h-year': 365 * 24,
        'ms-hour': 60 * 60 * 1000,
      };
      let total = 0;
      for (let i = 0; i < n; i++) total += per[s(q, 'unit')] ?? Number.NaN;
      return total;
    },
    'fraction-of': (q) => ratio(BigInt(p(q, 'a')) * BigInt(p(q, 'n')), BigInt(p(q, 'b'))),
    dots: (q) => q.dots?.length ?? 0,
  };

const ALL_TEMPLATES: Template[] = Object.values(TEMPLATES).flat();
const DRAWS = 120;

describe('the templates', () => {
  for (const t of ALL_TEMPLATES)
    it(`${t.id}: every truth is what an independent method gives`, () => {
      const seen = new Map<string, number>();
      for (let i = 0; i < DRAWS; i++) {
        const q = questionFrom(t, new Rng(7919 * i + 13));
        expect(q.kind).toBe(t.kind);
        expect(q.text.length).toBeLessThanOrEqual(INTERVALS_TEXT_MAX);
        expect(q.truth).toBeGreaterThan(0);
        expect(Number.isFinite(q.truth)).toBe(true);
        if (q.unit === 'percent') {
          expect(q.truth).toBeGreaterThanOrEqual(1);
          expect(q.truth).toBeLessThanOrEqual(99);
        }
        const key = JSON.stringify(q.params);
        const known = seen.get(key);
        if (known !== undefined) {
          expect(q.truth).toBe(known);
          continue;
        }
        seen.set(key, q.truth);
        const raw = RECOMPUTE[t.id]?.(q) ?? Number.NaN;
        const { value, tol } = typeof raw === 'number' ? { value: raw, tol: 0 } : raw;
        const scale = q.unit === 'percent' ? 100 : 1;
        const allowed = 0.5 * 10 ** -q.decimals + 1e-9 * q.truth + tol * scale;
        expect(Math.abs(value * scale - q.truth), `${t.id} ${key}`).toBeLessThanOrEqual(allowed);
      }
    });
});

describe('the deck', () => {
  for (const mode of ['mixed', 'probability'])
    it(`${mode}: fifteen questions mixed by the rules, over many seeds`, () => {
      const allowed = intervalsKindsFor(mode);
      for (let seed = 0; seed < 220; seed++) {
        const deck = deckFor(mode, seed * 7 + 1);
        expect(deck).toHaveLength(INTERVALS_QUESTIONS);
        const kinds = deck.map((q) => q.kind);
        expect(intervalsMixProblems(kinds, mode)).toEqual([]);
        for (const k of kinds) expect(allowed).toContain(k);
        for (let i = 2; i < kinds.length; i++)
          expect(kinds[i] === kinds[i - 1] && kinds[i] === kinds[i - 2]).toBe(false);
        if (mode === 'mixed')
          for (const k of allowed)
            expect(kinds.filter((x) => x === k).length).toBeGreaterThanOrEqual(3);
        else expect(new Set(kinds).size).toBe(2);
      }
    });
});

const play = (st: RunState, ...actions: RunAction[]) => actions.reduce(runReducer, st);
const tick = (now: number): RunAction => ({ type: 'tick', now });
const typeBounds = (lo: string, hi: string): RunAction[] => [
  { type: 'edit', field: 'lo', text: lo },
  { type: 'edit', field: 'hi', text: hi },
];

function started(mode = 'mixed', seed = 5): [RunState, number] {
  const now = COUNTDOWN_MS + 20;
  return [runReducer(initRun(mode, seed, 0), tick(now)), now];
}

function accepted(st: RunState, mode: string) {
  const result = resultOf(st);
  expect(result).not.toBeNull();
  expect(intervals.result.safeParse(result).success).toBe(true);
  expect(intervals.check?.(result as never, mode, 0)).toEqual([]);
  expect(intervals.score(result as never, mode)).toBe(runScore(st));
  return result as NonNullable<ReturnType<typeof resultOf>>;
}

describe('the run', () => {
  for (const mode of ['mixed', 'probability'])
    it(`${mode}: a whole run, half in and half out, to the end`, () => {
      for (const seed of [1, 77, 2024]) {
        let [st, now] = started(mode, seed);
        let expected = 0;
        for (let i = 0; i < INTERVALS_QUESTIONS; i++) {
          expect([st.phase, st.index]).toEqual(['asking', i]);
          const q = st.deck[i] as IntervalsQuestion;
          const [lo, hi] =
            i % 3 === 2 ? [q.truth * 1.5, q.truth * 2] : [q.truth * 0.8, q.truth * 1.1];
          expected += intervalsPoints(q.truth, lo, hi);
          st = play(st, ...typeBounds(String(lo), String(hi)), { type: 'submit', now: now + 2000 });
          now += 2000 + INTERVALS_MARK_MS;
          st = runReducer(st, tick(now));
        }
        expect(st.phase).toBe('over');
        expect(runScore(st)).toBe(expected);
        const result = accepted(st, mode);
        expect(result.questions).toHaveLength(INTERVALS_QUESTIONS);
        const v = reviewOf(result);
        expect([v.answered, v.hits, v.passed, v.score]).toEqual([15, 10, 0, expected]);
        expect(lessonOf(result).length).toBeGreaterThanOrEqual(2);
      }
    });
});
