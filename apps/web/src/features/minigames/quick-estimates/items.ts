/**
 * Quick estimates' items: one generator per family, each drawing its figures from the item's own
 * random stream and computing the true value exactly in code (integer or BigInt arithmetic,
 * closed forms, a sieve, a sum), never from a stored table. Every input of a rate item is stated
 * in its text, so no fact of the world can be wrong. Every item keeps its family and figures, so
 * the tests can recompute each truth by a method of their own.
 */
import {
  QUICK_ESTIMATES_FAMILIES,
  type QuickEstimatesFamily,
  type QuickEstimatesKind,
  type QuickEstimatesRule,
} from '@ipp/contracts';
import type { Rng } from '../shell/rng';

export interface QuickItem {
  family: QuickEstimatesFamily;
  kind: QuickEstimatesKind;
  rule: QuickEstimatesRule;
  /** The figures drawn, for the tests' recomputation. */
  params: Record<string, number>;
  text: string;
  /** The true value: exact when a whole number, else to six significant figures. */
  truth: number;
  /** A line on the quick way there, shown in the review. */
  shortcut: string;
}

interface Made {
  params: Record<string, number>;
  text: string;
  /** The exact value, before rounding to six figures. */
  value: number;
  shortcut: string;
}

// ---------------------------------------------------------------- writing numbers

/** 14,029,218 · 0.25 */
export const grouped = (v: number, maxDecimals = 6) =>
  v.toLocaleString('en-US', { maximumFractionDigits: maxDecimals });

const SUPERSCRIPT: Record<string, string> = {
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
  '-': '⁻',
};
export const superscript = (n: number) => [...String(n)].map((c) => SUPERSCRIPT[c] ?? c).join('');

/** 1.308 × 10¹², to `sig` significant figures, trailing zeros dropped. */
export function scientific(v: number, sig: number): string {
  const [m = '0', e = '0'] = v.toExponential(sig - 1).split('e');
  const mantissa = m.includes('.') ? m.replace(/0+$/, '').replace(/\.$/, '') : m;
  return `${mantissa} × 10${superscript(Number(e))}`;
}

/** A rough figure for a shortcut line: 14.1 million, 3,700, 1.3 × 10¹². */
export function approx(v: number): string {
  if (v >= 1e12) return scientific(v, 2);
  const three = Number(v.toPrecision(3));
  if (v >= 1e9) return `${grouped(three / 1e9, 2)} billion`;
  if (v >= 1e6) return `${grouped(three / 1e6, 2)} million`;
  return grouped(three);
}

/** Rounded to two significant figures (4,738 to 4,700), for a shortcut's round numbers. */
export const twoFigures = (v: number) => Number(v.toPrecision(2));

/** The value as an item keeps it: exact when whole, else to six significant figures. */
export const keptValue = (v: number) => (Number.isInteger(v) ? v : Number(v.toPrecision(6)));

// ---------------------------------------------------------------- exact helpers

const bigPow = (b: number, e: number) => BigInt(b) ** BigInt(e);
const factorial = (n: number) => {
  let f = 1n;
  for (let i = 2n; i <= BigInt(n); i++) f *= i;
  return f;
};
const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/** The prime factors of n with their powers, smallest first. */
export function factorize(n: number): [prime: number, power: number][] {
  const out: [number, number][] = [];
  let rest = n;
  for (let p = 2; p * p <= rest; p++) {
    let e = 0;
    while (rest % p === 0) {
      rest /= p;
      e++;
    }
    if (e > 0) out.push([p, e]);
  }
  if (rest > 1) out.push([rest, 1]);
  return out;
}

const factorText = (n: number) =>
  factorize(n)
    .map(([p, e]) => (e === 1 ? String(p) : `${p}${superscript(e)}`))
    .join(' × ');

/** The primes below n, by a sieve. */
function primesBelow(n: number): number {
  const composite = new Uint8Array(n);
  let count = 0;
  for (let i = 2; i < n; i++) {
    if (composite[i]) continue;
    count++;
    for (let j = i * i; j < n; j += i) composite[j] = 1;
  }
  return count;
}

const isSquare = (n: number) => Math.round(Math.sqrt(n)) ** 2 === n;
const isCube = (n: number) => Math.round(Math.cbrt(n)) ** 3 === n;
/** The whole part of the k-th root of n, exactly. */
function intRoot(n: number, k: number): number {
  let r = Math.floor(n ** (1 / k));
  while ((r + 1) ** k <= n) r++;
  while (r ** k > n) r--;
  return r;
}

// ---------------------------------------------------------------- the families

/** The time-units items: what is asked, how many of the unit at most, and its size. */
export const TIME_UNITS = [
  {
    asks: 'seconds are there in {n} days',
    most: 400,
    per: 86_400,
    says: 'A day is 86,400 seconds',
  },
  {
    asks: 'seconds are there in {n} weeks',
    most: 60,
    per: 604_800,
    says: 'A week is 604,800 seconds',
  },
  {
    asks: 'minutes are there in {n} years of 365 days',
    most: 90,
    per: 525_600,
    says: 'A year is 525,600 minutes',
  },
  {
    asks: 'hours are there in {n} years of 365 days',
    most: 90,
    per: 8760,
    says: 'A year is 8,760 hours',
  },
] as const;

export const FAMILY_MAKERS: Record<QuickEstimatesFamily, (rng: Rng) => Made> = {
  product(rng) {
    const a = rng.intWhere(1200, 9899, (n) => n % 10 !== 0);
    const b = rng.chance(0.5)
      ? rng.intWhere(1200, 9899, (n) => n % 10 !== 0 && n !== a)
      : rng.intWhere(120, 989, (n) => n % 10 !== 0);
    const [ra, rb] = [twoFigures(a), twoFigures(b)];
    return {
      params: { a, b },
      text: `${grouped(a)} × ${grouped(b)}`,
      value: a * b,
      shortcut: `Round to two figures: ${grouped(ra)} × ${grouped(rb)} = ${approx(ra * rb)}.`,
    };
  },
  quotient(rng) {
    const n = rng.int(1_200_000, 98_000_000);
    const d = rng.intWhere(130, 980, (x) => x % 10 !== 0);
    const [rn, rd] = [twoFigures(n), twoFigures(d)];
    return {
      params: { n, d },
      text: `${grouped(n)} ÷ ${grouped(d)}`,
      value: n / d,
      shortcut: `Round both: ${grouped(rn)} ÷ ${grouped(rd)} ≈ ${approx(rn / rd)}.`,
    };
  },
  percent(rng) {
    const tenths = rng.intWhere(111, 889, (x) => x % 10 !== 0);
    const n = rng.intWhere(12_000, 980_000, (x) => x % 100 !== 0);
    const p = tenths / 10;
    return {
      params: { tenths, n },
      text: `${p}% of ${grouped(n)}`,
      value: (tenths * n) / 1000,
      shortcut: `1% is ${grouped(n / 100, 2)}; ${p} of those is about ${approx((p * twoFigures(n)) / 100)}.`,
    };
  },
  'difference-of-squares'(rng) {
    const m = rng.pick([30, 40, 50, 60, 70, 80, 90, 110, 120]);
    const d = rng.int(1, 9);
    const [x, y] = rng.chance(0.5) ? [m - d, m + d] : [m + d, m - d];
    return {
      params: { m, d },
      text: `${x} × ${y}`,
      value: m * m - d * d,
      shortcut: `(${m} − ${d})(${m} + ${d}) = ${m}² − ${d}² = ${grouped(m * m)} − ${d * d}.`,
    };
  },
  'square-near-base'(rng) {
    const base = rng.pick([50, 100, 1000]);
    const d = rng.int(1, base === 50 ? 9 : base === 100 ? 14 : 30);
    const below = rng.chance(0.5);
    const n = below ? base - d : base + d;
    const sign = below ? '−' : '+';
    return {
      params: { n },
      text: `${grouped(n)}²`,
      value: n * n,
      shortcut: `(${grouped(base)} ${sign} ${d})² = ${grouped(base * base)} ${sign} ${grouped(2 * base * d)} + ${d * d}.`,
    };
  },
  'times-quarter'(rng) {
    const by = rng.pick([25, 125]);
    const step = by === 25 ? 4 : 8;
    const n =
      step *
      rng.intWhere(Math.ceil(104 / step), Math.floor(996 / step), (k) => (k * step) % 10 !== 0);
    const scale = by === 25 ? 100 : 1000;
    return {
      params: { by, n },
      text: `${by} × ${n}`,
      value: by * n,
      shortcut: `${by} is ${grouped(scale)} ÷ ${step}: ${grouped(scale * n)} ÷ ${step}.`,
    };
  },
  'times-near-hundred'(rng) {
    const by = rng.pick([98, 99, 101, 102]);
    const n = rng.intWhere(120, 980, (x) => x % 10 !== 0);
    const off = by - 100;
    return {
      params: { by, n },
      text: `${by} × ${n}`,
      value: by * n,
      shortcut: `100 × ${n} ${off < 0 ? '−' : '+'} ${Math.abs(off)} × ${n} = ${grouped(100 * n)} ${off < 0 ? '−' : '+'} ${grouped(Math.abs(off) * n)}.`,
    };
  },
  'square-root'(rng) {
    const n = rng.intWhere(2000, 990_000, (x) => !isSquare(x) && x % 100 !== 0);
    const k = intRoot(n, 2);
    return {
      params: { n },
      text: `√${grouped(n)}`,
      value: Math.sqrt(n),
      shortcut: `${k}² = ${grouped(k * k)} and ${k + 1}² = ${grouped((k + 1) ** 2)}, so it is ${k} and a bit.`,
    };
  },
  'cube-root'(rng) {
    const n = rng.intWhere(3000, 9_000_000, (x) => !isCube(x) && x % 100 !== 0);
    const k = intRoot(n, 3);
    return {
      params: { n },
      text: `∛${grouped(n)}`,
      value: Math.cbrt(n),
      shortcut: `${k}³ = ${grouped(k ** 3)} and ${k + 1}³ = ${grouped((k + 1) ** 3)}, so it is ${k} and a bit.`,
    };
  },
  power(rng) {
    const [b, lo, hi] = rng.pick([
      [2, 20, 45],
      [3, 12, 30],
      [5, 9, 21],
      [7, 7, 17],
      [11, 5, 13],
      [13, 5, 12],
    ] as const);
    const k = rng.int(lo, hi);
    const value = Number(bigPow(b, k));
    const shortcut =
      b === 2
        ? `2¹⁰ = 1,024 ≈ 1,000: 2${superscript(k)} = 2${superscript(k % 10)} × (2¹⁰)${superscript(Math.floor(k / 10))} ≈ ${grouped(2 ** (k % 10))} × 10${superscript(3 * Math.floor(k / 10))}, plus 2.4% for each 2¹⁰.`
        : `log₁₀ ${b} ≈ ${Math.log10(b).toFixed(3)}, so ${b}${superscript(k)} ≈ 10 to the ${(k * Math.log10(b)).toFixed(2)} ≈ ${approx(value)}.`;
    return { params: { b, k }, text: `${b}${superscript(k)}`, value, shortcut };
  },
  compound(rng) {
    const start = 1000 * rng.int(1, 50);
    const rate = rng.int(3, 12);
    const years = rng.int(6, 30);
    const doublings = (years * rate) / 72;
    return {
      params: { start, rate, years },
      text: `${grouped(start)} grows by ${rate}% a year. What is it after ${years} years?`,
      value: start * (1 + rate / 100) ** years,
      shortcut: `Rule of 72: it doubles about every ${grouped(72 / rate, 1)} years, so ${years} years is ${grouped(doublings, 1)} of those: ≈ ${approx(start * 2 ** doublings)}.`,
    };
  },
  factorial(rng) {
    // Either n! itself, or a ratio of factorials (a run of consecutive factors).
    if (rng.chance(0.3)) {
      const n = rng.int(11, 17);
      const rest = Number(factorial(n) / factorial(10));
      return {
        params: { n, m: 0 },
        text: `${n}!`,
        value: Number(factorial(n)),
        shortcut: `10! = 3,628,800; × 11 × … × ${n} is ${approx(rest)}: about ${approx(3.6288e6 * rest)}.`,
      };
    }
    const n = rng.int(20, 99);
    const m = n - rng.int(3, 6);
    const middle = (m + 1 + n) / 2;
    return {
      params: { n, m },
      text: `${n}! ÷ ${m}!`,
      value: Number(factorial(n) / factorial(m)),
      shortcut: `It is ${m + 1} × … × ${n}, ${n - m} factors near ${grouped(middle, 1)}: about ${grouped(middle, 1)}${superscript(n - m)} ≈ ${approx(middle ** (n - m))}.`,
    };
  },
  'arithmetic-series'(rng) {
    const a = rng.int(2, 30);
    const d = rng.int(2, 9);
    const k = rng.int(30, 200);
    const last = a + (k - 1) * d;
    return {
      params: { a, d, k },
      text: `${a} + ${a + d} + ${a + 2 * d} + … (${k} terms, each ${d} more than the last)`,
      value: k * a + (d * k * (k - 1)) / 2,
      shortcut: `Terms × the average of the first and last: ${k} × (${a} + ${grouped(last)}) ÷ 2.`,
    };
  },
  'sum-of-squares'(rng) {
    const n = rng.int(20, 120);
    return {
      params: { n },
      text: `1² + 2² + 3² + … + ${n}²`,
      value: (n * (n + 1) * (2 * n + 1)) / 6,
      shortcut: `About n³/3 + n²/2 = ${approx(n ** 3 / 3 + n ** 2 / 2)}.`,
    };
  },
  'geometric-series'(rng) {
    const r = rng.pick([2, 3]);
    const a = rng.int(1, 9);
    const k = r === 2 ? rng.int(12, 30) : rng.int(8, 18);
    const lastTerm = a * r ** (k - 1);
    return {
      params: { r, a, k },
      text: `${a} + ${a * r} + ${a * r * r} + … (${k} terms, each ${r === 2 ? 'twice' : 'three times'} the last)`,
      value: (a * (r ** k - 1)) / (r - 1),
      shortcut: `The sum is about ${r === 2 ? 'twice' : '1.5 times'} the last term, ${a} × ${r}${superscript(k - 1)} = ${approx(lastTerm)}.`,
    };
  },
  harmonic(rng) {
    const n = rng.int(2, 99) * 10 ** rng.int(1, 4);
    let sum = 0;
    for (let i = 1; i <= n; i++) sum += 1 / i;
    return {
      params: { n },
      text: `1 + 1/2 + 1/3 + … + 1/${grouped(n)}`,
      value: sum,
      shortcut: `About ln ${grouped(n)} + 0.577 (ln 10 ≈ 2.303), which is ${grouped(Math.log(n) + 0.5772, 2)}.`,
    };
  },
  drip(rng) {
    const every = rng.int(2, 20);
    const hundredthsMl = rng.pick([5, 10, 15, 20, 25, 30, 40, 50]);
    const drops = (365 * 86_400) / every;
    return {
      params: { every, hundredthsMl },
      text: `A tap drips once every ${every} seconds, ${hundredthsMl / 100} ml a drop. How many litres is that in a year of 365 days?`,
      value: (drops * hundredthsMl) / 100 / 1000,
      shortcut: `A year is about 31.5 million seconds: ${approx(drops)} drops of ${hundredthsMl / 100} ml.`,
    };
  },
  heartbeats(rng) {
    const bpm = rng.int(55, 95);
    const years = rng.int(10, 90);
    return {
      params: { bpm, years },
      text: `A heart beats ${bpm} times a minute. How many beats in ${years} years of 365 days?`,
      value: bpm * 60 * 24 * 365 * years,
      shortcut: `A year is 525,600 minutes, about half a million: ${bpm} × 0.53 million × ${years}.`,
    };
  },
  reading(rng) {
    const pages = 10 * rng.int(15, 90);
    const words = 10 * rng.int(25, 40);
    const wpm = 10 * rng.int(18, 40);
    return {
      params: { pages, words, wpm },
      text: `A book has ${pages} pages of ${words} words. Reading ${wpm} words a minute, how many hours does it take?`,
      value: (pages * words) / wpm / 60,
      shortcut: `${grouped(pages * words)} words ÷ ${wpm} a minute is ${approx((pages * words) / wpm)} minutes; ÷ 60.`,
    };
  },
  folding(rng) {
    const hundredthsMm = rng.pick([5, 8, 10, 12]);
    const k = rng.int(14, 32);
    const mm = hundredthsMm / 100;
    return {
      params: { hundredthsMm, k },
      text: `A sheet ${mm} mm thick is folded in half ${k} times. How thick is the folded stack, in metres?`,
      value: (hundredthsMm * 2 ** k) / 100 / 1000,
      shortcut: `2¹⁰ ≈ 1,000, so 2${superscript(k)} ≈ ${approx(2 ** k)} layers of ${mm} mm; 1,000 mm to a metre.`,
    };
  },
  'time-units'(rng) {
    const unit = rng.int(0, TIME_UNITS.length - 1);
    const u = TIME_UNITS[unit] as (typeof TIME_UNITS)[number];
    const n = rng.int(2, u.most);
    return {
      params: { unit, n },
      text: `How many ${u.asks.replace('{n}', String(n))}?`,
      value: n * u.per,
      shortcut: `${u.says}: × ${n}.`,
    };
  },
  energy(rng) {
    const lamps = rng.int(5, 400);
    const watts = rng.pick([5, 7, 9, 12, 15, 40, 60, 100]);
    const hours = rng.int(3, 24);
    return {
      params: { lamps, watts, hours },
      text: `${lamps} lamps of ${watts} watts burn ${hours} hours a day. How many kilowatt-hours is that in a year of 365 days?`,
      value: (lamps * watts * hours * 365) / 1000,
      shortcut: `${grouped(lamps * watts)} W is ${grouped((lamps * watts) / 1000, 3)} kW; × ${hours} hours × 365 days.`,
    };
  },
  travel(rng) {
    const kmh = 5 * rng.int(8, 60);
    const hours = rng.int(2, 20);
    const days = rng.int(20, 365);
    return {
      params: { kmh, hours, days },
      text: `A train averages ${kmh} km/h for ${hours} hours a day. How many km does it cover in ${days} days?`,
      value: kmh * hours * days,
      shortcut: `${grouped(kmh * hours)} km a day × ${days} days.`,
    };
  },
  'primes-below'(rng) {
    const n = rng.int(30, 300);
    return {
      params: { n },
      text: `How many primes are there below ${n}?`,
      value: primesBelow(n),
      shortcut: `There are 25 below 100, 46 below 200 and 62 below 300; n ÷ ln n = ${Math.round(n / Math.log(n))} undercounts a little.`,
    };
  },
  divisors(rng) {
    let n = 0;
    let exps: number[] = [];
    for (let i = 0; i < 1000; i++) {
      exps = [rng.int(0, 5), rng.int(0, 3), rng.int(0, 2), rng.int(0, 1)];
      n = 2 ** (exps[0] ?? 0) * 3 ** (exps[1] ?? 0) * 5 ** (exps[2] ?? 0) * 7 ** (exps[3] ?? 0);
      if (n >= 60 && n <= 10_000 && exps.filter((e) => e > 0).length >= 2) break;
    }
    const used = factorize(n);
    return {
      params: { n },
      text: `How many positive divisors does ${grouped(n)} have, counting 1 and itself?`,
      value: exps.reduce((p, e) => p * (e + 1), 1),
      shortcut: `${grouped(n)} = ${factorText(n)}: ${used.map(([, e]) => `(${e} + 1)`).join('')}.`,
    };
  },
  'trailing-zeros'(rng) {
    const n = rng.int(25, 999);
    const parts: number[] = [];
    for (let p = 5; p <= n; p *= 5) parts.push(Math.floor(n / p));
    return {
      params: { n },
      text: `How many zeros does ${n}! end in?`,
      value: parts.reduce((a, b) => a + b, 0),
      shortcut: `Count the fives: ${parts.map((_, i) => `${n}/${5 ** (i + 1)}`).join(' + ')}, rounded down: ${parts.join(' + ')}.`,
    };
  },
  'multiples-of-either'(rng) {
    let a = 0;
    let b = 0;
    do {
      a = rng.int(2, 12);
      b = rng.int(a + 1, 13);
    } while (b % a === 0);
    const n = rng.int(100, 2000);
    const lcm = (a * b) / gcd(a, b);
    const [na, nb, nl] = [Math.floor(n / a), Math.floor(n / b), Math.floor(n / lcm)];
    return {
      params: { a, b, n },
      text: `How many of the whole numbers 1 to ${grouped(n)} are divisible by ${a} or by ${b} (or both)?`,
      value: na + nb - nl,
      shortcut: `${na} + ${nb} − ${nl}: the multiples of ${lcm} are counted twice.`,
    };
  },
  'digits-of-power'(rng) {
    const [b, lo, hi] = rng.pick([
      [2, 30, 200],
      [3, 20, 120],
      [7, 10, 80],
    ] as const);
    const k = rng.int(lo, hi);
    const digits = bigPow(b, k).toString().length;
    return {
      params: { b, k },
      text: `How many digits does ${b}${superscript(k)} have?`,
      value: digits,
      shortcut: `log₁₀ ${b} ≈ ${Math.log10(b).toFixed(4)}: ${k} × that is ${(k * Math.log10(b)).toFixed(2)}, so ${digits} digits.`,
    };
  },
  coprime(rng) {
    const n = rng.intWhere(30, 400, (x) => factorize(x).length >= 2);
    const primes = factorize(n).map(([p]) => p);
    let phi = n;
    for (const p of primes) phi = (phi / p) * (p - 1);
    return {
      params: { n },
      text: `How many of the whole numbers 1 to ${n} share no factor (other than 1) with ${n}?`,
      value: phi,
      shortcut: `${n} = ${factorText(n)}: ${n} × ${primes.map((p) => `(1 − 1/${p})`).join('')}.`,
    };
  },
};

/** An item of a family, from its random stream. */
export function itemFrom(family: QuickEstimatesFamily, rng: Rng): QuickItem {
  const m = FAMILY_MAKERS[family](rng);
  const { kind, rule } = QUICK_ESTIMATES_FAMILIES[family];
  return {
    family,
    kind,
    rule,
    params: m.params,
    text: m.text,
    truth: keptValue(m.value),
    shortcut: m.shortcut,
  };
}
