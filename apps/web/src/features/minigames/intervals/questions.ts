/**
 * Interval estimation's questions: templates of four kinds, each drawing its parameters from the
 * run's seed and computing the true value exactly in code (closed forms, recurrences, counting),
 * never from a stored table. Every question keeps its template's id and parameters, so the tests
 * can recompute each truth by a method of their own.
 */
import { INTERVALS_TEXT_MAX, type IntervalsKind } from '@ipp/contracts';
import type { Rng } from '../shell/rng';

export type IntervalsUnit = 'number' | 'percent';

export interface Dot {
  x: number;
  y: number;
}

export interface IntervalsQuestion {
  kind: IntervalsKind;
  template: string;
  params: Record<string, number | string>;
  text: string;
  /** The true value, rounded to `decimals` places (what is shown is what is marked). */
  truth: number;
  unit: IntervalsUnit;
  decimals: number;
  /** The picture of a dots question. */
  dots?: Dot[];
}

interface Made {
  params: Record<string, number | string>;
  text: string;
  /** The exact value, before rounding for display. */
  value: number;
  unit: IntervalsUnit;
  dots?: Dot[];
}

export interface Template {
  id: string;
  kind: IntervalsKind;
  make(rng: Rng): Made;
}

// ---------------------------------------------------------------- arithmetic

const WORDS = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
];
const word = (n: number) => WORDS[n] ?? String(n);
const SUPERSCRIPT = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const sup = (n: number) => [...String(n)].map((d) => SUPERSCRIPT[Number(d)]).join('');
/** 7,310 */
export const grouped = (n: number) => n.toLocaleString('en-US');

/** n choose k, exact for every value used here (all below 2^53). */
export function choose(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  const kk = Math.min(k, n - k);
  let r = 1;
  for (let i = 1; i <= kk; i++) r = (r * (n - kk + i)) / i;
  return Math.round(r);
}

export const factorial = (n: number) => {
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
};

/** The chance of each total of `k` dice of `s` sides (index = total). */
export function diceSumChances(k: number, s: number): number[] {
  let dist = [1];
  for (let i = 0; i < k; i++) {
    const next = new Array<number>(dist.length + s).fill(0);
    dist.forEach((p, total) => {
      for (let f = 1; f <= s; f++) next[total + f] = (next[total + f] ?? 0) + p / s;
    });
    dist = next;
  }
  return dist;
}

/** Strings of n flips with no run of r heads (the recurrence on the length of the last run). */
function noRunCount(n: number, r: number): number {
  // ways[j]: strings so far ending in exactly j heads (j < r).
  let ways = new Array<number>(r).fill(0);
  ways[0] = 1;
  for (let i = 0; i < n; i++) {
    const next = new Array<number>(r).fill(0);
    const all = ways.reduce((a, b) => a + b, 0);
    next[0] = all; // a tail
    for (let j = 0; j + 1 < r; j++) next[j + 1] = ways[j] ?? 0; // a head
    ways = next;
  }
  return ways.reduce((a, b) => a + b, 0);
}

/** The chance of a run of at least r heads in n fair flips. */
export const headsRunChance = (n: number, r: number) => 1 - noRunCount(n, r) / 2 ** n;

/** The expected longest run of heads in n fair flips: the sum over L of P(longest ≥ L). */
export const expectedLongestRun = (n: number) => {
  let e = 0;
  for (let L = 1; L <= n; L++) e += headsRunChance(n, L);
  return e;
};

/** Expected flips until a pattern of H and T first appears (Conway's correlation). */
export function patternWait(pattern: string): number {
  let e = 0;
  for (let k = 1; k <= pattern.length; k++)
    if (pattern.slice(0, k) === pattern.slice(pattern.length - k)) e += 2 ** k;
  return e;
}

/** Expected rolls until r sixes in a row: (6^r − 1) / (6 − 1) × 6. */
const sixesInARowWait = (r: number) => ((6 ** r - 1) / 5) * 6;

const harmonic = (n: number) => {
  let h = 0;
  for (let i = 1; i <= n; i++) h += 1 / i;
  return h;
};

/** The rolls of an s-sided die up to and including the first repeat: Σ_k P(no repeat in k). */
function firstRepeatWait(s: number): number {
  let e = 0;
  let p = 1;
  for (let k = 0; k <= s; k++) {
    e += p;
    p *= (s - k) / s;
  }
  return e;
}

// ---------------------------------------------------------------- templates

const percent = (params: Made['params'], text: string, p: number): Made => ({
  params,
  text,
  value: 100 * p,
  unit: 'percent',
});
const num = (params: Made['params'], text: string, value: number): Made => ({
  params,
  text,
  value,
  unit: 'number',
});

/** Draw until the made question is in range (`ok` on the value). */
function until(rng: Rng, make: (rng: Rng) => Made, ok: (v: number) => boolean): Made {
  for (let i = 0; i < 500; i++) {
    const m = make(rng);
    if (ok(m.value)) return m;
  }
  throw new Error('no parameters in range');
}

/** Probabilities are asked only between 1% and 99%. */
const inRange = (v: number) => v >= 1 && v <= 99;
const dieName = (s: number) => (s === 6 ? 'die' : `${s}-sided die`);
/** 'a die', 'an 8-sided die'. */
const aDie = (s: number) => `${s === 8 ? 'an' : 'a'} ${dieName(s)}`;
const diceName = (k: number, s: number) =>
  s === 6 ? `${word(k)} dice` : `${word(k)} ${s}-sided dice`;

const TWO_CARDS: readonly { id: string; says: string; p: number }[] = [
  { id: 'rank', says: 'of the same rank', p: 3 / 51 },
  { id: 'suit', says: 'of the same suit', p: 12 / 51 },
  { id: 'red', says: 'both red', p: (26 * 25) / (52 * 51) },
  { id: 'colours', says: 'one red and one black', p: (2 * 26 * 26) / (52 * 51) },
  { id: 'faces', says: 'both face cards (jack, queen or king)', p: (12 * 11) / (52 * 51) },
  { id: 'hearts', says: 'both hearts', p: (13 * 12) / (52 * 51) },
  { id: 'ace-king', says: 'an ace and a king', p: (2 * 4 * 4) / (52 * 51) },
];

export const PROBABILITY_TEMPLATES: Template[] = [
  {
    id: 'dice-sum-at-least',
    kind: 'probability',
    make: (rng) =>
      until(
        rng,
        (r) => {
          const k = r.int(2, 4);
          const s = r.int(k + 1, 6 * k);
          const p = diceSumChances(k, 6)
            .slice(s)
            .reduce((a, b) => a + b, 0);
          return percent(
            { k, s },
            `Roll ${word(k)} dice. The chance their sum is at least ${s}, in percent.`,
            p,
          );
        },
        inRange,
      ),
  },
  {
    id: 'dice-sum-exactly',
    kind: 'probability',
    make: (rng) =>
      until(
        rng,
        (r) => {
          const k = r.int(2, 3);
          const s = r.int(k, 6 * k);
          const p = diceSumChances(k, 6)[s] ?? 0;
          return percent(
            { k, s },
            `Roll ${word(k)} dice. The chance their sum is exactly ${s}, in percent.`,
            p,
          );
        },
        inRange,
      ),
  },
  {
    id: 'sixes-at-least',
    kind: 'probability',
    make: (rng) =>
      until(
        rng,
        (r) => {
          const n = r.int(3, 12);
          const m = r.int(1, 3);
          let below = 0;
          for (let j = 0; j < m; j++) below += choose(n, j) * (1 / 6) ** j * (5 / 6) ** (n - j);
          return percent(
            { n, m },
            `Roll a die ${n} times. The chance of at least ${m === 1 ? 'one six' : `${word(m)} sixes`}, in percent.`,
            1 - below,
          );
        },
        inRange,
      ),
  },
  {
    id: 'no-repeat',
    kind: 'probability',
    make: (rng) =>
      until(
        rng,
        (r) => {
          const s = r.pick([6, 8, 10, 12]);
          const k = r.int(2, 6);
          let p = 1;
          for (let i = 0; i < k; i++) p *= (s - i) / s;
          return percent(
            { s, k },
            `Roll ${aDie(s)} ${k} times. The chance no face comes up twice, in percent.`,
            p,
          );
        },
        inRange,
      ),
  },
  {
    id: 'heads-exactly',
    kind: 'probability',
    make: (rng) =>
      until(
        rng,
        (r) => {
          const n = r.int(6, 16);
          const h = Math.max(0, Math.min(n, Math.round(n / 2) + r.int(-3, 3)));
          return percent(
            { n, h },
            `Flip a coin ${n} times. The chance of exactly ${h} heads, in percent.`,
            choose(n, h) / 2 ** n,
          );
        },
        inRange,
      ),
  },
  {
    id: 'heads-run',
    kind: 'probability',
    make: (rng) =>
      until(
        rng,
        (r) => {
          const rr = r.int(2, 5);
          const n = r.int(rr + 1, 14);
          return percent(
            { n, r: rr },
            `Flip a coin ${n} times. The chance of ${word(rr)} heads in a row somewhere, in percent.`,
            headsRunChance(n, rr),
          );
        },
        inRange,
      ),
  },
  {
    id: 'two-cards',
    kind: 'probability',
    make: (rng) => {
      const c = rng.pick(TWO_CARDS);
      return percent(
        { case: c.id },
        `Draw two cards from a shuffled deck. The chance they are ${c.says}, in percent.`,
        c.p,
      );
    },
  },
  {
    id: 'hand-at-least-one',
    kind: 'probability',
    make: (rng) =>
      until(
        rng,
        (r) => {
          const target = r.pick(['ace', 'heart'] as const);
          const k = r.int(2, 5);
          const c = target === 'ace' ? 4 : 13;
          return percent(
            { target, k },
            `Deal ${word(k)} cards from a shuffled deck. The chance of at least one ${target}, in percent.`,
            1 - choose(52 - c, k) / choose(52, k),
          );
        },
        inRange,
      ),
  },
  {
    id: 'hand-all-different',
    kind: 'probability',
    make: (rng) => {
      const by = rng.pick(['suit', 'rank'] as const);
      const k = by === 'suit' ? rng.int(2, 4) : rng.int(2, 5);
      const p =
        by === 'suit'
          ? (choose(4, k) * 13 ** k) / choose(52, k)
          : (choose(13, k) * 4 ** k) / choose(52, k);
      return percent(
        { by, k },
        `Deal ${word(k)} cards from a shuffled deck. The chance they are all of different ${by}s, in percent.`,
        p,
      );
    },
  },
  {
    id: 'largest-at-least',
    kind: 'probability',
    make: (rng) =>
      until(
        rng,
        (r) => {
          const k = r.int(2, 5);
          const v = r.int(2, 6);
          return percent(
            { k, v },
            `Roll ${word(k)} dice. The chance the largest is at least ${v}, in percent.`,
            1 - ((v - 1) / 6) ** k,
          );
        },
        inRange,
      ),
  },
  {
    id: 'birthday',
    kind: 'probability',
    make: (rng) => {
      const n = rng.int(10, 40);
      let none = 1;
      for (let i = 0; i < n; i++) none *= (365 - i) / 365;
      return percent(
        { n },
        `${n} people, each birthday equally likely on any of 365 days. The chance two share one, in percent.`,
        1 - none,
      );
    },
  },
  {
    id: 'double-six',
    kind: 'probability',
    make: (rng) => {
      const n = rng.int(3, 60);
      return percent(
        { n },
        `Roll two dice ${n} times. The chance of at least one double six, in percent.`,
        1 - (35 / 36) ** n,
      );
    },
  },
];

const PATTERNS = ['HH', 'HT', 'HHH', 'HTH', 'HHT', 'HTT', 'HHHH', 'HTHT', 'HHTT', 'HTHH'];

export const EXPECTATION_TEMPLATES: Template[] = [
  {
    id: 'dice-sum',
    kind: 'expectation',
    make: (rng) => {
      const s = rng.pick([4, 6, 8, 10, 12, 20]);
      const k = rng.int(3, 15);
      return num({ k, s }, `The expected sum of ${diceName(k, s)}.`, (k * (s + 1)) / 2);
    },
  },
  {
    id: 'dice-product',
    kind: 'expectation',
    make: (rng) => {
      const s = rng.pick([4, 6, 8, 10]);
      const k = rng.int(2, 4);
      return num({ k, s }, `The expected product of ${diceName(k, s)}.`, ((s + 1) / 2) ** k);
    },
  },
  {
    id: 'largest-of-dice',
    kind: 'expectation',
    make: (rng) => {
      const s = rng.pick([6, 10]);
      const k = rng.int(2, 6);
      let e = 0;
      for (let v = 1; v <= s; v++) e += 1 - ((v - 1) / s) ** k;
      return num({ k, s }, `The expected largest of ${diceName(k, s)}.`, e);
    },
  },
  {
    id: 'rolls-until',
    kind: 'expectation',
    make: (rng) => {
      const what = rng.pick(['sixes', 'sixes-in-a-row', 'every-face', 'repeat'] as const);
      if (what === 'sixes') {
        const r = rng.int(1, 4);
        return num(
          { what, r },
          `The expected number of rolls of a die until ${r === 1 ? 'the first six' : `${word(r)} sixes in all`}.`,
          6 * r,
        );
      }
      if (what === 'sixes-in-a-row') {
        const r = rng.int(2, 3);
        return num(
          { what, r },
          `The expected number of rolls of a die until ${word(r)} sixes in a row.`,
          sixesInARowWait(r),
        );
      }
      const s = rng.pick([4, 6, 8, 10, 12]);
      if (what === 'every-face')
        return num(
          { what, s },
          `The expected number of rolls of ${aDie(s)} until every face has come up.`,
          s * harmonic(s),
        );
      return num(
        { what, s },
        `The expected number of rolls of ${aDie(s)} until a face comes up a second time.`,
        firstRepeatWait(s),
      );
    },
  },
  {
    id: 'longest-run',
    kind: 'expectation',
    make: (rng) => {
      const n = rng.int(4, 20);
      return num(
        { n },
        `Flip a coin ${n} times. The expected length of the longest run of heads.`,
        expectedLongestRun(n),
      );
    },
  },
  {
    id: 'sum-sd',
    kind: 'expectation',
    make: (rng) => {
      const s = rng.pick([6, 10, 20]);
      const k = rng.int(2, 30);
      return num(
        { k, s },
        `The standard deviation of the sum of ${k} ${s === 6 ? 'dice' : `${s}-sided dice`}.`,
        Math.sqrt((k * (s * s - 1)) / 12),
      );
    },
  },
  {
    id: 'distinct-faces',
    kind: 'expectation',
    make: (rng) => {
      const s = rng.pick([6, 10, 20]);
      const k = rng.int(3, 15);
      return num(
        { k, s },
        `Roll ${aDie(s)} ${k} times. The expected number of different faces seen.`,
        s * (1 - ((s - 1) / s) ** k),
      );
    },
  },
  {
    id: 'coin-pattern',
    kind: 'expectation',
    make: (rng) => {
      const pattern = rng.pick(PATTERNS);
      return num(
        { pattern },
        `The expected number of flips of a coin until ${pattern} first appears (H heads, T tails).`,
        patternWait(pattern),
      );
    },
  },
];

const UNITS: readonly {
  id: string;
  says: (n: number) => string;
  per: number;
  lo: number;
  hi: number;
}[] = [
  { id: 's-week', says: (n) => `Seconds in ${word(n)} weeks.`, per: 7 * 24 * 3600, lo: 2, hi: 9 },
  { id: 's-day', says: (n) => `Seconds in ${n} days.`, per: 24 * 3600, lo: 2, hi: 30 },
  {
    id: 'min-year',
    says: (n) => `Minutes in ${n === 1 ? 'a year' : `${word(n)} years`} of 365 days.`,
    per: 365 * 24 * 60,
    lo: 1,
    hi: 10,
  },
  {
    id: 'h-year',
    says: (n) => `Hours in ${n === 1 ? 'a year' : `${n} years`} of 365 days.`,
    per: 365 * 24,
    lo: 1,
    hi: 20,
  },
  {
    id: 'ms-hour',
    says: (n) => `Milliseconds in ${word(n)} hours.`,
    per: 3_600_000,
    lo: 2,
    hi: 12,
  },
];

export const NUMERIC_TEMPLATES: Template[] = [
  {
    id: 'product',
    kind: 'numeric',
    make: (rng) => {
      const digits = rng.pick([
        [2, 2],
        [2, 3],
        [3, 3],
      ] as const);
      const draw = (d: number) =>
        rng.intWhere(d === 2 ? 13 : 101, d === 2 ? 99 : 999, (n) => n % 10 !== 0);
      const a = draw(digits[0]);
      const b = draw(digits[1]);
      return num({ a, b }, `${grouped(a)} × ${grouped(b)}`, a * b);
    },
  },
  {
    id: 'division',
    kind: 'numeric',
    make: (rng) => {
      const d = rng.intWhere(13, 97, (n) => n % 10 !== 0);
      const n = rng.intWhere(1000, 9999, (x) => x % d !== 0);
      return num({ n, d }, `${grouped(n)} ÷ ${d}`, n / d);
    },
  },
  {
    id: 'power-of-n',
    kind: 'numeric',
    make: (rng) => {
      const square = rng.chance(0.5);
      const n = square
        ? rng.intWhere(31, 999, (x) => x % 10 !== 0)
        : rng.intWhere(13, 99, (x) => x % 10 !== 0);
      const e = square ? 2 : 3;
      return num({ n, e }, `${grouped(n)}${sup(e)}`, n ** e);
    },
  },
  {
    id: 'sqrt',
    kind: 'numeric',
    make: (rng) => {
      const n = rng.intWhere(200, 99_999, (x) => !Number.isInteger(Math.sqrt(x)));
      return num({ n }, `√${grouped(n)}`, Math.sqrt(n));
    },
  },
  {
    id: 'power',
    kind: 'numeric',
    make: (rng) => {
      const base = rng.pick(['2', '3', '1.0x', '1.x'] as const);
      if (base === '2') {
        const k = rng.int(11, 33);
        return num({ b: 2, k }, `2${sup(k)}`, 2 ** k);
      }
      if (base === '3') {
        const k = rng.int(7, 20);
        return num({ b: 3, k }, `3${sup(k)}`, 3 ** k);
      }
      const hundredths = base === '1.0x' ? rng.int(1, 9) : 10 * rng.int(1, 5);
      const k = base === '1.0x' ? rng.int(5, 40) : rng.int(5, 15);
      const b = (100 + hundredths) / 100;
      return num({ b, k }, `${b}${sup(k)}`, b ** k);
    },
  },
  {
    id: 'percent-of',
    kind: 'numeric',
    make: (rng) => {
      const p = rng.intWhere(3, 97, (x) => x % 5 !== 0);
      const n = rng.intWhere(1000, 99_999, (x) => x % 100 !== 0);
      return num({ p, n }, `${p}% of ${grouped(n)}`, (p * n) / 100);
    },
  },
  {
    id: 'compound',
    kind: 'numeric',
    make: (rng) => {
      const start = rng.pick([1000, 2500, 5000, 10_000]);
      const rate = rng.int(2, 12);
      const years = rng.int(5, 30);
      return num(
        { start, rate, years },
        `${grouped(start)} growing at ${rate}% a year, compounded yearly, after ${years} years.`,
        start * (1 + rate / 100) ** years,
      );
    },
  },
  {
    id: 'factorial',
    kind: 'numeric',
    make: (rng) => {
      const n = rng.int(7, 14);
      return num({ n }, `${n}!`, factorial(n));
    },
  },
  {
    id: 'binomial',
    kind: 'numeric',
    make: (rng) => {
      const n = rng.int(10, 32);
      const k = rng.int(2, Math.floor(n / 2));
      return num({ n, k }, `C(${n}, ${k}), the ways to choose ${k} of ${n}`, choose(n, k));
    },
  },
  {
    id: 'units',
    kind: 'numeric',
    make: (rng) => {
      const u = rng.pick(UNITS);
      const n = rng.int(u.lo, u.hi);
      return num({ unit: u.id, n }, u.says(n), n * u.per);
    },
  },
  {
    id: 'fraction-of',
    kind: 'numeric',
    make: (rng) => {
      const b = rng.pick([7, 11, 13, 17, 19, 23]);
      const a = rng.int(2, b - 1);
      const n = rng.intWhere(1000, 99_999, (x) => x % b !== 0);
      return num({ a, b, n }, `${a}/${b} of ${grouped(n)}`, (a * n) / b);
    },
  },
];

// ---------------------------------------------------------------- dots

export const DOTS_MIN = 40;
export const DOTS_MAX = 400;
export const DOTS_WIDTH = 320;
export const DOTS_HEIGHT = 200;
export const DOT_RADIUS = 3;
/** Dots are spread at least this far apart where they can be … */
const DOT_SPACING = 9;
/** … and never closer than this (they never overlap). */
export const DOT_MIN_GAP = 2 * DOT_RADIUS + 0.5;

/** `n` dots in the box, none overlapping, spread out where there is room. */
export function scatterDots(rng: Rng, n: number): Dot[] {
  const dots: Dot[] = [];
  const m = DOT_RADIUS + 1;
  const fits = (x: number, y: number, gap: number) =>
    dots.every((d) => (d.x - x) ** 2 + (d.y - y) ** 2 >= gap * gap);
  while (dots.length < n) {
    let placed = false;
    for (let t = 0; t < 60_000 && !placed; t++) {
      const x = Math.round((m + rng.float() * (DOTS_WIDTH - 2 * m)) * 10) / 10;
      const y = Math.round((m + rng.float() * (DOTS_HEIGHT - 2 * m)) * 10) / 10;
      if (fits(x, y, t < 40 ? DOT_SPACING : DOT_MIN_GAP)) {
        dots.push({ x, y });
        placed = true;
      }
    }
    if (!placed) throw new Error('no room for the dots');
  }
  return dots;
}

export const DOTS_TEMPLATES: Template[] = [
  {
    id: 'dots',
    kind: 'dots',
    make: (rng) => {
      const n = rng.int(DOTS_MIN, DOTS_MAX);
      return {
        params: { n },
        text: 'How many dots?',
        value: n,
        unit: 'number',
        dots: scatterDots(rng, n),
      };
    },
  },
];

export const TEMPLATES: Record<IntervalsKind, Template[]> = {
  probability: PROBABILITY_TEMPLATES,
  expectation: EXPECTATION_TEMPLATES,
  numeric: NUMERIC_TEMPLATES,
  dots: DOTS_TEMPLATES,
};

// ---------------------------------------------------------------- rounding

/**
 * The places a value is shown with: none for a whole number, else five significant figures (at
 * most two places for a percentage, at most four in all).
 */
export function decimalsFor(value: number, unit: IntervalsUnit): number {
  if (Number.isInteger(value)) return 0;
  const sig = Math.max(0, Math.min(4, 4 - Math.floor(Math.log10(Math.abs(value)))));
  return unit === 'percent' ? Math.min(2, sig) : sig;
}

export const roundTo = (v: number, decimals: number) => {
  const f = 10 ** decimals;
  return Math.round(v * f) / f;
};

/** A template's question, its truth rounded to what is shown. */
export function questionFrom(t: Template, rng: Rng): IntervalsQuestion {
  const m = t.make(rng);
  const decimals = decimalsFor(m.value, m.unit);
  if (m.text.length > INTERVALS_TEXT_MAX) throw new Error(`${t.id}: text too long`);
  return {
    kind: t.kind,
    template: t.id,
    params: m.params,
    text: m.text,
    truth: roundTo(m.value, decimals),
    unit: m.unit,
    decimals,
    ...(m.dots ? { dots: m.dots } : {}),
  };
}
