/**
 * The patterns of the sequences test: one generator per family (terms from a few parameters
 * drawn from the run's seed, with the rule in words) and one predictor per family (from the terms
 * so far, the next terms the family allows). The predictors are the solver: a sequence is used
 * only when every family that fits the terms shown gives the same missing term
 * (`fittingAnswers`), so the answer is unambiguous within the families the game generates.
 */
import type { SequencesFamily } from '@ipp/contracts';
import type { Rng } from '../shell/rng';

/** A term as shown: `n/d`, not reduced (a whole number has `d` 1). `d` is always positive. */
export interface Term {
  n: number;
  d: number;
}
export const int = (n: number): Term => ({ n, d: 1 });
export const sameValue = (a: Term, b: Term) => a.n * b.d === b.n * a.d;
export const termText = (t: Term) => (t.d === 1 ? String(t.n) : `${t.n}/${t.d}`);
export const termValue = (t: Term) => t.n / t.d;

// ---------------------------------------------------------------- number helpers

const diffs = (xs: readonly number[]) => xs.slice(1).map((x, i) => x - (xs[i] as number));
const allEqual = (xs: readonly number[]) => xs.every((x) => x === xs[0]);
const gcd = (a: number, b: number): number => {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) [x, y] = [y, x % y];
  return x;
};
const last = (xs: readonly number[], k = 1) => xs[xs.length - k] as number;

export function isPrime(n: number): boolean {
  if (n < 2 || !Number.isInteger(n)) return false;
  for (let p = 2; p * p <= n; p++) if (n % p === 0) return false;
  return true;
}
export function nextPrime(n: number): number {
  let p = Math.max(2, Math.floor(n) + 1);
  while (!isPrime(p)) p++;
  return p;
}

const square = (n: number) => n * n;
const cube = (n: number) => n * n * n;
const triangular = (n: number) => (n * (n + 1)) / 2;
const POWER_FNS = { square, cube, triangular } as const;
type PowerFn = keyof typeof POWER_FNS;

// ---------------------------------------------------------------- predictors

/**
 * Each takes the terms so far (whole numbers) and returns the next terms the family allows:
 * none when the terms do not follow it, or are too few to pin it down. Every term given is
 * checked, not only the first few.
 */
type Predict = (xs: readonly number[]) => number[];

const arithmetic: Predict = (xs) => {
  if (xs.length < 3) return [];
  const d = diffs(xs);
  return allEqual(d) ? [last(xs) + (d[0] as number)] : [];
};

const geometric: Predict = (xs) => {
  if (xs.length < 3 || xs[0] === 0) return [];
  const x0 = xs[0] as number;
  const x1 = xs[1] as number;
  if (x1 === 0) return [];
  const g = gcd(x1, x0);
  const sign = x0 < 0 ? -1 : 1;
  const p = (sign * x1) / g;
  const q = (sign * x0) / g;
  for (let i = 0; i + 1 < xs.length; i++)
    if ((xs[i + 1] as number) * q !== (xs[i] as number) * p) return [];
  const next = (last(xs) * p) / q;
  return Number.isInteger(next) ? [next] : [];
};

const quadratic: Predict = (xs) => {
  if (xs.length < 4) return [];
  const d = diffs(xs);
  const d2 = diffs(d);
  return allEqual(d2) ? [last(xs) + last(d) + (d2[0] as number)] : [];
};

const geometricDifferences: Predict = (xs) => {
  if (xs.length < 4) return [];
  return geometric(diffs(xs)).map((d) => last(xs) + d);
};

/** Two operations in turn, one adding a constant and one multiplying by a whole number. */
const alternatingOps: Predict = (xs) => {
  if (xs.length < 5) return [];
  const out: number[] = [];
  for (const addFirst of [true, false]) {
    const isAdd = (k: number) => (k % 2 === 0) === addFirst;
    const addAt = isAdd(0) ? 0 : 1;
    const mulAt = 1 - addAt;
    const a = (xs[addAt + 1] as number) - (xs[addAt] as number);
    const from = xs[mulAt] as number;
    if (from === 0 || a === 0) continue;
    const b = (xs[mulAt + 1] as number) / from;
    if (!Number.isInteger(b) || Math.abs(b) < 2) continue;
    const step = (x: number, k: number) => (isAdd(k) ? x + a : x * b);
    let ok = true;
    for (let k = 0; k + 1 < xs.length && ok; k++)
      ok = step(xs[k] as number, k) === (xs[k + 1] as number);
    if (ok) out.push(step(last(xs), xs.length - 1));
  }
  return out;
};

/** A strand of an interleaved sequence is arithmetic or geometric. */
const simple: Predict = (xs) => [...arithmetic(xs), ...geometric(xs)];

const interleaved: Predict = (xs) => {
  if (xs.length < 6) return [];
  const evens = xs.filter((_, i) => i % 2 === 0);
  const odds = xs.filter((_, i) => i % 2 === 1);
  const [mine, other] = xs.length % 2 === 0 ? [evens, odds] : [odds, evens];
  if (simple(other).length === 0) return [];
  return simple(mine);
};

const fibonacci: Predict = (xs) => {
  if (xs.length < 4) return [];
  for (let i = 2; i < xs.length; i++)
    if (xs[i] !== (xs[i - 1] as number) + (xs[i - 2] as number)) return [];
  return [last(xs) + last(xs, 2)];
};

/** a(n) = p·a(n−1) + q·a(n−2) for small whole p and q (q not 0). */
const linearRecurrence: Predict = (xs) => {
  if (xs.length < 5) return [];
  const out: number[] = [];
  for (let p = -3; p <= 3; p++)
    for (let q = -3; q <= 3; q++) {
      if (q === 0) continue;
      let ok = true;
      for (let i = 2; i < xs.length && ok; i++)
        ok = xs[i] === p * (xs[i - 1] as number) + q * (xs[i - 2] as number);
      if (ok) out.push(p * last(xs) + q * last(xs, 2));
    }
  return out;
};

const tribonacci: Predict = (xs) => {
  if (xs.length < 5) return [];
  for (let i = 3; i < xs.length; i++)
    if (xs[i] !== (xs[i - 1] as number) + (xs[i - 2] as number) + (xs[i - 3] as number)) return [];
  return [last(xs) + last(xs, 2) + last(xs, 3)];
};

/** k·f(n) + c for f the squares, cubes or triangular numbers, from some n. */
const powers: Predict = (xs) => {
  if (xs.length < 4) return [];
  const out: number[] = [];
  for (const f of Object.values(POWER_FNS))
    for (const k of [1, 2, 3])
      for (let s = 0; s <= 40; s++) {
        const c = (xs[0] as number) - k * f(s);
        if (Math.abs(c) > 99) continue;
        if (xs.every((x, i) => x === k * f(s + i) + c)) out.push(k * f(s + xs.length) + c);
      }
  return out;
};

const primes: Predict = (xs) => {
  if (xs.length < 3 || !isPrime(xs[0] as number)) return [];
  for (let i = 1; i < xs.length; i++) if (xs[i] !== nextPrime(xs[i - 1] as number)) return [];
  return [nextPrime(last(xs))];
};

const primeDifferences: Predict = (xs) => {
  if (xs.length < 4) return [];
  return primes(diffs(xs)).map((d) => last(xs) + d);
};

/** b^n + c, b^n + n or b^n − n for b 2 or 3, from some n. */
const powerPlus: Predict = (xs) => {
  if (xs.length < 4) return [];
  const out: number[] = [];
  for (const b of [2, 3])
    for (let s = 0; s <= 16; s++) {
      const extra = [
        (_: number) => (xs[0] as number) - b ** s,
        (n: number) => n,
        (n: number) => -n,
      ];
      for (const [kind, e] of extra.entries()) {
        const at = (i: number) => b ** (s + i) + (kind === 0 ? e(0) : e(s + i));
        if (kind === 0 && Math.abs(e(0)) > 99) continue;
        if (xs.every((x, i) => x === at(i))) out.push(at(xs.length));
      }
    }
  return out;
};

/** Signs alternating on terms whose sizes are arithmetic or quadratic. */
const alternatingSigns: Predict = (xs) => {
  if (xs.length < 4) return [];
  const out: number[] = [];
  for (const sign of [1, -1]) {
    const flip = (i: number) => sign * (i % 2 === 0 ? 1 : -1);
    const ys = xs.map((x, i) => flip(i) * x);
    for (const y of [...arithmetic(ys), ...quadratic(ys)]) out.push(flip(xs.length) * y);
  }
  return out;
};

/** Rules on the position: add m, m+1, m+2, …; add m², (m+1)², …; multiply by m, m+1, …. */
const indexRule: Predict = (xs) => {
  if (xs.length < 4) return [];
  const out: number[] = [];
  const d = diffs(xs);
  if (d.every((x, i) => x === (d[0] as number) + i) && (d[0] as number) >= 1)
    out.push(last(xs) + last(d) + 1);
  const m = Math.round(Math.sqrt(Math.max(0, d[0] as number)));
  if (m >= 1 && d.every((x, i) => x === (m + i) ** 2)) out.push(last(xs) + (m + d.length) ** 2);
  if (xs.every((x) => x !== 0)) {
    const r0 = (xs[1] as number) / (xs[0] as number);
    if (
      Number.isInteger(r0) &&
      r0 >= 2 &&
      xs.every((x, i) => i === 0 || x === (xs[i - 1] as number) * (r0 + i - 1))
    )
      out.push(last(xs) * (r0 + xs.length - 1));
  }
  return out;
};

/** The differences repeat a cycle of two or three, shown twice through. */
const cycleDifferences: Predict = (xs) => {
  const d = diffs(xs);
  const out: number[] = [];
  for (const p of [2, 3]) {
    if (d.length < 2 * p) continue;
    if (d.every((x, i) => i < p || x === d[i - p]))
      out.push(last(xs) + (d[d.length - p] as number));
  }
  return out;
};

const INT_PREDICTORS: Record<Exclude<SequencesFamily, 'fractions'>, Predict> = {
  arithmetic,
  geometric,
  quadratic,
  'geometric-differences': geometricDifferences,
  'alternating-ops': alternatingOps,
  interleaved,
  fibonacci,
  'linear-recurrence': linearRecurrence,
  tribonacci,
  powers,
  primes,
  'prime-differences': primeDifferences,
  'power-plus': powerPlus,
  'alternating-signs': alternatingSigns,
  'index-rule': indexRule,
  'cycle-differences': cycleDifferences,
};

/** Every next term any whole-number family allows (the strands of a fraction sequence). */
export function wholeAnswers(xs: readonly number[]): number[] {
  const out = new Set<number>();
  for (const p of Object.values(INT_PREDICTORS)) for (const x of p(xs)) out.add(x);
  return [...out];
}

/** The next terms a family allows after `terms`. */
export function predict(family: SequencesFamily, terms: readonly Term[]): Term[] {
  const whole = terms.every((t) => t.d === 1);
  if (family === 'fractions') {
    if (whole) return [];
    const nums = wholeAnswers(terms.map((t) => t.n));
    const dens = wholeAnswers(terms.map((t) => t.d)).filter((d) => d > 0);
    return nums.flatMap((n) => dens.map((d) => ({ n, d })));
  }
  if (!whole) return [];
  return INT_PREDICTORS[family](terms.map((t) => t.n)).map(int);
}

const FAMILIES = [...Object.keys(INT_PREDICTORS), 'fractions'] as SequencesFamily[];

/**
 * For each family that fits the terms shown (`null` at the missing one), the values of the
 * missing term with which it fits. The next term comes from each family's prediction. For a
 * missing term inside, the candidates are what each family predicts from the terms before it,
 * and `pool` (the choices shown): a family fits with a candidate when it predicts the last term
 * shown from the terms before it, every one of them checked.
 */
export function fittingAnswers(
  shown: readonly (Term | null)[],
  pool: readonly Term[] = [],
): Map<SequencesFamily, Term[]> {
  const out = new Map<SequencesFamily, Term[]>();
  const j = shown.indexOf(null);
  const before = shown.slice(0, j) as Term[];
  if (j === shown.length - 1) {
    for (const f of FAMILIES) {
      const p = predict(f, before);
      if (p.length) out.set(f, p);
    }
    return out;
  }
  const candidates: Term[] = [...pool];
  for (const f of FAMILIES) candidates.push(...predict(f, before));
  for (const f of FAMILIES) {
    const fits: Term[] = [];
    for (const c of candidates) {
      if (fits.some((x) => sameValue(x, c))) continue;
      const full = shown.map((t) => t ?? c);
      const end = full[full.length - 1] as Term;
      if (predict(f, full.slice(0, -1)).some((t) => sameValue(t, end) && t.d === end.d))
        fits.push(c);
    }
    if (fits.length) out.set(f, fits);
  }
  return out;
}

/** Whether the missing term is `answer` for every family that fits, its own family among them. */
export function unambiguous(
  shown: readonly (Term | null)[],
  answer: Term,
  family: SequencesFamily,
  pool: readonly Term[] = [],
): boolean {
  const fits = fittingAnswers(shown, pool);
  if (!fits.get(family)?.some((t) => sameValue(t, answer))) return false;
  for (const ts of fits.values()) if (!ts.every((t) => sameValue(t, answer))) return false;
  return true;
}

// ---------------------------------------------------------------- generators

/** 0 easiest, 2 hardest. */
export type Level = 0 | 1 | 2;

export interface Generated {
  family: SequencesFamily;
  /** Every term, the missing one included (the next one unless the deck takes one inside). */
  full: Term[];
  rule: string;
  /** What the terms were built from, so a test can rebuild them by its own reckoning. */
  params: Record<string, number | string>;
}

type Gen = (rng: Rng, level: Level, length: number) => Generated | null;

const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);
const plusMinus = (verbPlus: string, verbMinus: string, n: number) =>
  n < 0 ? `${verbMinus} ${-n}` : `${verbPlus} ${n}`;
const SUP: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
};
const pow = (b: number, e: number) => `${b}${[...String(e)].map((c) => SUP[c]).join('')}`;
const ints = (xs: number[]) => xs.map(int);
const range = <T = number>(length: number, f: (i: number) => T): T[] =>
  Array.from({ length }, (_, i) => f(i));
const TIMES: Record<number, string> = { 2: 'twice', 3: 'three times' };

const genArithmetic: Gen = (rng, level, L) => {
  const a = level === 0 ? rng.int(1, 30) : level === 1 ? rng.int(20, 200) : rng.int(100, 999);
  const size = level === 0 ? rng.int(2, 9) : level === 1 ? rng.int(11, 40) : rng.int(13, 99);
  const d = level > 0 && rng.chance(0.35) ? -size : size;
  return {
    family: 'arithmetic',
    full: ints(range(L, (i) => a + i * d)),
    rule: `${plusMinus('Add', 'Subtract', d)} each time`,
    params: { a, d },
  };
};

const genGeometric: Gen = (rng, level, L) => {
  const ratios: [number, number][] =
    level === 0
      ? [
          [2, 1],
          [3, 1],
        ]
      : level === 1
        ? [
            [2, 1],
            [3, 1],
            [4, 1],
            [-2, 1],
            [1, 2],
          ]
        : [
            [3, 2],
            [-3, 1],
            [1, 3],
            [5, 1],
            [2, 3],
          ];
  const [p, q] = rng.pick(ratios);
  const k = rng.int(1, level === 0 ? 9 : 5);
  // A multiple of q^(L−1), so that every term is whole.
  const a = k * q ** (L - 1);
  const full = range(L, (i) => (a * p ** i) / q ** i);
  const rule =
    q === 1
      ? `Multiply by ${p} each time`
      : p === 1
        ? q === 2
          ? 'Halve each time'
          : `Divide by ${q} each time`
        : `Multiply by ${p}/${q} each time`;
  return { family: 'geometric', full: ints(full), rule, params: { a, p, q } };
};

const genQuadratic: Gen = (rng, level, L) => {
  const a = rng.int(1, level === 2 ? 60 : 20);
  const d0 = level === 2 ? rng.int(-10, 12) : rng.int(1, 6);
  const s = level === 2 ? rng.pick([2, 3, 4, 5, 6, 7, -3, -2]) : rng.int(1, 4);
  const full = range(L, (i) => a + d0 * i + (s * i * (i - 1)) / 2);
  return {
    family: 'quadratic',
    full: ints(full),
    rule: `The differences ${s < 0 ? 'fall' : 'grow'} by ${Math.abs(s)} each time (${d0}, ${d0 + s}, ${d0 + 2 * s}, …)`,
    params: { a, d0, s },
  };
};

const genGeometricDifferences: Gen = (rng, level, L) => {
  const a = rng.int(1, 40);
  const d0 = rng.int(1, level === 2 ? 6 : 4);
  const r = level === 2 ? rng.pick([2, 3, 3]) : 2;
  const full = range(L, (i) => a + (d0 * (r ** i - 1)) / (r - 1));
  return {
    family: 'geometric-differences',
    full: ints(full),
    rule: `The differences multiply by ${r} each time (${d0}, ${d0 * r}, ${d0 * r * r}, …)`,
    params: { a, d0, r },
  };
};

const genAlternatingOps: Gen = (rng, _level, L) => {
  const addMul = rng.chance(0.5);
  const b = rng.pick([2, 3]);
  const a = rng.int(1, 9);
  const x0 = addMul ? rng.int(1, 9) : rng.int(a, a + 8);
  const full = [x0];
  for (let k = 0; full.length < L; k++) {
    const x = full[k] as number;
    full.push(addMul ? (k % 2 === 0 ? x + a : x * b) : k % 2 === 0 ? x * b : x - a);
  }
  if (full.some((x) => x <= 0)) return null;
  return {
    family: 'alternating-ops',
    full: ints(full),
    rule: addMul
      ? `Add ${a}, then multiply by ${b}, in turn`
      : `Multiply by ${b}, then subtract ${a}, in turn`,
    params: { x0, kind: addMul ? 'add-mul' : 'mul-sub', a, b },
  };
};

const genInterleaved: Gen = (rng, level, L) => {
  const a1 = rng.int(1, 30);
  const d1 = rng.pick([-5, -4, -3, -2, 2, 3, 4, 5, 6, 7]);
  const a2 = rng.int(1, 30);
  const geo = level === 2 && rng.chance(0.6);
  const d2 = geo
    ? rng.pick([2, 3])
    : rng.pick([-6, -3, -2, 2, 3, 4, 5, 8, 9, 10].filter((x) => x !== d1));
  const b2 = geo ? rng.int(1, 4) : a2;
  const full = range(L, (i) => {
    const k = Math.floor(i / 2);
    if (i % 2 === 0) return a1 + k * d1;
    return geo ? b2 * d2 ** k : a2 + k * d2;
  });
  const first = plusMinus('adds', 'subtracts', d1);
  const second = geo ? `multiplies by ${d2}` : plusMinus('adds', 'subtracts', d2);
  return {
    family: 'interleaved',
    full: ints(full),
    rule: `Two sequences in turn: one ${first}, the other ${second}`,
    params: { a1, d1, kind: geo ? 'geometric' : 'arithmetic', a2: b2, d2 },
  };
};

const genFibonacci: Gen = (rng, level, L) => {
  const a0 = rng.int(1, level === 0 ? 6 : 15);
  const a1 = rng.int(a0, a0 + (level === 0 ? 5 : 12));
  const full = [a0, a1];
  while (full.length < L) full.push(last(full) + last(full, 2));
  return {
    family: 'fibonacci',
    full: ints(full),
    rule: 'Each term is the sum of the two before',
    params: { a0, a1 },
  };
};

const RECURRENCES: { p: number; q: number; words: string }[] = [
  { p: 2, q: 1, words: 'twice the one before plus the one before that' },
  { p: -1, q: 1, words: 'the one two back minus the one before' },
  { p: 1, q: 3, words: 'the one before plus three times the one two back' },
  { p: 1, q: 2, words: 'the one before plus twice the one two back' },
  { p: 3, q: -1, words: 'three times the one before minus the one two back' },
];

const genLinearRecurrence: Gen = (rng, _level, L) => {
  const { p, q, words } = rng.pick(RECURRENCES);
  const a0 = p === -1 ? rng.int(40, 120) : rng.int(1, 6);
  const a1 = p === -1 ? rng.int(Math.ceil(a0 / 2), a0 - 4) : rng.int(1, 7);
  const full = [a0, a1];
  while (full.length < L) full.push(p * last(full) + q * last(full, 2));
  if (new Set(full).size < full.length - 1) return null;
  return {
    family: 'linear-recurrence',
    full: ints(full),
    rule: `Each term is ${words}`,
    params: { a0, a1, p, q },
  };
};

const genTribonacci: Gen = (rng, _level, L) => {
  const start = [rng.int(0, 4), rng.int(1, 5), rng.int(1, 6)];
  if (allEqual(start)) return null;
  const full = [...start];
  while (full.length < L) full.push(last(full) + last(full, 2) + last(full, 3));
  return {
    family: 'tribonacci',
    full: ints(full),
    rule: 'Each term is the sum of the three before',
    params: { a0: start[0] as number, a1: start[1] as number, a2: start[2] as number },
  };
};

const genPowers: Gen = (rng, level, L) => {
  const f: PowerFn =
    level === 0
      ? rng.pick(['square', 'triangular'])
      : level === 1
        ? rng.pick(['square', 'square', 'triangular', 'cube'])
        : rng.pick(['cube', 'cube', 'square']);
  const k = level === 0 ? 1 : rng.pick([1, 1, 2, 3]);
  const s = rng.int(1, level === 0 ? 8 : f === 'cube' ? 10 : 20);
  // At the top level a plain run of squares is too easy: it is shifted or scaled.
  const c =
    level === 0
      ? rng.pick([0, 0, 1, -1, 2])
      : level === 2 && k === 1
        ? rng.pick([-9, -7, -5, -3, -2, 2, 3, 5, 7, 9])
        : rng.int(-9, 9);
  const full = range(L, (i) => k * POWER_FNS[f](s + i) + c);
  const name =
    f === 'square'
      ? `the squares from ${pow(s, 2)}`
      : f === 'cube'
        ? `the cubes from ${pow(s, 3)}`
        : `the triangular numbers from ${triangular(s)}`;
  const times = k === 1 ? '' : `${TIMES[k]} `;
  const rule = `${times}${name}${c === 0 ? '' : `, ${c < 0 ? 'minus' : 'plus'} ${Math.abs(c)}`}`;
  return {
    family: 'powers',
    full: ints(full),
    rule: rule.charAt(0).toUpperCase() + rule.slice(1),
    params: { f, k, s, c },
  };
};

const genPrimes: Gen = (rng, level, L) => {
  const start = level === 2 ? nextPrime(rng.int(90, 500)) : rng.pick([2, 3, 5, 7, 11, 13, 17]);
  const full = [start];
  while (full.length < L) full.push(nextPrime(last(full)));
  return {
    family: 'primes',
    full: ints(full),
    rule: `The prime numbers in order, from ${start}`,
    params: { start },
  };
};

const genPrimeDifferences: Gen = (rng, level, L) => {
  const a = rng.int(1, level === 2 ? 90 : 20);
  const p = level === 2 ? rng.pick([5, 7, 11, 13]) : rng.pick([2, 3, 5]);
  const full = [a];
  let d = p;
  while (full.length < L) {
    full.push(last(full) + d);
    d = nextPrime(d);
  }
  return {
    family: 'prime-differences',
    full: ints(full),
    rule: `The differences are the primes from ${p} (${p}, ${nextPrime(p)}, ${nextPrime(nextPrime(p))}, …)`,
    params: { a, p },
  };
};

const genPowerPlus: Gen = (rng, level, L) => {
  const b = level === 2 ? rng.pick([2, 3]) : 2;
  const s = rng.int(1, b === 3 ? 3 : 6);
  const kind = rng.pick(['const', 'plus-n', 'minus-n'] as const);
  const c = kind === 'const' ? rng.pick([-5, -3, -2, -1, 1, 2, 3, 5, 7]) : 0;
  const full = range(L, (i) => {
    const n = s + i;
    return b ** n + (kind === 'const' ? c : kind === 'plus-n' ? n : -n);
  });
  const rule =
    kind === 'const'
      ? `Powers of ${b} from ${pow(b, s)}, ${c < 0 ? 'minus' : 'plus'} ${Math.abs(c)}`
      : `${b}ⁿ ${kind === 'plus-n' ? '+' : '−'} n, for n = ${s}, ${s + 1}, ${s + 2}, …`;
  return { family: 'power-plus', full: ints(full), rule, params: { b, s, kind, c } };
};

const genAlternatingSigns: Gen = (rng, level, L) => {
  const sign = rng.chance(0.7) ? 1 : -1;
  const squares = level > 0 && rng.chance(0.5);
  const a = squares ? rng.int(1, 6) : rng.int(1, 12);
  const d = squares ? 0 : rng.int(2, 7);
  const size = (i: number) => (squares ? (a + i) ** 2 : a + i * d);
  const full = range(L, (i) => sign * (i % 2 === 0 ? 1 : -1) * size(i));
  return {
    family: 'alternating-signs',
    full: ints(full),
    rule: squares
      ? `The squares from ${pow(a, 2)}, with signs alternating`
      : `The signs alternate and the sizes grow by ${d}`,
    params: { sign, kind: squares ? 'squares' : 'arithmetic', a, d },
  };
};

const genIndexRule: Gen = (rng, level, L) => {
  const kind =
    level === 0
      ? 'plus-n'
      : level === 1
        ? rng.pick(['plus-n', 'times-n', 'plus-square'] as const)
        : rng.pick(['times-n', 'plus-square'] as const);
  const a = kind === 'times-n' ? rng.int(1, 4) : rng.int(1, 30);
  const m =
    kind === 'plus-n' ? rng.int(1, 6) : kind === 'plus-square' ? rng.int(1, 3) : rng.int(2, 3);
  const full = [a];
  for (let i = 0; full.length < L; i++) {
    const x = last(full);
    full.push(
      kind === 'plus-n' ? x + m + i : kind === 'plus-square' ? x + (m + i) ** 2 : x * (m + i),
    );
  }
  const rule =
    kind === 'plus-n'
      ? `Add ${m}, ${m + 1}, ${m + 2}, … (one more each time)`
      : kind === 'plus-square'
        ? `Add the squares ${pow(m, 2)}, ${pow(m + 1, 2)}, ${pow(m + 2, 2)}, …`
        : `Multiply by ${m}, ${m + 1}, ${m + 2}, …`;
  return { family: 'index-rule', full: ints(full), rule, params: { kind, a, m } };
};

const genFractions: Gen = (rng, level, L) => {
  const n0 = rng.int(1, 6);
  const dn = rng.int(1, 3);
  const geoDen = level === 2 && rng.chance(0.5);
  const d0 = geoDen ? rng.int(2, 5) : rng.int(n0 + 1, n0 + 6);
  const dd = geoDen ? 2 : rng.int(1, 4);
  const full = range(L, (i) => ({ n: n0 + i * dn, d: geoDen ? d0 * 2 ** i : d0 + i * dd }));
  const top = dn === 1 ? 'add 1' : `add ${dn}`;
  const bottom = geoDen ? 'double' : `add ${dd}`;
  return {
    family: 'fractions',
    full,
    rule: `The numerators ${top}, the denominators ${bottom}`,
    params: { n0, dn, d0, dd, den: geoDen ? 'geometric' : 'arithmetic' },
  };
};

const genCycleDifferences: Gen = (rng, level, L) => {
  const a = rng.int(1, 30);
  const pool = level === 2 ? [-4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7] : [1, 2, 3, 4, 5];
  const cycle = [rng.pick(pool), rng.pick(pool), rng.pick(pool)];
  if (new Set(cycle).size < 3 || cycle.reduce((s, x) => s + x, 0) === 0) return null;
  const full = [a];
  for (let i = 0; full.length < L; i++) full.push(last(full) + (cycle[i % 3] as number));
  return {
    family: 'cycle-differences',
    full: ints(full),
    rule: `The differences repeat ${cycle.map(signed).join(', ')}`,
    params: { a, d1: cycle[0] as number, d2: cycle[1] as number, d3: cycle[2] as number },
  };
};

export const GENERATORS: Record<SequencesFamily, Gen> = {
  arithmetic: genArithmetic,
  geometric: genGeometric,
  quadratic: genQuadratic,
  'geometric-differences': genGeometricDifferences,
  'alternating-ops': genAlternatingOps,
  interleaved: genInterleaved,
  fibonacci: genFibonacci,
  'linear-recurrence': genLinearRecurrence,
  tribonacci: genTribonacci,
  powers: genPowers,
  primes: genPrimes,
  'prime-differences': genPrimeDifferences,
  'power-plus': genPowerPlus,
  'alternating-signs': genAlternatingSigns,
  'index-rule': genIndexRule,
  fractions: genFractions,
  'cycle-differences': genCycleDifferences,
};

/** The fewest terms each family shows before the missing one (enough to pin its rule down). */
export const MIN_SHOWN: Record<SequencesFamily, number> = {
  arithmetic: 5,
  geometric: 5,
  quadratic: 5,
  'geometric-differences': 5,
  'alternating-ops': 6,
  interleaved: 7,
  fibonacci: 5,
  'linear-recurrence': 6,
  tribonacci: 6,
  powers: 5,
  primes: 5,
  'prime-differences': 5,
  'power-plus': 5,
  'alternating-signs': 5,
  'index-rule': 5,
  fractions: 5,
  'cycle-differences': 7,
};

/**
 * What makes a rule the rule it is once its starting point is set aside: the family and the
 * parameters that shape it (not the first term, the first difference or where a run of squares
 * or primes begins). A test never has the same rule twice.
 */
export function ruleKey(g: Pick<Generated, 'family' | 'params'>): string {
  const p = g.params;
  const pick = (...keys: string[]) => `${g.family}:${keys.map((k) => p[k]).join(',')}`;
  switch (g.family) {
    case 'arithmetic':
      return pick('d');
    case 'geometric':
      return pick('p', 'q');
    case 'quadratic':
      return pick('s');
    case 'geometric-differences':
      return pick('r');
    case 'alternating-ops':
      return pick('kind', 'a', 'b');
    case 'interleaved':
      return pick('d1', 'kind', 'd2');
    case 'linear-recurrence':
      return pick('p', 'q');
    case 'powers':
      return pick('f', 'k');
    case 'power-plus':
      return pick('b', 'kind');
    case 'alternating-signs':
      return pick('kind', 'd');
    case 'index-rule':
      return pick('kind');
    case 'fractions':
      return pick('dn', 'dd', 'den');
    case 'cycle-differences':
      return pick('d1', 'd2', 'd3');
    // Sums of the terms before, and runs of primes: one rule each, wherever they start.
    case 'fibonacci':
    case 'tribonacci':
    case 'primes':
    case 'prime-differences':
      return g.family;
  }
}

/** Families whose missing term may be one inside the sequence (multiple choice only). */
export const INSIDE_OK: ReadonlySet<SequencesFamily> = new Set([
  'arithmetic',
  'geometric',
  'quadratic',
  'geometric-differences',
  'fibonacci',
  'powers',
  'primes',
  'prime-differences',
  'alternating-signs',
  'index-rule',
]);
