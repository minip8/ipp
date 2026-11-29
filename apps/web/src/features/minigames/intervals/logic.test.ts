import {
  INTERVALS_MARK_MS,
  INTERVALS_QUESTION_MS,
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
  formatValue,
  initRun,
  lessonOf,
  markOf,
  parseBound,
  type RunAction,
  type RunState,
  resultOf,
  reviewOf,
  runReducer,
  runScore,
} from './logic';
import {
  DOT_RADIUS,
  DOTS_HEIGHT,
  DOTS_MAX,
  DOTS_MIN,
  DOTS_WIDTH,
  type IntervalsQuestion,
  questionFrom,
  TEMPLATES,
  type Template,
} from './questions';

// ---------------------------------------------------------------- independent recomputations

/** Every sequence of `k` faces of 1..s. */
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

/** Every string of n flips, as a bit mask (1 = heads). */
const flipChance = (n: number, event: (bits: string) => boolean) => {
  let hits = 0;
  for (let m = 0; m < 2 ** n; m++) if (event(m.toString(2).padStart(n, '0'))) hits++;
  return hits / 2 ** n;
};
const longestOnes = (bits: string) => Math.max(0, ...bits.split('0').map((r) => r.length));

/** The cards: rank 0..12 (0 ace, 10 jack, 11 queen, 12 king), suit 0..3 (0 hearts, 0 and 1 red). */
const CARDS = Array.from({ length: 52 }, (_, i) => ({ rank: i % 13, suit: Math.floor(i / 13) }));
type Card = (typeof CARDS)[number];

/** Over every hand of k cards: how many have an ace, a heart, all different suits, all different ranks. */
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

/** Over ordered pairs of different cards. */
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

/**
 * The expected steps of a chain to absorption: push the distribution over states one step at a
 * time (every face of the die, or both sides of the coin) and add the mass not yet absorbed.
 */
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

/** The distribution of the sum of k dice of s sides, by adding one die at a time. */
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
/** num / den as a number, to well past the places any truth is shown with. */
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

/**
 * Each template's truth, recomputed: exact by enumeration, a recurrence or exact integers, as a
 * share (probabilities) or the number; `tol` for the one estimated by simulation.
 */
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
      // Count the sequences with no face twice, one by one.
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
      // Four standard errors of the estimate, at worst.
      return { value: hits / trials, tol: 4 * Math.sqrt(0.25 / trials) };
    },
    'double-six': (q) => {
      // Step through the rolls, every pair of faces each time.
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
      // The number seen after each roll, over every face of the roll.
      const sides = p(q, 's');
      let dist = new Map([[0, 1]]);
      for (let i = 0; i < p(q, 'k'); i++) {
        const next = new Map<number, number>();
        for (const [d, pr] of dist)
          for (let f = 1; f <= sides; f++) {
            const to = f <= d ? d : d + 1; // faces 1..d stand for the ones already seen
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
      // The state is the flips so far, kept to the last few.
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
  it('are enough of each kind', () => {
    expect(TEMPLATES.probability.length).toBeGreaterThanOrEqual(10);
    expect(TEMPLATES.expectation.length).toBeGreaterThanOrEqual(6);
    expect(TEMPLATES.numeric.length).toBeGreaterThanOrEqual(10);
    expect(TEMPLATES.dots).toHaveLength(1);
    for (const t of ALL_TEMPLATES) expect(RECOMPUTE[t.id], t.id).toBeTypeOf('function');
  });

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
        // The truth is rounded to what is shown: half a unit of its last place, and a hair more.
        const allowed = 0.5 * 10 ** -q.decimals + 1e-9 * q.truth + tol * scale;
        expect(Math.abs(value * scale - q.truth), `${t.id} ${key}`).toBeLessThanOrEqual(allowed);
      }
    });

  it('scatter the dots inside the box, in range, never overlapping', () => {
    for (let i = 0; i < 40; i++) {
      const q = questionFrom(TEMPLATES.dots[0] as Template, new Rng(i * 31 + 5));
      const dots = q.dots ?? [];
      expect(dots.length).toBe(q.truth);
      expect(q.truth).toBeGreaterThanOrEqual(DOTS_MIN);
      expect(q.truth).toBeLessThanOrEqual(DOTS_MAX);
      let outside = 0;
      let closest = Number.POSITIVE_INFINITY;
      for (const [k, d] of dots.entries()) {
        if (
          d.x - DOT_RADIUS < 0 ||
          d.y - DOT_RADIUS < 0 ||
          d.x + DOT_RADIUS > DOTS_WIDTH ||
          d.y + DOT_RADIUS > DOTS_HEIGHT
        )
          outside++;
        for (let m = k + 1; m < dots.length; m++) {
          const e = dots[m] as (typeof dots)[number];
          closest = Math.min(closest, Math.hypot(d.x - e.x, d.y - e.y));
        }
      }
      expect(outside).toBe(0);
      expect(closest).toBeGreaterThan(2 * DOT_RADIUS);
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

  it('is the same for the same seed and mode, and differs otherwise', () => {
    expect(deckFor('mixed', 42)).toEqual(deckFor('mixed', 42));
    expect(deckFor('mixed', 42)).not.toEqual(deckFor('mixed', 43));
    expect(deckFor('probability', 42)).not.toEqual(deckFor('mixed', 42));
    expect(initRun('mixed', 9, 0).deck).toEqual(initRun('mixed', 9, 500).deck);
  });
});

describe('typed bounds', () => {
  it('reads plain numbers, decimals and thousands separators', () => {
    const ok = (t: string) => {
      const r = parseBound(t);
      return r.ok ? r.value : null;
    };
    expect(ok('3901')).toBe(3901);
    expect(ok(' 3,901 ')).toBe(3901);
    expect(ok('1,234,567.5')).toBe(1234567.5);
    expect(ok('1 234')).toBe(1234);
    expect(ok('0.35')).toBe(0.35);
    expect(ok('.5')).toBe(0.5);
    expect(ok('12.')).toBe(12);
    expect(ok('37.5%')).toBe(37.5);
    expect(ok('0')).toBe(0);
    expect(ok('-0')).toBe(0);
  });

  it('refuses negatives, junk and the empty field', () => {
    const why = (t: string) => {
      const r = parseBound(t);
      return r.ok ? null : r.reason;
    };
    expect(why('')).toBe('empty');
    expect(why('  ')).toBe('empty');
    expect(why('-5')).toBe('negative');
    expect(why('−1,200')).toBe('negative');
    expect(why('abc')).toBe('junk');
    expect(why('1,23')).toBe('junk');
    expect(why('12,3456')).toBe('junk');
    expect(why('1,234 567')).toBe('junk');
    expect(why('1.2.3')).toBe('junk');
    expect(why('1e5')).toBe('junk');
    expect(why('Infinity')).toBe('junk');
    expect(why('5-10')).toBe('junk');
    expect(why('9'.repeat(14))).toBe('junk');
  });
});

// ---------------------------------------------------------------- the run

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

/** The result passes the contract, and its score is what the screen showed. */
function accepted(st: RunState, mode: string) {
  const result = resultOf(st);
  expect(result).not.toBeNull();
  expect(intervals.result.safeParse(result).success).toBe(true);
  expect(intervals.check?.(result as never, mode, 0)).toEqual([]);
  expect(intervals.score(result as never, mode)).toBe(runScore(st));
  return result as NonNullable<ReturnType<typeof resultOf>>;
}

describe('the run', () => {
  it('counts down, then asks the first question with its clock from the end of the countdown', () => {
    let st = initRun('mixed', 5, 0);
    expect([st.phase, st.frame]).toEqual(['countdown', 3]);
    st = runReducer(st, tick(1500));
    expect(st.frame).toBe(2);
    expect(runReducer(st, tick(1600))).toBe(st);
    st = runReducer(st, tick(COUNTDOWN_MS + 40));
    expect([st.phase, st.phaseAt, st.index, st.frame]).toEqual(['asking', COUNTDOWN_MS, 0, 45]);
    expect(runReducer(st, tick(COUNTDOWN_MS + 500))).toBe(st);
    expect(runReducer(st, tick(COUNTDOWN_MS + 1000)).frame).toBe(44);
  });

  it('marks a hit and a miss, then moves on after the mark', () => {
    let [st, now] = started();
    const q0 = st.deck[0] as IntervalsQuestion;
    st = play(st, ...typeBounds(String(q0.truth * 0.98), String(q0.truth * 1.02)), {
      type: 'submit',
      now,
    });
    expect(st.phase).toBe('mark');
    const hit = st.entries[0];
    expect(hit?.answer.outcome).toBe('answered');
    expect(markOf(hit as never)).toEqual({
      outcome: 'right',
      text: `True value ${formatValue(q0.truth, q0.unit, q0.decimals)}. Inside your interval: 10 points`,
    });
    expect(runScore(st)).toBe(10);
    // The fields take nothing during the mark.
    expect(runReducer(st, { type: 'edit', field: 'lo', text: '1' })).toBe(st);
    st = runReducer(st, tick(now + INTERVALS_MARK_MS));
    expect([st.phase, st.index, st.lo, st.hi]).toEqual(['asking', 1, '', '']);
    now += INTERVALS_MARK_MS;
    const q1 = st.deck[1] as IntervalsQuestion;
    st = play(st, ...typeBounds(String(q1.truth * 2), String(q1.truth * 3)), {
      type: 'submit',
      now,
    });
    expect(markOf(st.entries[1] as never).outcome).toBe('wrong');
    expect(markOf(st.entries[1] as never).text).toMatch(/Outside your interval: 0 points$/);
    expect(runScore(st)).toBe(10);
    accepted(st, 'mixed');
  });

  it('refuses low above high, an empty field and junk, with a note and nothing else', () => {
    let [st, now] = started();
    const before = st;
    st = play(st, ...typeBounds('200', '100'), { type: 'submit', now });
    expect([st.phase, st.note, st.entries.length]).toEqual([
      'asking',
      'Low must not be above High.',
      0,
    ]);
    st = play(st, ...typeBounds('100', ''), { type: 'submit', now });
    expect(st.note).toBe('Type a low and a high bound.');
    st = play(st, ...typeBounds('abc', '5'), { type: 'submit', now });
    expect(st.note).toBe('Type plain numbers, like 1,250 or 0.35.');
    st = play(st, ...typeBounds('-3', '5'), { type: 'submit', now });
    expect(st.note).toBe('Bounds cannot be negative here.');
    expect(st.notes).toBe(4);
    // Typing clears the note.
    st = runReducer(st, { type: 'edit', field: 'lo', text: '4' });
    expect(st.note).toBeNull();
    expect(st.phaseAt).toBe(before.phaseAt);
    expect(runReducer(st, { type: 'edit', field: 'hi', text: 'x'.repeat(60) }).hi).toHaveLength(24);
    now += 10;
    st = play(st, { type: 'edit', field: 'hi', text: '4' }, { type: 'submit', now });
    expect(st.entries[0]?.answer).toEqual({ outcome: 'answered', lo: 4, hi: 4 });
  });

  it('a skip passes for 0, and a question that runs out is a timeout, its fields not sent', () => {
    let [st, now] = started();
    st = runReducer(st, { type: 'skip', now });
    expect(st.entries[0]?.answer).toEqual({ outcome: 'skipped' });
    expect(markOf(st.entries[0] as never).text).toMatch(/Skipped: 0 points$/);
    now += INTERVALS_MARK_MS;
    st = runReducer(st, tick(now));
    const q = st.deck[1] as IntervalsQuestion;
    st = play(st, ...typeBounds('0', String(q.truth * 2)));
    st = runReducer(st, tick(now + INTERVALS_QUESTION_MS - 1));
    expect(st.phase).toBe('asking');
    expect(st.frame).toBe(1);
    st = runReducer(st, tick(now + INTERVALS_QUESTION_MS + 5));
    expect(st.phase).toBe('mark');
    expect(st.phaseAt).toBe(now + INTERVALS_QUESTION_MS);
    expect(st.entries[1]?.answer).toEqual({ outcome: 'timeout' });
    expect(runScore(st)).toBe(0);
    accepted(st, 'mixed');
  });

  it('a tick after a long gap runs out the clock and moves on to the next question', () => {
    let [st] = started();
    st = runReducer(st, tick(COUNTDOWN_MS + INTERVALS_QUESTION_MS + INTERVALS_MARK_MS + 100));
    expect([st.phase, st.index, st.entries.length]).toEqual(['asking', 1, 1]);
    expect(st.phaseAt).toBe(COUNTDOWN_MS + INTERVALS_QUESTION_MS + INTERVALS_MARK_MS);
  });

  it('reports nothing when stopped before an answer, and the answers so far after one', () => {
    let st = runReducer(initRun('mixed', 5, 0), { type: 'stop' });
    expect([st.phase, resultOf(st)]).toEqual(['over', null]);
    expect(runReducer(st, tick(99_999))).toBe(st);
    const [first, now] = started();
    st = play(first, { type: 'skip', now }, { type: 'stop' });
    expect(st.phase).toBe('over');
    expect(accepted(st, 'mixed').questions).toHaveLength(1);
  });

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

describe('the review', () => {
  const entry = (kind: 'dots' | 'numeric', truth: number, lo: number | null, hi = 0) => ({
    kind,
    text: 'How many dots?',
    truth,
    unit: 'number' as const,
    decimals: 0,
    answer:
      lo === null ? { outcome: 'skipped' as const } : { outcome: 'answered' as const, lo, hi },
  });

  it('counts hits, the median width and the passes', () => {
    const v = reviewOf({
      questions: [
        entry('dots', 100, 90, 110), // 20% -> 8
        entry('dots', 100, 120, 130), // miss, 10%
        entry('numeric', 1000, 500, 1500), // 100% -> 4
        entry('numeric', 1000, null),
      ],
    });
    expect([v.score, v.answered, v.hits, v.passed]).toEqual([12, 3, 2, 1]);
    expect(v.hitRate).toBeCloseTo(2 / 3);
    expect(v.medianWidth).toBeCloseTo(0.2);
    expect(v.rows.map((r) => r.outcome)).toEqual(['hit', 'miss', 'hit', 'skipped']);
    expect(v.rows[2]?.interval).toBe('500 to 1,500');
    expect(v.byKind).toEqual([
      { kind: 'numeric', answered: 1, hits: 1 },
      { kind: 'dots', answered: 2, hits: 1 },
    ]);
  });

  it('tells a tight run to widen, a wide one to tighten, and names the overconfident kind', () => {
    const tight = {
      questions: [
        ...Array.from({ length: 5 }, () => entry('dots', 100, 101, 102)),
        ...Array.from({ length: 5 }, () => entry('numeric', 100, 95, 105)),
      ],
    };
    const tl = lessonOf(tight);
    expect(tl[0]).toMatch(/80 to 90% sure/);
    expect(tl[0]).toMatch(/overconfident/);
    expect(tl[1]).toMatch(/too tight/);
    expect(tl.join(' ')).toMatch(/most overconfident on counting dots: 0 of 5/);

    const wide = { questions: Array.from({ length: 10 }, () => entry('dots', 100, 10, 500)) };
    expect(lessonOf(wide)[1]).toMatch(/afford to tighten/);

    const passes = { questions: Array.from({ length: 4 }, () => entry('dots', 100, null)) };
    expect(lessonOf(passes)[1]).toMatch(/Give an interval/);
  });
});
