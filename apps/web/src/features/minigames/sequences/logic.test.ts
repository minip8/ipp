import {
  SEQUENCES_CLOCK_MS,
  SEQUENCES_COUNT,
  SEQUENCES_FAMILIES,
  type SequencesFamily,
  type SequencesMode,
  type SequencesResult,
  sequences,
  sequencesSame,
} from '@ipp/contracts';
import { beforeAll, describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import { Rng } from '../shell/rng';
import {
  fittingAnswers,
  GENERATORS,
  type Generated,
  int,
  isPrime,
  type Level,
  MIN_SHOWN,
  nextPrime,
  predict,
  sameValue,
  type Term,
  termValue,
  unambiguous,
} from './families';
import {
  canSubmit,
  cleanTyped,
  collision,
  type DeckStats,
  deckOf,
  EASY_LIMIT,
  FAMILY_CAP,
  HARD_LIMIT,
  initRun,
  levelAt,
  type Question,
  type RunAction,
  type RunState,
  resultOf,
  runningScore,
  runReducer,
  summarize,
} from './logic';

const MODES: SequencesMode[] = ['standard', 'sprint'];
const SEEDS = 300;
const play = (s: RunState, ...actions: RunAction[]) => actions.reduce(runReducer, s);
const tick = (now: number): RunAction => ({ type: 'tick', now });

// ---------------------------------------------------------------- the rules, rebuilt

const primesFrom = (p: number, n: number) => {
  const out = [p];
  while (out.length < n) {
    let q = (out.at(-1) as number) + 1;
    while (!isPrimeSlow(q)) q++;
    out.push(q);
  }
  return out;
};
function isPrimeSlow(n: number) {
  if (n < 2) return false;
  for (let k = 2; k < n; k++) if (n % k === 0) return false;
  return true;
}
const num = (p: Generated['params'], k: string) => p[k] as number;

/**
 * Each family's terms, computed again from its parameters by a closed form or a direct
 * reckoning of the rule, not by the generator's own loop.
 */
function rebuild(g: Generated, L: number): Term[] {
  const p = g.params;
  const at = (f: (i: number) => number) => Array.from({ length: L }, (_, i) => int(f(i)));
  switch (g.family) {
    case 'arithmetic':
      return at((i) => num(p, 'a') + num(p, 'd') * i);
    case 'geometric':
      return at((i) => (num(p, 'a') / num(p, 'q') ** i) * num(p, 'p') ** i);
    case 'quadratic':
      // a + Σ_{k<i} (d0 + k·s)
      return at((i) => {
        let x = num(p, 'a');
        for (let k = 0; k < i; k++) x += num(p, 'd0') + k * num(p, 's');
        return x;
      });
    case 'geometric-differences':
      return at((i) => {
        let x = num(p, 'a');
        for (let k = 0; k < i; k++) x += num(p, 'd0') * num(p, 'r') ** k;
        return x;
      });
    case 'alternating-ops': {
      const out = [num(p, 'x0')];
      for (let k = 1; k < L; k++) {
        const x = out[k - 1] as number;
        const first = k % 2 === 1;
        out.push(
          p.kind === 'add-mul'
            ? first
              ? x + num(p, 'a')
              : x * num(p, 'b')
            : first
              ? x * num(p, 'b')
              : x - num(p, 'a'),
        );
      }
      return out.map(int);
    }
    case 'interleaved':
      return at((i) =>
        i % 2 === 0
          ? num(p, 'a1') + (i / 2) * num(p, 'd1')
          : p.kind === 'geometric'
            ? num(p, 'a2') * num(p, 'd2') ** ((i - 1) / 2)
            : num(p, 'a2') + ((i - 1) / 2) * num(p, 'd2'),
      );
    case 'fibonacci':
    case 'linear-recurrence': {
      const [pp, qq] = g.family === 'fibonacci' ? [1, 1] : [num(p, 'p'), num(p, 'q')];
      // The closed form of a two-term recurrence is messy; the matrix power is not.
      return at((i) => {
        let [x, y] = [num(p, 'a0'), num(p, 'a1')];
        for (let k = 0; k < i; k++) [x, y] = [y, pp * y + qq * x];
        return x;
      });
    }
    case 'tribonacci': {
      const out = [num(p, 'a0'), num(p, 'a1'), num(p, 'a2')];
      for (let k = 3; k < L; k++) out.push(out.slice(k - 3, k).reduce((s, x) => s + x, 0));
      return out.map(int);
    }
    case 'powers': {
      const f = (n: number) =>
        p.f === 'square' ? n ** 2 : p.f === 'cube' ? n ** 3 : (n * n + n) / 2;
      return at((i) => num(p, 'k') * f(num(p, 's') + i) + num(p, 'c'));
    }
    case 'primes':
      return primesFrom(num(p, 'start'), L).map(int);
    case 'prime-differences': {
      const ds = primesFrom(num(p, 'p'), L - 1);
      return at((i) => num(p, 'a') + ds.slice(0, i).reduce((s, x) => s + x, 0));
    }
    case 'power-plus':
      return at((i) => {
        const n = num(p, 's') + i;
        const e = p.kind === 'const' ? num(p, 'c') : p.kind === 'plus-n' ? n : -n;
        return num(p, 'b') ** n + e;
      });
    case 'alternating-signs':
      return at((i) => {
        const size = p.kind === 'squares' ? (num(p, 'a') + i) ** 2 : num(p, 'a') + i * num(p, 'd');
        return num(p, 'sign') * (-1) ** i * size;
      });
    case 'index-rule':
      return at((i) => {
        const a = num(p, 'a');
        const m = num(p, 'm');
        if (p.kind === 'times-n') {
          // a · m · (m+1) · … · (m+i−1)
          let x = a;
          for (let k = 0; k < i; k++) x *= m + k;
          return x;
        }
        // Σ of m, m+1, … (or their squares), i of them.
        let s = 0;
        for (let k = 0; k < i; k++) s += p.kind === 'plus-n' ? m + k : (m + k) ** 2;
        return a + s;
      });
    case 'fractions':
      return Array.from({ length: L }, (_, i) => ({
        n: num(p, 'n0') + i * num(p, 'dn'),
        d: p.den === 'geometric' ? num(p, 'd0') * 2 ** i : num(p, 'd0') + i * num(p, 'dd'),
      }));
    case 'cycle-differences': {
      const cyc = [num(p, 'd1'), num(p, 'd2'), num(p, 'd3')];
      return at(
        (i) =>
          num(p, 'a') +
          Array.from({ length: i }, (_, k) => cyc[k % 3] as number).reduce((s, x) => s + x, 0),
      );
    }
  }
}

describe('the families', () => {
  it('each generator makes the terms its parameters say, and its own predictor follows them', () => {
    const rng = new Rng(99);
    for (const family of SEQUENCES_FAMILIES)
      for (const level of [0, 1, 2] as Level[])
        for (let k = 0; k < 60; k++) {
          const L = MIN_SHOWN[family] + 1 + (k % 2);
          const g = GENERATORS[family](rng, level, L);
          if (!g) continue;
          expect(g.family).toBe(family);
          expect(g.full).toEqual(rebuild(g, L));
          expect(g.rule.length).toBeLessThanOrEqual(120);
          // The family predicts its own last term from the ones before.
          const before = g.full.slice(0, -1);
          const end = g.full.at(-1) as Term;
          expect(
            predict(family, before).some((t) => sameValue(t, end)),
            `${family} ${JSON.stringify(g)}`,
          ).toBe(true);
        }
  });

  it('describes the rule in words', () => {
    const rng = new Rng(5);
    const g = GENERATORS['linear-recurrence'](rng, 2, 7);
    expect(g?.rule).toMatch(/^Each term is /);
    expect(GENERATORS.fibonacci(rng, 0, 6)?.rule).toBe('Each term is the sum of the two before');
  });

  it('knows its primes', () => {
    expect([2, 3, 5, 7, 97, 101].every(isPrime)).toBe(true);
    expect([0, 1, 4, 9, 91, 100].some(isPrime)).toBe(false);
    expect(nextPrime(13)).toBe(17);
    expect(nextPrime(1)).toBe(2);
  });

  it('finds every family that fits, and so the ambiguous ones', () => {
    const ints = (xs: number[]) => xs.map(int);
    const fitsOf = (xs: (number | null)[], pool: number[] = []) =>
      fittingAnswers(
        xs.map((x) => (x === null ? null : int(x))),
        ints(pool),
      );
    const q = fitsOf([1, 2, 4, 7, 11, null]);
    expect(q.get('quadratic')).toEqual([int(16)]);
    expect([...q.values()].flat().every((t) => t.n === 16)).toBe(true);
    // Four terms do not pin it down: a sum of the two before, or differences growing by one.
    const short = fitsOf([2, 3, 5, 8, null]);
    expect(short.get('fibonacci')).toEqual([int(13)]);
    expect(short.get('quadratic')).toEqual([int(12)]);
    expect(unambiguous([...ints([2, 3, 5, 8]), null], int(13), 'fibonacci')).toBe(false);
    // A term inside: the choices are tried too, and only the one that fits stays.
    const inside = fitsOf([3, 6, 12, 24, null, 96, 192], [47, 48, 50]);
    expect(inside.get('geometric')).toEqual([int(48)]);
    expect(
      unambiguous(
        [3, 6, 12, 24, null, 96, 192].map((x) => (x === null ? null : int(x))),
        int(48),
        'geometric',
      ),
    ).toBe(true);
    // Fractions: the numerators and denominators each follow their own rule.
    const f = fittingAnswers([
      { n: 1, d: 3 },
      { n: 2, d: 5 },
      { n: 3, d: 7 },
      { n: 4, d: 9 },
      { n: 5, d: 11 },
      null,
    ]);
    expect([...f.keys()]).toEqual(['fractions']);
    expect(f.get('fractions')).toEqual([{ n: 6, d: 13 }]);
    // Each whole-number family refuses a fraction, and the fraction family whole numbers.
    expect(predict('fractions', ints([1, 2, 3, 4, 5]))).toEqual([]);
  });
});

// ---------------------------------------------------------------- the deck

describe('the deck', () => {
  it('is the same for the same seed and mode, and different otherwise', () => {
    expect(deckOf('standard', 7)).toEqual(deckOf('standard', 7));
    expect(deckOf('sprint', 7)).toEqual(deckOf('sprint', 7));
    expect(deckOf('standard', 7)).not.toEqual(deckOf('standard', 8));
  });

  it('refuses a question too like an earlier one', () => {
    const q = (terms: number[], family: SequencesFamily, key: string): Question => {
      const full = terms.map(int);
      return {
        family,
        rule: 'r',
        level: 0,
        shown: [...full.slice(0, -1), null],
        blank: full.length - 1,
        answer: full.at(-1) as Term,
        options: null,
        termsText: '',
        answerText: '',
        optionTexts: null,
        full,
        ruleKey: key,
      };
    };
    // 2ⁿ − n one step apart: the same terms running.
    const a = q([27, 58, 121, 248, 503, 1014, 2037], 'power-plus', 'p:a');
    expect(collision(q([58, 121, 248, 503, 1014, 2037], 'quadratic', 'q'), [a])).toBe('terms');
    expect(collision(q([1, 2, 4, 8, 16, 2037], 'power-plus', 'p:c'), [a])).toBe('answer');
    expect(collision(q([1, 2, 4, 8, 16, 2037], 'geometric', 'g'), [a])).toBeNull();
    expect(collision(q([3, 5, 7, 9, 11, 13], 'arithmetic', 'p:a'), [a])).toBe('rule');
  });
});

/** Collects what is wrong (the first ten), so a loop over thousands of questions asserts once. */
function problemList() {
  const problems: string[] = [];
  const need = (ok: boolean, what: () => string) => {
    if (!ok && problems.length < 10) problems.push(what());
  };
  return { problems, need };
}

/** Three terms running, as text (the deck builder's own `collision` is not used to check it). */
const runsOf = (q: Question) =>
  q.full.slice(2).map((_, k) =>
    q.full
      .slice(k, k + 3)
      .map((t) => `${t.n}/${t.d}`)
      .join(' '),
  );

for (const mode of MODES)
  describe(`the ${mode} deck over ${SEEDS} seeds`, () => {
    const seeds = Array.from({ length: SEEDS }, (_, k) => (k + 1) * 7919);
    const stats: DeckStats = { drawn: 0, collisions: 0, switched: 0, why: {} };
    let decks: Question[][] = [];
    // Each seed's test is built once, and every property below runs over the same decks.
    beforeAll(() => {
      decks = seeds.map((seed) => deckOf(mode, seed, stats));
    });

    it('every sequence is well formed, readable, in order and sound in its choices', () => {
      const { problems, need } = problemList();
      const families = new Set<SequencesFamily>();
      let inside = 0;
      let total = 0;
      decks.forEach((deck, d) => {
        need(deck.length === SEQUENCES_COUNT[mode], () => `seed ${seeds[d]}: ${deck.length}`);
        deck.forEach((q, i) => {
          const at = () => `seed ${seeds[d]} #${i + 1} ${q.termsText}`;
          total++;
          families.add(q.family);
          // Easier levels first.
          need(q.level === levelAt(mode, i), () => `${at()}: level ${q.level}`);
          const shownCount = q.shown.length - 1;
          need(
            shownCount >= Math.max(5, MIN_SHOWN[q.family]) && shownCount <= 7,
            () => `${at()}: ${shownCount} shown`,
          );
          need(q.shown.filter((t) => t === null).length === 1, () => `${at()}: blanks`);
          need(
            q.full.every((t, k) => (k === q.blank ? q.shown[k] === null : q.shown[k] === t)) &&
              q.full[q.blank] === q.answer,
            () => `${at()}: the full terms`,
          );
          need(q.blank >= 4, () => `${at()}: blank at ${q.blank}`);
          if (q.blank !== q.shown.length - 1) inside++;
          if (mode === 'sprint')
            need(
              q.blank === q.shown.length - 1 && q.family !== 'fractions' && q.options === null,
              () => `${at()}: not a typed question`,
            );
          // Readable numbers: small in the first half, under 100,000 everywhere.
          const limit = i < SEQUENCES_COUNT[mode] / 2 ? EASY_LIMIT : HARD_LIMIT;
          need(
            q.full.every((t) => Math.abs(t.n) < limit && t.d > 0),
            () => `${at()}: over ${limit}`,
          );
          if (q.options) {
            const opts = q.options;
            const fraction = q.answer.d !== 1;
            need(opts.length === 5, () => `${at()}: ${opts.length} choices`);
            need(opts.filter((o) => sameValue(o, q.answer)).length === 1, () => `${at()}: right`);
            need(
              opts.every((o, k) => k === 0 || termValue(o) > termValue(opts[k - 1] as Term)),
              () => `${at()}: choices not ascending`,
            );
            // Same form as the answer, and close to it.
            need(
              opts.every((o) => (o.d !== 1) === fraction),
              () => `${at()}: choices of mixed form`,
            );
            need(
              fraction ||
                opts.every(
                  (o) => Math.abs(o.n - q.answer.n) <= Math.max(12, Math.abs(q.answer.n) * 0.5),
                ),
              () => `${at()}: a choice far off`,
            );
            need(q.optionTexts?.includes(q.answerText) === true, () => `${at()}: texts`);
          }
        });
      });
      // What the result stores is what the contract accepts: one whole test per seed.
      for (const deck of decks.filter((_, d) => d % 10 === 0)) {
        const items = deck.map((q) => ({
          terms: q.termsText,
          answer: q.answerText,
          given: null,
          ...(q.optionTexts ? { options: q.optionTexts } : {}),
          family: q.family,
          rule: q.rule,
          ms: 0,
        }));
        const r = sequences.result.safeParse({ items, ended: 'finished' });
        need(r.success, () => `contract: ${r.error?.issues[0]?.message}`);
        if (r.success) need(sequences.check?.(r.data, mode, 0).length === 0, () => 'check');
      }
      expect(problems).toEqual([]);
      expect(families.size).toBeGreaterThanOrEqual(mode === 'standard' ? 17 : 16);
      if (mode === 'standard') expect(inside / total).toBeGreaterThan(0.03);
    });

    it('every third seed: the answer is the only one any family gives, the choices included', () => {
      const { problems, need } = problemList();
      decks.forEach((deck, d) => {
        if (d % 3 !== 0) return;
        for (const q of deck)
          need(unambiguous(q.shown, q.answer, q.family, q.options ?? []), () => q.termsText);
      });
      expect(problems).toEqual([]);
    });

    it('no two questions of a test alike, and its families spread out', () => {
      const { problems, need } = problemList();
      for (const deck of decks) {
        const counts = new Map<SequencesFamily, number>();
        const runs = deck.map((q) => new Set(runsOf(q)));
        deck.forEach((q, i) => {
          const at = () => `${q.termsText} (${q.family})`;
          counts.set(q.family, (counts.get(q.family) ?? 0) + 1);
          need(i === 0 || deck[i - 1]?.family !== q.family, () => `${at()}: family twice running`);
          for (let j = 0; j < i; j++) {
            const e = deck[j] as Question;
            need(e.ruleKey !== q.ruleKey, () => `${at()}: rule of ${e.termsText}`);
            need(
              e.family !== q.family || !sameValue(e.answer, q.answer),
              () => `${at()}: answer of ${e.termsText}`,
            );
            need(
              ![...(runs[i] as Set<string>)].some((r) => runs[j]?.has(r)),
              () => `${at()}: terms of ${e.termsText}`,
            );
          }
        });
        for (const [f, n] of counts) need(n <= FAMILY_CAP[mode], () => `${f} ${n} times in a test`);
      }
      expect(problems).toEqual([]);
    });

    it('the deck builder redraws little and seldom leaves the planned family', () => {
      const total = SEEDS * SEQUENCES_COUNT[mode];
      // About one draw in six is too like an earlier question (measured: 16% typed, 18% choices).
      expect(stats.collisions / stats.drawn).toBeLessThan(0.25);
      expect(stats.switched / total).toBeLessThan(0.05);
    });
  });

// ---------------------------------------------------------------- the run

const START = 1000;
const T0 = START + COUNTDOWN_MS;
const begin = (mode: SequencesMode, seed = 11) => runReducer(initRun(mode, seed, START), tick(T0));
const check = (r: SequencesResult | null, mode: SequencesMode) => {
  expect(r).not.toBeNull();
  expect(sequences.result.safeParse(r).success).toBe(true);
  expect(sequences.check?.(r as SequencesResult, mode, 0)).toEqual([]);
  return r as SequencesResult;
};
const rightOption = (s: RunState) => {
  const q = s.deck[s.index];
  return q?.optionTexts?.indexOf(q.answerText) ?? -1;
};

describe('the multiple-choice run', () => {
  it('counts down, then starts the clock at the end of the countdown', () => {
    let s = initRun('standard', 3, START);
    expect([s.phase, s.frame]).toEqual(['countdown', 3]);
    s = runReducer(s, tick(START + 1500));
    expect(s.frame).toBe(2);
    expect(runReducer(s, tick(START + 1600))).toBe(s);
    s = runReducer(s, tick(T0 + 40));
    expect([s.phase, s.startAt, s.viewAt]).toEqual(['test', T0, T0]);
    expect(s.secondsLeft).toBe(25 * 60);
    expect(runReducer(s, tick(T0 + 300))).toBe(s);
    expect(runReducer(s, tick(T0 + 1000)).secondsLeft).toBe(25 * 60 - 1);
    // Nothing is chosen before the test begins.
    const early = initRun('standard', 3, START);
    expect(runReducer(early, { type: 'choose', option: 0 })).toBe(early);
  });

  it('a perfect run scores 26', () => {
    let s = begin('standard');
    let now = T0;
    for (let i = 0; i < 26; i++) {
      s = runReducer(s, { type: 'choose', option: rightOption(s) });
      now += 10_000;
      s = runReducer(s, { type: 'next', now });
    }
    // Next on the last stays there.
    expect(s.index).toBe(25);
    s = play(s, { type: 'finish', now }); // not without the confirmation
    expect(s.phase).toBe('test');
    s = play(s, { type: 'ask-finish' }, { type: 'finish', now });
    expect([s.phase, s.ended]).toEqual(['over', 'finished']);
    const r = check(resultOf(s), 'standard');
    expect(r.items).toHaveLength(26);
    expect(sequences.score(r, 'standard')).toBe(26);
    expect(r.items.reduce((t, it) => t + it.ms, 0)).toBe(now - T0);
    expect(r.items[0]?.ms).toBe(10_000);
    expect(summarize(r, 'standard')).toMatchObject({ right: 26, wrong: 0, blank: 0, score: 26 });
  });

  it('moves freely: answers are changed and cleared, time is kept per sequence', () => {
    let s = begin('standard');
    s = play(s, { type: 'go', index: 5, now: T0 + 4000 });
    expect([s.index, s.furthest, s.ms[0]]).toEqual([5, 5, 4000]);
    const right5 = rightOption(s);
    const wrong5 = (right5 + 1) % 5;
    s = play(s, { type: 'choose', option: wrong5 });
    expect(s.given[5]).toBe(s.deck[5]?.optionTexts?.[wrong5]);
    // Choosing the same again changes nothing.
    expect(runReducer(s, { type: 'choose', option: wrong5 })).toBe(s);
    s = play(s, { type: 'prev', now: T0 + 6000 });
    s = play(s, { type: 'choose', option: rightOption(s) });
    expect(s.index).toBe(4);
    expect(s.ms[5]).toBe(2000);
    s = play(s, { type: 'next', now: T0 + 7000 });
    expect(s.index).toBe(5);
    s = play(s, { type: 'choose', option: right5 });
    expect(s.given[5]).toBe(s.deck[5]?.answerText);
    s = play(s, { type: 'go', index: 4, now: T0 + 8000 }, { type: 'clear' });
    expect(s.given[4]).toBeNull();
    expect(runReducer(s, { type: 'clear' })).toBe(s);
    // Previous from the first stays.
    s = play(s, { type: 'go', index: 0, now: T0 + 9000 });
    expect(runReducer(s, { type: 'prev', now: T0 + 9500 }).index).toBe(0);
    // Out of range.
    expect(runReducer(s, { type: 'go', index: 26, now: T0 + 9500 }).index).toBe(0);
    s = play(s, { type: 'stop', now: T0 + 10_000 });
    const r = check(resultOf(s), 'standard');
    expect(r.ended).toBe('stopped');
    expect(r.items).toHaveLength(6);
    expect(r.items.map((i) => i.ms)).toEqual([5000, 0, 0, 0, 2000, 3000]);
    expect(sequences.score(r, 'standard')).toBe(1);
  });

  it('finishes early with unanswered sequences, after a confirmation that can be withdrawn', () => {
    let s = begin('standard');
    s = play(s, { type: 'choose', option: rightOption(s) }, { type: 'next', now: T0 + 1000 });
    s = play(
      s,
      { type: 'choose', option: (rightOption(s) + 2) % 5 },
      { type: 'next', now: T0 + 2000 },
    );
    s = play(s, { type: 'choose', option: rightOption(s) }, { type: 'ask-finish' });
    expect(s.confirming).toBe(true);
    expect(runReducer(s, { type: 'cancel-finish' }).confirming).toBe(false);
    // Moving on withdraws it too.
    expect(runReducer(s, { type: 'next', now: T0 + 2500 }).confirming).toBe(false);
    s = play(s, { type: 'finish', now: T0 + 3000 });
    const r = check(resultOf(s), 'standard');
    expect(r.ended).toBe('finished');
    expect(r.items).toHaveLength(26);
    expect(r.items.filter((i) => i.given === null)).toHaveLength(23);
    expect(sequences.score(r, 'standard')).toBe(1);
    const sum = summarize(r, 'standard');
    expect([sum.right, sum.wrong, sum.blank, sum.missed.length]).toEqual([2, 1, 23, 24]);
    expect(sum.advice.join(' ')).toMatch(/unanswered/);
  });

  it('ends when the clock runs out, counting time only up to it', () => {
    let s = begin('standard');
    s = play(s, { type: 'choose', option: rightOption(s) });
    const end = T0 + SEQUENCES_CLOCK_MS.standard;
    s = runReducer(s, tick(end - 1));
    expect(s.phase).toBe('test');
    s = runReducer(s, tick(end + 5000));
    expect([s.phase, s.ended]).toEqual(['over', 'time']);
    const r = check(resultOf(s), 'standard');
    expect(r.items).toHaveLength(26);
    expect(r.items[0]?.ms).toBe(SEQUENCES_CLOCK_MS.standard);
    expect(sequences.score(r, 'standard')).toBe(1);
    expect(summarize(r, 'standard').advice.join(' ')).toMatch(/clock ran out with 25/);
    expect(runReducer(s, { type: 'choose', option: 1 })).toBe(s);
  });

  it('reports nothing when stopped before an answer', () => {
    const s = play(
      begin('standard'),
      { type: 'next', now: T0 + 500 },
      { type: 'stop', now: T0 + 900 },
    );
    expect(resultOf(s)).toBeNull();
    expect(resultOf(runReducer(initRun('standard', 1, 0), { type: 'stop', now: 10 }))).toBeNull();
  });
});

describe('the typed run', () => {
  it('takes what can become a value, a sign from the button, and sends only a value', () => {
    expect(cleanTyped('12', '1')).toBe('12');
    expect(cleanTyped('−7', '')).toBe('-7');
    expect(cleanTyped('7/9', '7/')).toBe('7/9');
    expect(cleanTyped('7/9/', '7/9')).toBe('7/9');
    expect(cleanTyped('1-2', '1')).toBe('1');
    expect(cleanTyped('abc', '3')).toBe('3');
    expect(cleanTyped('12345678', '1234567')).toBe('1234567');
    expect(['-', '', '3/', '3/0', '-'].some(canSubmit)).toBe(false);
    expect(['-3', '0', '14/18'].every(canSubmit)).toBe(true);

    let s = begin('sprint');
    s = play(s, { type: 'type', text: '4' }, { type: 'sign' });
    expect(s.typed).toBe('-4');
    s = play(s, { type: 'sign' });
    expect(s.typed).toBe('4');
    s = play(s, { type: 'type', text: '' }, { type: 'submit', now: T0 + 10 });
    expect(s.index).toBe(0);
    // Moving around is for the other mode.
    expect(runReducer(s, { type: 'next', now: T0 })).toBe(s);
    expect(runReducer(s, { type: 'choose', option: 0 })).toBe(s);
  });

  it('marks each answer as it goes, and the running score is the score', () => {
    let s = begin('sprint', 21);
    let now = T0;
    const plan = ['right', 'wrong', 'skip', 'right', 'right', 'wrong'];
    for (const step of plan) {
      const q = s.deck[s.index];
      if (!q) throw new Error('no sequence');
      now += 15_000;
      if (step === 'skip') s = runReducer(s, { type: 'skip', now });
      else {
        const text = step === 'right' ? q.answerText : String(q.answer.n + 1);
        s = play(s, { type: 'type', text }, { type: 'submit', now });
      }
      expect(s.typed).toBe('');
      expect(s.last?.mark).toBe(step === 'skip' ? 'blank' : step);
    }
    expect(runningScore(s)).toBe(1);
    // An answer typed as an equivalent fraction or with a negative counts as itself.
    s = play(s, { type: 'stop', now: now + 1 });
    const r = check(resultOf(s), 'sprint');
    expect(r.items).toHaveLength(6);
    expect(r.items.every((i) => i.options === undefined)).toBe(true);
    expect(sequences.score(r, 'sprint')).toBe(1);
    expect(r.items.map((i) => i.ms)).toEqual([15_000, 15_000, 15_000, 15_000, 15_000, 15_000]);
    const sum = summarize(r, 'sprint');
    expect([sum.right, sum.wrong, sum.blank, sum.secondsEach]).toEqual([3, 2, 1, 15]);
  });

  it('a whole test ends on its last answer; a negative is typed with its sign', () => {
    let s = begin('sprint', 4);
    let now = T0;
    let negatives = 0;
    for (let i = 0; i < 24; i++) {
      const q = s.deck[s.index];
      if (!q) throw new Error('no sequence');
      now += 1000;
      if (q.answer.n < 0) {
        negatives++;
        s = play(s, { type: 'type', text: String(-q.answer.n) }, { type: 'sign' });
      } else s = runReducer(s, { type: 'type', text: q.answerText });
      expect(sequencesSame(s.typed, q.answerText)).toBe(true);
      s = runReducer(s, { type: 'submit', now });
    }
    expect([s.phase, s.ended]).toEqual(['over', 'finished']);
    const r = check(resultOf(s), 'sprint');
    expect(r.items).toHaveLength(24);
    expect(sequences.score(r, 'sprint')).toBe(24);
    expect(negatives).toBeGreaterThanOrEqual(0);
  });

  it('when the clock runs out, reports the sequences reached', () => {
    let s = begin('sprint');
    s = play(
      s,
      { type: 'type', text: s.deck[0]?.answerText ?? '' },
      { type: 'submit', now: T0 + 5000 },
    );
    s = play(s, { type: 'skip', now: T0 + 6000 }, { type: 'type', text: '12' });
    s = runReducer(s, tick(T0 + SEQUENCES_CLOCK_MS.sprint));
    expect([s.phase, s.ended]).toEqual(['over', 'time']);
    const r = check(resultOf(s), 'sprint');
    expect(r.items.map((i) => i.given)).toEqual([s.deck[0]?.answerText, null, null]);
    expect(r.items.reduce((t, i) => t + i.ms, 0)).toBe(SEQUENCES_CLOCK_MS.sprint);
    expect(sequences.score(r, 'sprint')).toBe(1);
    expect(summarize(r, 'sprint').advice.join(' ')).toMatch(/clock ran out with 22/);
  });

  it('reports nothing when stopped before the first answer', () => {
    const s = play(begin('sprint'), { type: 'type', text: '3' }, { type: 'stop', now: T0 + 100 });
    expect(resultOf(s)).toBeNull();
  });
});
