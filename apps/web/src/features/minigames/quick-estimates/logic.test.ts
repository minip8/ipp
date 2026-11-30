import {
  QUICK_ESTIMATES_FAMILY_IDS,
  QUICK_ESTIMATES_ITEM_MS,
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
import { itemFrom, type QuickItem, scientific } from './items';
import {
  deckFor,
  formatAnswer,
  formatTruth,
  initRun,
  lessonOf,
  markOf,
  NOTES,
  offText,
  parseAnswer,
  type RunAction,
  type RunState,
  readingOf,
  resultOf,
  reviewOf,
  runReducer,
  runScore,
} from './logic';

/** A problem found in a loop, kept to the first ten so a failure stays readable. */
const note = (problems: string[], what: string) => {
  if (problems.length < 10) problems.push(what);
};

// ---------------------------------------------------------------- independent recomputations

/** The numbers of a text, in order: 1,250 and 0.25 and 7. */
const numbersIn = (text: string) =>
  [...text.matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => Number(m[0].replace(/,/g, '')));

const SUPER = '⁰¹²³⁴⁵⁶⁷⁸⁹';
/** "2³⁷" read back as [2, 37]. */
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
/** The root by bisection. */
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
/** Seconds in each unit a time item names. */
const YEAR = 365 * 24 * 3600;
const SECONDS: Record<string, number> = {
  seconds: 1,
  minutes: 60,
  hours: 3600,
  days: 24 * 3600,
  weeks: 7 * 24 * 3600,
  years: YEAR,
};

/**
 * Each family's truth, recomputed from what the item's text says (so the text states everything
 * the answer needs), by enumeration, a loop or exact integers, never the generator's formula.
 */
const RECOMPUTE: Record<QuickEstimatesFamily, (text: string) => number> = {
  product: (t) => {
    const [a = 0, b = 0] = numbersIn(t);
    return Number(BigInt(a) * BigInt(b));
  },
  quotient: (t) => {
    const [n = 0, d = 0] = numbersIn(t);
    // Long division to twelve places.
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
    // n! or n! ÷ m!: the factors above m (none when there is no m) multiplied one by one.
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
    // The asymptotic expansion, good to 1e-12 for n of 100 and more.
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
    // Repeated multiplication on a list of decimal digits, least significant first.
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
  it('number twenty-nine, each with a recomputation', () => {
    expect(QUICK_ESTIMATES_FAMILY_IDS).toHaveLength(29);
    for (const f of QUICK_ESTIMATES_FAMILY_IDS) expect(RECOMPUTE[f], f).toBeTypeOf('function');
  });

  it('cite only facts that are true (the primes shortcut)', () => {
    const below = (n: number) => RECOMPUTE['primes-below'](`How many primes are there below ${n}?`);
    expect([below(100), below(200), below(300)]).toEqual([25, 46, 62]);
  });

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
        // Whole numbers exactly; the rest to the six significant figures an item keeps.
        const ok = exact
          ? q.truth === value
          : Math.abs(q.truth - value) <= 5e-6 * Math.abs(value) + 1e-12;
        if (!ok) note(problems, `${where}: truth ${q.truth}, recomputed ${value}`);
      }
      expect(problems).toEqual([]);
      // Enough variety that runs rarely meet the same item.
      expect(texts.size).toBeGreaterThanOrEqual(DRAWS * 0.6);
    });
});

// ---------------------------------------------------------------- the deck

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

  it('is the same for the same seed and mode, and differs otherwise', () => {
    expect(deckFor('standard', 42)).toEqual(deckFor('standard', 42));
    expect(deckFor('standard', 42)).not.toEqual(deckFor('standard', 43));
    expect(deckFor('short', 42)).not.toEqual(deckFor('standard', 42));
    expect(initRun('short', 9, 0).deck).toEqual(initRun('short', 9, 500).deck);
  });

  it('is quick to build', () => {
    const t0 = performance.now();
    for (let seed = 0; seed < 50; seed++) deckFor('standard', seed);
    expect((performance.now() - t0) / 50).toBeLessThan(20);
  });
});

// ---------------------------------------------------------------- typed answers and display

describe('typed answers', () => {
  const value = (t: string) => {
    const r = parseAnswer(t);
    return r.ok ? r.value : null;
  };
  const why = (t: string) => {
    const r = parseAnswer(t);
    return r.ok ? null : r.reason;
  };

  it('reads plain numbers, grouping, e notation, powers of ten and suffixes as one number', () => {
    for (const t of [
      '3200000',
      '3,200,000',
      '3 200 000',
      '3.2e6',
      '3.2E+6',
      '32e5',
      '3.2 × 10^6',
      '3.2x10^6',
      '3.2*10^6',
      '3.2 · 10 ^ 6',
      '3.2M',
      '3.2 m',
      '3.2mn',
      '3200k',
      '0.0032b',
      '≈ 3.2M',
      '~3,200,000',
    ])
      expect(value(t), t).toBe(3_200_000);
    expect(value('10^6')).toBe(1_000_000);
    expect(value('1.3e12')).toBe(1.3e12);
    expect(value('4e-1')).toBe(0.4);
    expect(value('2.5 × 10^−3')).toBe(0.0025);
    expect(value('7.5bn')).toBe(7.5e9);
    expect(value('0.4096')).toBe(0.4096);
    expect(value('.5')).toBe(0.5);
    expect(value('12.')).toBe(12);
    expect(value('0')).toBe(0);
  });

  it('refuses the empty field, negatives, junk and the absurdly large', () => {
    expect(why('')).toBe('empty');
    expect(why('   ')).toBe('empty');
    expect(why('-5')).toBe('negative');
    expect(why('−3.2M')).toBe('negative');
    for (const t of ['abc', 'e6', '3.2e', '1,23', '1.2.3', '310^6', 'x10^6', 'M', '3.2q', '5-10'])
      expect(why(t), t).toBe('junk');
    expect(why('1e19')).toBe('large');
    expect(why('Infinity')).toBe('junk');
  });

  it('shows what the field reads, and nothing for what is not a number yet', () => {
    expect(readingOf('3.2M')).toBe('Reads as 3,200,000');
    expect(readingOf('1.3e12')).toBe('Reads as 1.3 × 10¹²');
    expect(readingOf('3.2e')).toBeNull();
    expect(readingOf('')).toBeNull();
  });

  it('writes true values, answers and how far off they are', () => {
    expect(formatTruth(14_029_218)).toBe('14,029,218');
    expect(formatTruth(38_696.8)).toBe('38,697');
    expect(formatTruth(230.217)).toBe('230.2');
    expect(formatTruth(0.4096)).toBe('0.4096');
    expect(formatTruth(1_307_674_368_000)).toBe('1.308 × 10¹²');
    expect(formatAnswer(1.23456789e15)).toBe('1.23457 × 10¹⁵');
    expect(scientific(5e-3, 3)).toBe('5 × 10⁻³');
    expect(offText('estimate', 100, 104.2)).toBe('4.2% high');
    expect(offText('estimate', 100, 88)).toBe('12% low');
    expect(offText('estimate', 100, 100.01)).toBe('spot on');
    expect(offText('estimate', 100, 240)).toBe('2.4× too high');
    expect(offText('estimate', 100, 0.5)).toBe('200× too low');
    expect(offText('estimate', 100, 0)).toBe('zero');
    expect(offText('exact', 46, 46)).toBe('exact');
    expect(offText('exact', 46, 43)).toBe('3 too low');
  });
});

// ---------------------------------------------------------------- the run

const play = (st: RunState, ...actions: RunAction[]) => actions.reduce(runReducer, st);
const tick = (now: number): RunAction => ({ type: 'tick', now });
const typed = (text: string): RunAction => ({ type: 'edit', text });

function started(mode = 'standard', seed = 5): [RunState, number] {
  const now = COUNTDOWN_MS + 20;
  return [runReducer(initRun(mode, seed, 0), tick(now)), now];
}

/** The result passes the contract, and its score is what the screen showed. */
function accepted(st: RunState, mode: string, elapsedMs: number) {
  const result = resultOf(st);
  expect(result).not.toBeNull();
  expect(quickEstimates.result.safeParse(result).success).toBe(true);
  expect(quickEstimates.check?.(result as never, mode, elapsedMs)).toEqual([]);
  expect(quickEstimates.score(result as never, mode)).toBe(runScore(st));
  return result as NonNullable<ReturnType<typeof resultOf>>;
}

/** An answer to type for an item: the truth times `ratio`, or for an exact item off by `ratio − 1`. */
const answerFor = (q: QuickItem, ratio: number) =>
  q.rule === 'exact' ? String(q.truth + Math.round(ratio - 1)) : (q.truth * ratio).toPrecision(6);

describe('the run', () => {
  it('counts down, then asks the first item with its minute from the end of the countdown', () => {
    let st = initRun('standard', 5, 0);
    expect([st.phase, st.frame]).toEqual(['countdown', 3]);
    st = runReducer(st, tick(1500));
    expect(st.frame).toBe(2);
    st = runReducer(st, tick(COUNTDOWN_MS + 40));
    expect([st.phase, st.phaseAt, st.index, st.frame]).toEqual(['asking', COUNTDOWN_MS, 0, 60]);
    expect(runReducer(st, tick(COUNTDOWN_MS + 500))).toBe(st);
    expect(runReducer(st, tick(COUNTDOWN_MS + 1000)).frame).toBe(59);
  });

  it('marks an answer with the truth, how far off and the points, then moves on', () => {
    let [st, now] = started();
    const q0 = st.deck[0] as QuickItem;
    st = play(st, typed(answerFor(q0, 1)), { type: 'submit', now: now + 12_345 });
    expect(st.phase).toBe('mark');
    expect(st.entries[0]).toMatchObject({ family: q0.family, truth: q0.truth, ms: 12_345 + 20 });
    expect(markOf(st.entries[0] as never)).toMatchObject({ outcome: 'right' });
    expect(markOf(st.entries[0] as never).text).toMatch(/^True value .+ · 10 points$/);
    expect(runScore(st)).toBe(10);
    // The field takes nothing during the mark.
    expect(runReducer(st, typed('1'))).toBe(st);
    now += 12_345;
    st = runReducer(st, tick(now + QUICK_ESTIMATES_MARK_MS));
    expect([st.phase, st.index, st.draft]).toEqual(['asking', 1, '']);
    now += QUICK_ESTIMATES_MARK_MS;
    const q1 = st.deck[1] as QuickItem;
    st = play(st, typed(answerFor(q1, 3)), { type: 'submit', now });
    expect(markOf(st.entries[1] as never).outcome).toBe('wrong');
    expect(markOf(st.entries[1] as never).text).toMatch(/· 0 points$/);
    accepted(st, 'standard', now);
  });

  it('refuses what is not a number with a note, and typing clears it', () => {
    let [st, now] = started();
    st = play(st, { type: 'submit', now });
    expect([st.phase, st.note]).toEqual(['asking', NOTES.empty]);
    st = play(st, typed('3.2e'), { type: 'submit', now });
    expect(st.note).toBe(NOTES.junk);
    st = play(st, typed('-4'), { type: 'submit', now });
    expect(st.note).toBe(NOTES.negative);
    expect([st.notes, st.entries.length]).toEqual([3, 0]);
    st = runReducer(st, typed('4'));
    expect(st.note).toBeNull();
    expect(runReducer(st, typed('9'.repeat(60))).draft).toHaveLength(24);
    now += 10;
    st = play(st, typed('4k'), { type: 'submit', now });
    expect(st.entries[0]?.answer).toEqual({ outcome: 'answered', value: 4000 });
  });

  it('a skip passes for 0, and an item that runs out is a timeout, its draft not sent', () => {
    let [st, now] = started();
    st = runReducer(st, { type: 'skip', now: now + 500 });
    expect(st.entries[0]).toMatchObject({ answer: { outcome: 'skipped' }, ms: 520 });
    expect(markOf(st.entries[0] as never)).toMatchObject({ outcome: 'skipped' });
    now += 500 + QUICK_ESTIMATES_MARK_MS;
    st = runReducer(st, tick(now));
    const q = st.deck[1] as QuickItem;
    st = runReducer(st, typed(String(q.truth)));
    st = runReducer(st, tick(now + QUICK_ESTIMATES_ITEM_MS - 1));
    expect([st.phase, st.frame]).toEqual(['asking', 1]);
    st = runReducer(st, tick(now + QUICK_ESTIMATES_ITEM_MS + 5));
    expect([st.phase, st.phaseAt]).toEqual(['mark', now + QUICK_ESTIMATES_ITEM_MS]);
    expect(st.entries[1]).toMatchObject({
      answer: { outcome: 'timeout' },
      ms: QUICK_ESTIMATES_ITEM_MS,
    });
    expect(markOf(st.entries[1] as never).text).toMatch(/· out of time$/);
    expect(runScore(st)).toBe(0);
    accepted(st, 'standard', now + QUICK_ESTIMATES_ITEM_MS);
  });

  it('a tick after a long gap runs out the clock and moves on to the next item', () => {
    let [st] = started();
    st = runReducer(st, tick(COUNTDOWN_MS + QUICK_ESTIMATES_ITEM_MS + QUICK_ESTIMATES_MARK_MS + 1));
    expect([st.phase, st.index, st.entries.length]).toEqual(['asking', 1, 1]);
  });

  it('reports nothing when stopped before an answer, and the answers so far after one', () => {
    let st = runReducer(initRun('standard', 5, 0), { type: 'stop' });
    expect([st.phase, resultOf(st)]).toEqual(['over', null]);
    expect(runReducer(st, tick(999_999))).toBe(st);
    const [first, now] = started();
    st = play(first, { type: 'skip', now }, { type: 'stop' });
    expect(st.phase).toBe('over');
    expect(accepted(st, 'standard', now).items).toHaveLength(1);
  });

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

// ---------------------------------------------------------------- the review

describe('the review', () => {
  const entry = (
    family: QuickEstimatesFamily,
    truth: number,
    value: number | null,
    ms = 20_000,
  ): QuickEstimatesItem => ({
    family,
    text: `${family} ${truth} ${value}`,
    truth,
    shortcut: 'Round first.',
    answer: value === null ? { outcome: 'skipped' } : { outcome: 'answered', value },
    ms,
  });

  it('counts close items, the typical miss, exact items and passes', () => {
    const v = reviewOf({
      items: [
        entry('product', 1000, 1020), // 10
        entry('square-root', 100, 125), // 7
        entry('drip', 100, 200), // 0
        entry('primes-below', 46, 46), // 10
        entry('divisors', 30, 31), // 5
        entry('harmonic', 7.48, null),
      ],
    });
    expect([v.score, v.answered, v.close, v.passed]).toEqual([32, 5, 3, 1]);
    expect([v.exactItems, v.exactRight]).toEqual([2, 1]);
    expect(v.medianOff).toBeCloseTo(0.25);
    expect(v.rows.map((r) => r.outcome)).toEqual([
      'close',
      'close',
      'far',
      'close',
      'far',
      'skipped',
    ]);
    expect(v.rows[2]?.off).toBe('100% high');
    expect(v.byKind.map((k) => k.kind)).toEqual([
      'arithmetic',
      'powers',
      'series',
      'rates',
      'counting',
    ]);
  });

  it('names a lean, the costliest kind, inexact counts and timeouts', () => {
    const high = lessonOf({
      items: [
        entry('product', 100, 130),
        entry('quotient', 100, 125),
        entry('square-root', 100, 140),
        entry('power', 100, 120),
        entry('primes-below', 46, 50),
        entry('divisors', 30, 36),
        {
          ...entry('drip', 100, null),
          answer: { outcome: 'timeout' },
          ms: QUICK_ESTIMATES_ITEM_MS,
        },
        {
          ...entry('reading', 9, null),
          answer: { outcome: 'timeout' },
          ms: QUICK_ESTIMATES_ITEM_MS,
        },
      ],
    });
    expect(high[0]).toMatch(/ran high: the middle one was 27% above/);
    expect(high.join(' ')).toMatch(/The rates and units cost you most: 0 of 20/);
    expect(high.join(' ')).toMatch(/0 of 2 exact items were exact/);
    expect(high.join(' ')).toMatch(/2 items ran out of time/);
    // Close but all on one side is still a lean; spread both ways is not.
    const allHigh = ['product', 'quotient', 'square-root', 'power'] as const;
    expect(lessonOf({ items: allHigh.map((f) => entry(f, 100, 104)) })[0]).toMatch(/ran high/);
    const both = lessonOf({ items: allHigh.map((f, i) => entry(f, 100, i % 2 ? 104 : 96)) });
    expect(both[0]).toMatch(/no lean either way/);
    const none = lessonOf({ items: [entry('product', 100, null)] });
    expect(none).toEqual([expect.stringMatching(/Give a number for every item/)]);
  });
});
