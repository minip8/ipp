import {
  DRILL_CATEGORIES,
  DRILL_LEVELS,
  type DrillCategory,
  type DrillConfig,
  type DrillLevel,
  parseNumeric,
  RecordDrillRunRequest,
} from '@ipp/contracts';
import { describe, expect, it, vi } from 'vitest';

import {
  add,
  COUNTDOWN_MS,
  currentQuestion,
  DrillDeck,
  type DrillQuestion,
  dec,
  decimalPlaces,
  decimalText,
  div,
  ESTIMATE_TOLERANCE,
  initRun,
  markAnswer,
  mul,
  NOT_A_NUMBER,
  type Rational,
  type RunState,
  rat,
  ratEq,
  recordRequest,
  remainingMs,
  roundSig,
  runReducer,
  sub,
  toNumber,
  worthRecording,
} from './logic';

vi.setConfig({ testTimeout: 30_000 });

const SEEDS = Array.from({ length: 50 }, (_, i) => (i * 2_654_435_761 + 17) >>> 0);
const PER_DECK = 40;

function questions(category: DrillCategory, level: DrillLevel): DrillQuestion[] {
  const out: DrillQuestion[] = [];
  for (const seed of SEEDS) {
    const deck = new DrillDeck(seed, level, [category]);
    for (let i = 0; i < PER_DECK; i++) out.push(deck.at(i));
  }
  return out;
}
const ALL: Record<string, DrillQuestion[]> = {};
for (const c of DRILL_CATEGORIES) for (const l of DRILL_LEVELS) ALL[`${c}/${l}`] = questions(c, l);
const each = (fn: (q: DrillQuestion, c: DrillCategory, l: DrillLevel) => void) => {
  for (const c of DRILL_CATEGORIES)
    for (const l of DRILL_LEVELS) for (const q of ALL[`${c}/${l}`] ?? []) fn(q, c, l);
};

function readDisplayed(text: string): Rational {
  const v = parseNumeric(text.replace(/−/g, '-'));
  if (!v) throw new Error(`cannot read "${text}"`);
  return rat(v.num, v.den);
}

function evaluate(q: DrillQuestion): Rational {
  const t = q.text;
  let m = /^(.+)% of (.+)$/.exec(t);
  if (m) return div(mul(readDisplayed(m[1] ?? ''), readDisplayed(m[2] ?? '')), rat(100));
  m = /^(.+)% (rise|fall) → (.+)$/.exec(t);
  if (m) {
    const p = div(readDisplayed(m[1] ?? ''), rat(100));
    const factor = m[2] === 'rise' ? add(rat(1), p) : sub(rat(1), p);
    return div(readDisplayed(m[3] ?? ''), factor);
  }
  m = /^(.+) → (.+)$/.exec(t);
  if (m) {
    const a = readDisplayed(m[1] ?? '');
    const b = readDisplayed(m[2] ?? '');
    const change = mul(div(sub(b, a), a), rat(100));
    return q.kind === 'pct-fall' ? sub(rat(0), change) : change;
  }
  m = /^(\S+) ([+−×÷]) (\S+)$/.exec(t);
  if (m) {
    const a = readDisplayed(m[1] ?? '');
    const b = readDisplayed(m[3] ?? '');
    return { '+': add, '−': sub, '×': mul, '÷': div }[m[2] as '+' | '−' | '×' | '÷'](a, b);
  }
  return readDisplayed(t);
}

describe('exact rationals', () => {
  it('reduce, add and divide exactly', () => {
    expect(rat(6, 8)).toEqual({ num: 3n, den: 4n });
    expect(rat(3, -6)).toEqual({ num: -1n, den: 2n });
    expect(add(rat(1, 3), rat(1, 6))).toEqual(rat(1, 2));
    expect(div(dec(864, 2), dec(24, 2))).toEqual(rat(36));
    expect(() => rat(1, 0)).toThrow();
  });
});

describe(`generated questions (${SEEDS.length} seeds × ${PER_DECK} per category and level)`, () => {
  it('each answer is exact, and its canonical form is accepted', () => {
    each((q) => {
      expect(markAnswer(q, q.answerText), `${q.text} = ${q.answerText}`).toEqual({
        outcome: 'right',
      });
      if (q.tolerance !== null) return;
      const v = parseNumeric(q.form === 'percent' ? q.answerText.replace(/%$/, '') : q.answerText);
      expect(v && ratEq(rat(v.num, v.den), q.answer), q.text).toBe(true);
      if (q.category !== 'fractions') expect(decimalPlaces(q.answer), q.text).not.toBeNull();
    });
  });

  it('the arithmetic shown really equals the answer (recomputed from the text)', () => {
    each((q) => {
      expect(ratEq(evaluate(q), q.answer), `${q.text} ≠ ${q.answerText}`).toBe(true);
    });
  });

  it('no question is degenerate', () => {
    each((q) => {
      for (const o of q.operands) expect(o.num, q.text).not.toBe(0n);
      const [a, b] = q.operands as [Rational, Rational];
      switch (q.kind) {
        case 'add':
        case 'sub':
        case 'frac-add':
        case 'frac-sub':
        case 'frac-div':
          expect(ratEq(a, b), q.text).toBe(false);
          break;
        case 'mul':
        case 'frac-mul':
        case 'est-mul':
          expect(ratEq(a, rat(1)) || ratEq(b, rat(1)), q.text).toBe(false);
          break;
        case 'div':
        case 'est-div':
          expect(ratEq(b, rat(1)), q.text).toBe(false);
          expect(ratEq(q.answer, rat(1)), q.text).toBe(false);
          break;
        case 'pct-of':
          expect(toNumber(a), q.text).toBeLessThan(100);
          break;
        case 'pct-rise':
        case 'pct-fall':
          expect(ratEq(a, b), q.text).toBe(false);
          break;
      }
      if (q.kind === 'frac-add' || q.kind === 'frac-sub') expect(q.answer.den).toBeGreaterThan(1n);
      if (q.kind === 'frac-sub' || q.kind === 'sub') {
        if (q.category === 'fractions') expect(toNumber(q.answer)).toBeGreaterThan(0);
        expect(q.answer.num).not.toBe(0n);
      }
    });
  });
});

describe('a run’s sequence', () => {
  const key = (q: DrillQuestion) => `${q.category}|${q.text}|${q.answerText}`;

  it('is the same for the same seed and setup, and differs for another seed', () => {
    for (const seed of SEEDS.slice(0, 20)) {
      const a = new DrillDeck(seed, 'standard', DRILL_CATEGORIES);
      const b = new DrillDeck(seed, 'standard', [...DRILL_CATEGORIES].reverse());
      const c = new DrillDeck(seed + 1, 'standard', DRILL_CATEGORIES);
      const xs = Array.from({ length: 60 }, (_, i) => key(a.at(i)));
      expect(key(b.at(59))).toBe(xs[59]);
      expect(Array.from({ length: 60 }, (_, i) => key(b.at(i)))).toEqual(xs);
      expect(key(a.at(3))).toBe(xs[3]);
      expect(Array.from({ length: 60 }, (_, i) => key(c.at(i)))).not.toEqual(xs);
    }
  });
});

function find(category: DrillCategory, level: DrillLevel, ok: (q: DrillQuestion) => boolean) {
  const q = (ALL[`${category}/${level}`] ?? []).find(ok);
  if (!q) throw new Error(`no ${category} question matches`);
  return q;
}

describe('marking', () => {
  it('right, wrong, empty and not a number', () => {
    const q = find('multiply', 'standard', (x) => x.answer.den === 1n && x.answer.num > 100n);
    expect(markAnswer(q, q.answerText)).toEqual({ outcome: 'right' });
    expect(markAnswer(q, `  ${q.answerText} `)).toEqual({ outcome: 'right' });
    expect(markAnswer(q, String(q.answer.num + 1n))).toEqual({ outcome: 'wrong' });
    expect(markAnswer(q, '')).toEqual({ outcome: 'empty' });
    expect(markAnswer(q, '   ')).toEqual({ outcome: 'empty' });
    for (const t of ['abc', '12a', '1/0', '--3', '3..2', '1 2'])
      expect(markAnswer(q, t)).toEqual({ outcome: 'invalid', note: NOT_A_NUMBER });
    const big = find('multiply', 'hard', (x) => x.answer.num >= 1000n && x.answer.den === 1n);
    expect(markAnswer(big, big.answer.num.toLocaleString('en-US'))).toEqual({ outcome: 'right' });
    expect(markAnswer(big, `${big.answer.num}.0`)).toEqual({ outcome: 'right' });
  });

  it('an exact decimal answer must be exact, not within half a percent', () => {
    const q = find('multiply', 'hard', (x) => x.answer.den > 1n && toNumber(x.answer) > 10);
    const off = decimalText(add(q.answer, rat(1, 100)));
    expect(markAnswer(q, off)).toEqual({ outcome: 'wrong' });
  });

  it('a fraction answer in any exact form', () => {
    const q = find(
      'fractions',
      'standard',
      (x) => x.kind === 'frac-mul' && decimalPlaces(x.answer) !== null && x.answer.den > 1n,
    );
    const { num, den } = q.answer;
    expect(markAnswer(q, `${num}/${den}`)).toEqual({ outcome: 'right' });
    expect(markAnswer(q, `${num * 2n}/${den * 2n}`)).toEqual({ outcome: 'right' });
    expect(markAnswer(q, decimalText(q.answer))).toEqual({ outcome: 'right' });
    expect(markAnswer(q, `${num} / ${den}`)).toEqual({ outcome: 'right' });
    expect(markAnswer(q, `${num + 1n}/${den}`)).toEqual({ outcome: 'wrong' });
    const third = find(
      'fractions',
      'standard',
      (x) => x.form === 'any' && decimalPlaces(x.answer) === null,
    );
    expect(markAnswer(third, fractionLike(third))).toEqual({ outcome: 'right' });
    expect(markAnswer(third, toNumber(third.answer).toFixed(3))).toEqual({ outcome: 'wrong' });
  });

  it('an estimate within its tolerance is right, outside it wrong', () => {
    for (const level of DRILL_LEVELS) {
      const tol = ESTIMATE_TOLERANCE[level];
      for (const q of (ALL[`estimation/${level}`] ?? []).slice(0, 200)) {
        const x = toNumber(q.answer);
        expect(markAnswer(q, (x * (1 + tol * 0.9)).toFixed(4))).toEqual({ outcome: 'right' });
        expect(markAnswer(q, (x * (1 - tol * 0.9)).toFixed(4))).toEqual({ outcome: 'right' });
        expect(markAnswer(q, (x * (1 + tol * 1.1)).toFixed(4))).toEqual({ outcome: 'wrong' });
        expect(markAnswer(q, (x * (1 - tol * 1.1)).toFixed(4))).toEqual({ outcome: 'wrong' });
      }
    }
  });
});

function fractionLike(q: DrillQuestion) {
  return `${q.answer.num}/${q.answer.den}`;
}

const CONFIG: DrillConfig = {
  durationSec: 60,
  level: 'standard',
  categories: [...DRILL_CATEGORIES],
};

function started(seed = 5, t0 = 1000): RunState {
  const s = initRun(new DrillDeck(seed, CONFIG.level, CONFIG.categories), 60, t0);
  return runReducer(s, { type: 'tick', now: t0 + COUNTDOWN_MS });
}
const type = (s: RunState, text: string) => runReducer(s, { type: 'edit', text });
const enter = (s: RunState, now: number) => runReducer(s, { type: 'submit', now });
const wrongFor = (q: DrillQuestion) =>
  q.tolerance !== null
    ? decimalText(roundSig(mul(q.answer, rat(2)), 3))
    : decimalPlaces(q.answer) === null
      ? `${q.answer.num + 1n}/${q.answer.den}`
      : `${decimalText(add(q.answer, rat(1)))}${q.form === 'percent' ? '%' : ''}`;

describe('the run', () => {
  it('ends when the clock runs out; an answer sent after it is not counted', () => {
    let s = started(5, 0);
    s = enter(type(s, currentQuestion(s).answerText), 10_000);
    expect(s.answers).toHaveLength(1);
    s = type(s, currentQuestion(s).answerText);
    s = enter(s, 63_000);
    expect(s.phase).toBe('over');
    expect(s.endedBy).toBe('time');
    expect(s.elapsedMs).toBe(60_000);
    expect(s.answers).toHaveLength(1);
    expect(runReducer(s, { type: 'skip', now: 64_000 })).toBe(s);
  });

  it('a late tick (a background tab) ends the run at its length, not later', () => {
    let s = started(5, 0);
    s = runReducer(s, { type: 'tick', now: 3000 + 10 * 60_000 });
    expect(s.phase).toBe('over');
    expect(s.elapsedMs).toBe(60_000);
    expect(remainingMs(s)).toBe(0);
  });
});

function play(outcomes: ('right' | 'wrong' | 'skipped')[], msEach = 2000) {
  let s = started(11, 0);
  let t = 3000;
  for (const o of outcomes) {
    t += msEach;
    const q = currentQuestion(s);
    if (o === 'skipped') s = runReducer(s, { type: 'skip', now: t });
    else s = enter(type(s, o === 'right' ? q.answerText : wrongFor(q)), t);
  }
  return s;
}

describe('results', () => {
  it('build a request the contract accepts', () => {
    const s = play(['right', 'wrong', 'skipped', 'right', 'right']);
    const body = recordRequest(CONFIG, s.answers, 12_345.4);
    expect(RecordDrillRunRequest.safeParse(body).success).toBe(true);
    expect(body.elapsedMs).toBe(12_345);
    expect(body.config).toEqual(CONFIG);
    const totals = body.byCategory.reduce(
      (t, c) => ({
        correct: t.correct + c.correct,
        wrong: t.wrong + c.wrong,
        skipped: t.skipped + c.skipped,
      }),
      { correct: 0, wrong: 0, skipped: 0 },
    );
    expect(totals).toEqual({ correct: 3, wrong: 1, skipped: 1 });
    expect(Object.keys(body.byCategory[0] ?? {}).sort()).toEqual([
      'category',
      'correct',
      'skipped',
      'wrong',
    ]);
    expect(worthRecording(s.answers)).toBe(true);
  });
});
