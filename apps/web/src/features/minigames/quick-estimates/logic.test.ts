import {
  QUICK_ESTIMATES_FAMILY_IDS,
  QUICK_ESTIMATES_MARK_MS,
  QUICK_ESTIMATES_SHORTCUT_MAX,
  QUICK_ESTIMATES_TEXT_MAX,
  QUICK_ESTIMATES_VALUE_MAX,
  type QuickEstimatesFamily,
  QuickEstimatesItem,
  quickEstimates,
  quickEstimatesMixProblems,
  quickEstimatesMode,
  quickEstimatesPoints,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import { Rng } from '../shell/rng';
import { itemFrom, type QuickItem } from './items';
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

const note = (problems: string[], what: string) => {
  if (problems.length < 10) problems.push(what);
};

const numbersIn = (text: string) =>
  [...text.matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => Number(m[0].replace(/,/g, '')));

const SUPER = '⁰¹²³⁴⁵⁶⁷⁸⁹';
function baseAndPower(text: string): [number, number] {
  const m = /(\d+)([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/.exec(text);
  if (!m) return [Number.NaN, Number.NaN];
  const power = [...(m[2] ?? '')].map((c) => SUPER.indexOf(c)).join('');
  return [Number(m[1]), Number(power)];
}

const sumOf = (n: number, term: (i: number) => number) => {
  let s = 0;
  for (let i = 1; i <= n; i++) s += term(i);
  return s;
};
const isPrime = (n: number) => {
  if (n < 2) return false;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return true;
};
const gcd = (a: number, b: number): number => {
  while (b) [a, b] = [b, a % b];
  return a;
};
const root = (n: number, k: number) => {
  let lo = 0;
  let hi = n;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (mid ** k < n) lo = mid;
    else hi = mid;
  }
  return lo;
};
const YEAR = 365 * 24 * 3600;
const SECONDS: Record<string, number> = {
  seconds: 1,
  minutes: 60,
  hours: 3600,
  days: 24 * 3600,
  weeks: 7 * 24 * 3600,
  years: YEAR,
};

const RECOMPUTE: Record<QuickEstimatesFamily, (text: string) => number> = {
  product: (t) => {
    const [a = 0, b = 0] = numbersIn(t);
    return Number(BigInt(a) * BigInt(b));
  },
  quotient: (t) => {
    const [n = 0, d = 0] = numbersIn(t);
    const scaled = (BigInt(n) * 10n ** 12n) / BigInt(d);
    return Number(scaled) / 1e12;
  },
  percent: (t) => {
    const [p = 0, n = 0] = numbersIn(t);
    return (Math.round(p * 10) * n) / 1000;
  },
  'difference-of-squares': (t) => {
    const [a = 0, b = 0] = numbersIn(t);
    return sumOf(a, () => b);
  },
  'square-near-base': (t) => {
    const n = numbersIn(t.replace('²', ''))[0] ?? 0;
    return sumOf(n, () => n);
  },
  'times-quarter': (t) => {
    const [a = 0, b = 0] = numbersIn(t);
    return sumOf(b, () => a);
  },
  'times-near-hundred': (t) => {
    const [a = 0, b = 0] = numbersIn(t);
    return sumOf(a, () => b);
  },
  'square-root': (t) => root(numbersIn(t)[0] ?? 0, 2),
  'cube-root': (t) => root(numbersIn(t)[0] ?? 0, 3),
  power: (t) => {
    const [b, k] = baseAndPower(t);
    let v = 1n;
    for (let i = 0; i < k; i++) v *= BigInt(b);
    return Number(v);
  },
  compound: (t) => {
    const [start = 0, rate = 0, years = 0] = numbersIn(t);
    let v = start;
    for (let y = 0; y < years; y++) v += (v * rate) / 100;
    return v;
  },
  factorial: (t) => {
    const [n = 0, m = 0] = numbersIn(t);
    let f = 1;
    for (let i = n; i > Math.max(1, m); i--) f *= i;
    return f;
  },
  'arithmetic-series': (t) => {
    const [a = 0, b = 0, c = 0, k = 0] = numbersIn(t);
    if (b - a !== c - b) return Number.NaN;
    return sumOf(k, (i) => a + (i - 1) * (b - a));
  },
  'sum-of-squares': (t) => {
    const n = numbersIn(t.replaceAll('²', '')).at(-1) ?? 0;
    return sumOf(n, (i) => i * i);
  },
  'geometric-series': (t) => {
    const [a = 0, b = 0, c = 0, k = 0] = numbersIn(t);
    if (b * b !== a * c) return Number.NaN;
    let term = a;
    let s = 0;
    for (let i = 0; i < k; i++) {
      s += term;
      term = (term * b) / a;
    }
    return s;
  },
  harmonic: (t) => {
    const n = numbersIn(t).at(-1) ?? 0;
    const gamma = 0.5772156649015329;
    return Math.log(n) + gamma + 1 / (2 * n) - 1 / (12 * n ** 2) + 1 / (120 * n ** 4);
  },
  drip: (t) => {
    const [every = 0, ml = 0] = numbersIn(t);
    const drops = YEAR / every;
    return (drops * Math.round(ml * 100)) / 100_000;
  },
  heartbeats: (t) => {
    const [bpm = 0, years = 0] = numbersIn(t);
    return ((bpm * YEAR) / 60) * years;
  },
  reading: (t) => {
    const [pages = 0, words = 0, wpm = 0] = numbersIn(t);
    return (pages * words) / (wpm * 60);
  },
  folding: (t) => {
    const [mm = 0, times = 0] = numbersIn(t);
    let hundredths = Math.round(mm * 100);
    for (let i = 0; i < times; i++) hundredths *= 2;
    return hundredths / 100_000;
  },
  'time-units': (t) => {
    const m = /How many (\w+) are there in (\d+) (\w+)/.exec(t);
    if (!m) return Number.NaN;
    return (Number(m[2]) * (SECONDS[m[3] ?? ''] ?? Number.NaN)) / (SECONDS[m[1] ?? ''] ?? 1);
  },
  energy: (t) => {
    const [lamps = 0, watts = 0, hours = 0, days = 0] = numbersIn(t);
    return (lamps * watts * hours * days) / 1000;
  },
  travel: (t) => {
    const [kmh = 0, hours = 0, days = 0] = numbersIn(t);
    return kmh * hours * days;
  },
  'primes-below': (t) => {
    const n = numbersIn(t)[0] ?? 0;
    let c = 0;
    for (let i = 2; i < n; i++) if (isPrime(i)) c++;
    return c;
  },
  divisors: (t) => {
    const n = numbersIn(t)[0] ?? 0;
    let c = 0;
    for (let d = 1; d <= n; d++) if (n % d === 0) c++;
    return c;
  },
  'trailing-zeros': (t) => {
    const n = numbersIn(t)[0] ?? 0;
    let f = 1n;
    for (let i = 2n; i <= BigInt(n); i++) f *= i;
    const s = f.toString();
    return s.length - s.replace(/0+$/, '').length;
  },
  'multiples-of-either': (t) => {
    const [, n = 0, a = 0, b = 0] = numbersIn(t);
    let c = 0;
    for (let i = 1; i <= n; i++) if (i % a === 0 || i % b === 0) c++;
    return c;
  },
  'digits-of-power': (t) => {
    const [b, k] = baseAndPower(t);
    let digits = [1];
    for (let i = 0; i < k; i++) {
      let carry = 0;
      digits = digits.map((d) => {
        const x = d * b + carry;
        carry = Math.floor(x / 10);
        return x % 10;
      });
      while (carry) {
        digits.push(carry % 10);
        carry = Math.floor(carry / 10);
      }
    }
    return digits.length;
  },
  coprime: (t) => {
    const n = numbersIn(t)[1] ?? 0;
    let c = 0;
    for (let i = 1; i <= n; i++) if (gcd(i, n) === 1) c++;
    return c;
  },
};

const DRAWS = 80;

describe('the families', () => {
  for (const family of QUICK_ESTIMATES_FAMILY_IDS)
    it(`${family}: every truth is what the text gives by another method`, () => {
      const problems: string[] = [];
      const texts = new Set<string>();
      for (let i = 0; i < DRAWS; i++) {
        const q = itemFrom(family, new Rng(7919 * i + 13));
        texts.add(q.text);
        const where = `${family} "${q.text}"`;
        if (q.text.length > QUICK_ESTIMATES_TEXT_MAX) note(problems, `${where}: text too long`);
        if (!q.shortcut || q.shortcut.length > QUICK_ESTIMATES_SHORTCUT_MAX)
          note(problems, `${where}: shortcut ${q.shortcut.length} long`);
        if (!(q.truth > 0) || q.truth > QUICK_ESTIMATES_VALUE_MAX)
          note(problems, `${where}: truth ${q.truth} out of range`);
        if (q.rule === 'exact' && !Number.isInteger(q.truth))
          note(problems, `${where}: an exact truth ${q.truth} is not whole`);
        const entry = { ...q, answer: { outcome: 'skipped' }, ms: 0 };
        if (!QuickEstimatesItem.safeParse(entry).success)
          note(problems, `${where}: the contract refuses it`);
        const value = RECOMPUTE[family](q.text);
        const exact = Number.isInteger(value) && value < 2 ** 53;
        const ok = exact
          ? q.truth === value
          : Math.abs(q.truth - value) <= 5e-6 * Math.abs(value) + 1e-12;
        if (!ok) note(problems, `${where}: truth ${q.truth}, recomputed ${value}`);
      }
      expect(problems).toEqual([]);
      expect(texts.size).toBeGreaterThanOrEqual(DRAWS * 0.6);
    });
});

describe('the deck', () => {
  for (const mode of ['standard', 'short'])
    it(`${mode}: the mode's items, mixed by the contract's rules, over many seeds`, () => {
      const problems: string[] = [];
      const n = quickEstimatesMode(mode).items;
      for (let seed = 0; seed < 250; seed++) {
        const deck = deckFor(mode, seed * 7 + 1);
        if (deck.length !== n) note(problems, `seed ${seed}: ${deck.length} items`);
        const mix = quickEstimatesMixProblems(
          deck.map((q) => q.family),
          mode,
        );
        if (mix.length > 0) note(problems, `seed ${seed}: ${mix.join(', ')}`);
        if (new Set(deck.map((q) => q.text)).size !== deck.length)
          note(problems, `seed ${seed}: an item twice`);
      }
      expect(problems).toEqual([]);
    });
});

const play = (st: RunState, ...actions: RunAction[]) => actions.reduce(runReducer, st);
const tick = (now: number): RunAction => ({ type: 'tick', now });
const typed = (text: string): RunAction => ({ type: 'edit', text });

function started(mode = 'standard', seed = 5): [RunState, number] {
  const now = COUNTDOWN_MS + 20;
  return [runReducer(initRun(mode, seed, 0), tick(now)), now];
}

function accepted(st: RunState, mode: string, elapsedMs: number) {
  const result = resultOf(st);
  expect(result).not.toBeNull();
  expect(quickEstimates.result.safeParse(result).success).toBe(true);
  expect(quickEstimates.check?.(result as never, mode, elapsedMs)).toEqual([]);
  expect(quickEstimates.score(result as never, mode)).toBe(runScore(st));
  return result as NonNullable<ReturnType<typeof resultOf>>;
}

const answerFor = (q: QuickItem, ratio: number) =>
  q.rule === 'exact' ? String(q.truth + Math.round(ratio - 1)) : (q.truth * ratio).toPrecision(6);

describe('the run', () => {
  for (const mode of ['standard', 'short'])
    it(`${mode}: a whole run, close and far, to the end`, () => {
      for (const seed of [1, 77, 2024]) {
        let [st, now] = started(mode, seed);
        let expected = 0;
        const n = quickEstimatesMode(mode).items;
        for (let i = 0; i < n; i++) {
          expect([st.phase, st.index]).toEqual(['asking', i]);
          const q = st.deck[i] as QuickItem;
          const ratio = i % 4 === 3 ? 1.6 : i % 4 === 1 ? 1.08 : 1;
          const text = answerFor(q, ratio);
          expected += quickEstimatesPoints(q.rule, q.truth, Number(text));
          st = play(st, typed(text), { type: 'submit', now: now + 9000 });
          now += 9000 + QUICK_ESTIMATES_MARK_MS;
          st = runReducer(st, tick(now));
        }
        expect(st.phase).toBe('over');
        expect(runScore(st)).toBe(expected);
        const result = accepted(st, mode, now);
        expect(result.items).toHaveLength(n);
        const v = reviewOf(result);
        expect([v.answered, v.passed, v.score, v.max]).toEqual([n, 0, expected, n * 10]);
        expect(v.meanSeconds).toBeCloseTo(9, 1);
        expect(lessonOf(result).length).toBeGreaterThanOrEqual(1);
      }
    });
});
