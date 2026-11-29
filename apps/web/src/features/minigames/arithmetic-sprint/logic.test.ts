import {
  ARITHMETIC_SPRINT_KINDS,
  arithmeticSprint,
  arithmeticSprintMode,
  arithmeticSprintTotals,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { ratEq } from '@/features/drill/logic';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  buildQuestions,
  currentQuestion,
  initRun,
  MAX_KIND_STREAK,
  markSprint,
  type RunAction,
  type RunState,
  resultOf,
  reviewOf,
  runReducer,
  runScore,
  type SprintOption,
  type SprintQuestion,
} from './logic';

const MODES = ['choice-80', 'choice-60', 'typed-50'] as const;
const SEEDS = 300;

/** Each mode's decks for seeds 0 to SEEDS − 1, built once for every test that reads them. */
const built = new Map<string, SprintQuestion[][]>();
function decks(mode: string): SprintQuestion[][] {
  let d = built.get(mode);
  if (!d) {
    d = Array.from({ length: SEEDS }, (_, seed) => buildQuestions(mode, seed));
    built.set(mode, d);
  }
  return d;
}

/** A problem found in a loop, kept to the first ten so a failure stays readable. */
const note = (problems: string[], what: string) => {
  if (problems.length < 10) problems.push(what);
};

const play = (s: RunState, ...actions: RunAction[]) => actions.reduce(runReducer, s);
const tick = (now: number): RunAction => ({ type: 'tick', now });

/** A wrong answer to type: the right one plus one, in a form the question accepts. */
function wrongTyped(q: SprintQuestion): string {
  const opt = q.options.find((_, i) => i !== q.correct);
  if (opt) return opt.typed;
  const a = q.drill.answer;
  const wrong = `${a.num + a.den}/${a.den}`;
  if (q.drill.form === 'fraction' || q.op === 'simplify') return wrong;
  if (q.drill.form === 'percent') return `${q.drill.answerText.replace('%', '')}1%`;
  return `${q.drill.answerText.replace(/%$/, '')}1`;
}

/**
 * A whole run: each question answered by `plan(q, i)` ('right', 'wrong' or 'skip') `stepMs`
 * after it was shown, until the plan says 'stop', the run ends, or the clock runs out.
 */
function runThrough(
  mode: string,
  seed: number,
  plan: (q: SprintQuestion, i: number) => 'right' | 'wrong' | 'skip' | 'stop',
  stepMs = 2000,
) {
  let now = 500;
  let s = initRun(mode, seed, now);
  now += COUNTDOWN_MS;
  s = runReducer(s, tick(now));
  const shown: number[] = [];
  for (let i = 0; s.phase === 'running' && i < 200; i++) {
    const q = currentQuestion(s);
    if (!q) throw new Error('no question while running');
    now += stepMs;
    s = runReducer(s, tick(now));
    if (s.phase !== 'running') break;
    const what = plan(q, i);
    if (what === 'stop') s = runReducer(s, { type: 'stop', now });
    else if (what === 'skip') s = runReducer(s, { type: 'skip', now });
    else if (s.typed) {
      s = play(s, { type: 'edit', text: what === 'right' ? q.drill.answerText : wrongTyped(q) });
      s = runReducer(s, { type: 'submit', now });
    } else {
      const option = what === 'right' ? q.correct : (q.correct + 1) % 4;
      s = runReducer(s, { type: 'choose', option, now });
    }
    shown.push(runScore(s));
  }
  return { s, now, shown };
}

/** The result passes the contract, and its score is what the screen showed last. */
function accepted(s: RunState, mode: string, elapsedMs: number) {
  const result = resultOf(s);
  expect(result).not.toBeNull();
  if (!result) throw new Error('unreachable');
  const parsed = arithmeticSprint.result.safeParse(result);
  expect(parsed.success, JSON.stringify(parsed.error?.issues)).toBe(true);
  expect(arithmeticSprint.check?.(result, mode, elapsedMs)).toEqual([]);
  expect(arithmeticSprint.score(result, mode)).toBe(runScore(s));
  return result;
}

describe('questions', () => {
  it('are the same for a seed on every call, and differ between seeds', () => {
    for (const mode of MODES) {
      const a = buildQuestions(mode, 42);
      expect(a).toHaveLength(arithmeticSprintMode(mode).questions);
      expect(buildQuestions(mode, 42)).toEqual(a);
      expect(buildQuestions(mode, 43).map((q) => q.drill.text)).not.toEqual(
        a.map((q) => q.drill.text),
      );
    }
  });

  it('mix every kind, at both levels, with no long runs of one kind', () => {
    const counts = new Map<string, number>();
    const problems: string[] = [];
    let hard = 0;
    let total = 0;
    for (const qs of decks('choice-80').slice(0, 100)) {
      for (const [i, q] of qs.entries()) {
        counts.set(q.kind, (counts.get(q.kind) ?? 0) + 1);
        if (q.hard) hard++;
        total++;
        if (i >= MAX_KIND_STREAK) {
          const run = qs.slice(i - MAX_KIND_STREAK, i + 1);
          if (run.every((r) => r.kind === q.kind)) note(problems, `run of ${q.kind} at ${i}`);
        }
        if (q.drill.tolerance !== null || q.drill.text === '') note(problems, q.drill.text);
      }
    }
    expect(problems).toEqual([]);
    for (const k of ARITHMETIC_SPRINT_KINDS) expect(counts.get(k) ?? 0).toBeGreaterThan(total / 12);
    // About one in eight is a missing operand.
    expect((counts.get('missing') ?? 0) / total).toBeGreaterThan(0.09);
    expect((counts.get('missing') ?? 0) / total).toBeLessThan(0.16);
    expect(hard / total).toBeGreaterThan(0.18);
    expect(hard / total).toBeLessThan(0.32);
  });

  it('missing operands and simplifications are exact, positive and read as their answer', () => {
    const problems: string[] = [];
    const shape = /^(\? [×÷+−] [\d,.]+|[\d,.]+ [×÷+−] \?) = [\d,.]+$/;
    const n = (t = '') => Number(t.replace(/,/g, ''));
    let missing = 0;
    let simplify = 0;
    for (const qs of decks('typed-50'))
      for (const q of qs) {
        if (q.op.startsWith('missing-')) {
          missing++;
          if (!shape.test(q.drill.text) || q.drill.answer.num <= 0n) note(problems, q.drill.text);
          // The gap filled with the answer is a true statement.
          const [lhs = '', rhs = ''] = q.drill.text.replace('?', q.drill.answerText).split(' = ');
          const [a, op, b] = lhs.split(' ');
          const value = { '×': n(a) * n(b), '÷': n(a) / n(b), '+': n(a) + n(b), '−': n(a) - n(b) }[
            op as '×'
          ];
          if (!(Math.abs(value - n(rhs)) < 1e-6))
            note(problems, `${q.drill.text} ≠ ${q.drill.answerText}`);
        }
        if (q.op === 'simplify') {
          simplify++;
          if (markSprint(q, q.drill.text).outcome !== 'invalid')
            note(problems, `${q.drill.text} taken as itself`);
          if (markSprint(q, q.drill.answerText).outcome !== 'right') note(problems, q.drill.text);
        }
      }
    expect(problems).toEqual([]);
    expect(missing).toBeGreaterThan(SEEDS * 3);
    expect(simplify).toBeGreaterThan(SEEDS);
  });

  for (const mode of ['choice-80', 'choice-60'] as const)
    it(`${mode}: four options, distinct in value, exactly one marked right, over ${SEEDS} seeds`, () => {
      const problems: string[] = [];
      const slots = [0, 0, 0, 0];
      for (const qs of decks(mode))
        for (const q of qs) {
          const bad = (why: string) => note(problems, `${q.drill.text}: ${why}`);
          const opts = q.options;
          if (opts.length !== 4) {
            bad(`${opts.length} options`);
            continue;
          }
          for (let i = 0; i < 4; i++)
            for (let j = i + 1; j < 4; j++)
              if (ratEq((opts[i] as SprintOption).value, (opts[j] as SprintOption).value))
                bad('two options of one value');
          if (new Set(opts.map((o) => o.label)).size !== 4) bad('two options with one label');
          let rights = 0;
          for (const [i, o] of opts.entries()) {
            const outcome = markSprint(q, o.typed).outcome;
            if (outcome === 'right') rights++;
            else if (outcome !== 'wrong') bad(`option ${o.typed} is ${outcome}`);
            if (outcome === 'right' && i !== q.correct) bad(`option ${o.typed} also right`);
            // Wrong options are the answer's own kind: fractions among fractions.
            if (q.show === 'fraction') {
              if ((o.value.den === 1n) !== (q.drill.answer.den === 1n))
                bad(`${o.label} out of form`);
            } else if (o.label.includes('/')) bad(`${o.label} is a fraction`);
            if (q.show === 'percent' && !o.label.endsWith('%')) bad(`${o.label} has no %`);
          }
          if (rights !== 1) bad(`${rights} right options`);
          const right = opts[q.correct];
          if (!right || !ratEq(right.value, q.drill.answer) || q.answerLabel !== right.label)
            bad('the marked option is not the answer');
          slots[q.correct] = (slots[q.correct] ?? 0) + 1;
        }
      expect(problems).toEqual([]);
      // The right option is anywhere.
      const total = slots.reduce((a, b) => a + b, 0);
      for (const n of slots) expect(n / total).toBeGreaterThan(0.2);
    });

  it(`typed: every question is answered by typing its answerText, over ${SEEDS} seeds`, () => {
    const problems: string[] = [];
    for (const qs of decks('typed-50'))
      for (const q of qs) {
        if (q.options.length !== 0) note(problems, `${q.drill.text}: has options`);
        if (markSprint(q, q.drill.answerText).outcome !== 'right')
          note(problems, `${q.drill.text}: ${q.drill.answerText} not right`);
        if (markSprint(q, wrongTyped(q)).outcome !== 'wrong')
          note(problems, `${q.drill.text}: ${wrongTyped(q)} not wrong`);
        if (q.answerLabel.length > 20) note(problems, `${q.drill.text}: long label`);
      }
    expect(problems).toEqual([]);
  });
});

describe('the run', () => {
  it('counts down, starts the clock at the end of the countdown, and holds still between seconds', () => {
    let s = initRun('choice-80', 7, 1000);
    expect([s.phase, s.frame]).toEqual(['countdown', 3]);
    expect(runReducer(s, tick(1100))).toBe(s);
    s = runReducer(s, tick(2100));
    expect(s.frame).toBe(2);
    // Answers during the countdown are ignored.
    expect(runReducer(s, { type: 'choose', option: 0, now: 2200 }).answers).toEqual([]);
    s = runReducer(s, tick(1000 + COUNTDOWN_MS + 70));
    expect([s.phase, s.startedAt, s.seconds]).toEqual(['running', 1000 + COUNTDOWN_MS, 480]);
    expect(runReducer(s, tick(1000 + COUNTDOWN_MS + 500))).toBe(s);
    s = runReducer(s, tick(1000 + COUNTDOWN_MS + 1001));
    expect(s.seconds).toBe(479);
  });

  for (const mode of MODES) {
    const m = arithmeticSprintMode(mode);

    it(`${mode}: all right ends on the last question with a full score`, () => {
      const { s, now } = runThrough(mode, 11, () => 'right');
      expect([s.phase, s.endedBy, s.answers.length]).toEqual(['over', 'done', m.questions]);
      const result = accepted(s, mode, now - 500);
      expect(arithmeticSprint.score(result, mode)).toBe(m.questions);
      expect(result.missed).toEqual([]);
      expect(result.playedMs).toBe(m.questions * 2000);
    });

    it(`${mode}: a mixed run scores right minus wrong and lists what was missed`, () => {
      const plan = (_: SprintQuestion, i: number) =>
        i % 5 === 1 ? 'wrong' : i % 7 === 3 ? 'skip' : 'right';
      const { s, now, shown } = runThrough(mode, 12, plan);
      const result = accepted(s, mode, now - 500);
      const t = arithmeticSprintTotals(result);
      const wrong = Array.from({ length: m.questions }, (_, i) => plan(s.questions[0] as never, i));
      expect(t.wrong).toBe(wrong.filter((w) => w === 'wrong').length);
      expect(t.skipped).toBe(wrong.filter((w) => w === 'skip').length);
      expect(arithmeticSprint.score(result, mode)).toBe(t.right - t.wrong);
      expect(shown.at(-1)).toBe(t.right - t.wrong);
      expect(result.missed).toHaveLength(t.wrong + t.skipped);
      const first = result.missed[0];
      const q1 = s.questions[1];
      expect(first?.given).not.toBeNull();
      expect(first?.answer).toBe(q1?.answerLabel);
      expect(result.missed.find((x) => x.given === null)).toBeDefined();
      const review = reviewOf(result, mode);
      expect([review.right, review.wrong, review.skipped]).toEqual([t.right, t.wrong, t.skipped]);
      expect(review.advice.join(' ')).toMatch(/skip it: a skip costs nothing/);
    });

    it(`${mode}: the clock runs out part-way`, () => {
      // Ten seconds a question cannot finish.
      const { s, now } = runThrough(mode, 13, (_, i) => (i % 3 ? 'right' : 'wrong'), 10_000);
      expect([s.phase, s.endedBy, s.playedMs]).toEqual(['over', 'time', m.clockMs]);
      expect(s.answers.length).toBe(Math.floor(m.clockMs / 10_000) - (m.clockMs % 10_000 ? 0 : 1));
      const result = accepted(s, mode, now - 500);
      const review = reviewOf(result, mode);
      expect(review.advice.join(' ')).toMatch(/The clock ran out with \d+ of/);
      expect(review.paceSec).toBeCloseTo(m.clockMs / 1000 / review.reached);
    });

    it(`${mode}: stopped part-way, and stopped before anything`, () => {
      const { s, now } = runThrough(mode, 14, (_, i) => (i === 6 ? 'stop' : 'right'), 1500);
      expect([s.endedBy, s.answers.length, s.playedMs]).toEqual(['stop', 6, 7 * 1500]);
      accepted(s, mode, now - 500);

      const early = runReducer(initRun(mode, 14, 0), { type: 'stop', now: 100 });
      expect([early.phase, resultOf(early)]).toEqual(['over', null]);
      expect(runReducer(early, tick(999_999))).toBe(early);
    });
  }

  it('typed: an answer that is not a number is refused and kept, a skip passes', () => {
    let s = runReducer(initRun('typed-50', 3, 0), tick(COUNTDOWN_MS));
    const q = currentQuestion(s) as SprintQuestion;
    expect(runReducer(s, { type: 'submit', now: COUNTDOWN_MS + 10 })).toBe(s);
    s = play(s, { type: 'edit', text: 'abc' }, { type: 'submit', now: COUNTDOWN_MS + 10 });
    expect([s.draft, s.invalid?.note, s.answers.length]).toEqual(['abc', 'Not a number', 0]);
    s = runReducer(s, { type: 'submit', now: COUNTDOWN_MS + 20 });
    expect(s.invalid?.count).toBe(2);
    s = runReducer(s, { type: 'edit', text: '1'.repeat(40) });
    expect(s.draft).toHaveLength(20);
    s = runReducer(s, { type: 'skip', now: COUNTDOWN_MS + 900 });
    expect(s.answers).toEqual([{ index: 0, outcome: 'skipped', given: null, ms: 900 }]);
    expect(s.draft).toBe('');
    expect(currentQuestion(s)?.index).toBe(1);
    expect(q.index).toBe(0);
    // Choosing an option means nothing in the typed mode.
    expect(runReducer(s, { type: 'choose', option: 0, now: COUNTDOWN_MS + 950 })).toBe(s);
  });

  it('an answer sent after the deadline is not counted', () => {
    let s = runReducer(initRun('choice-60', 3, 0), tick(COUNTDOWN_MS));
    const q = currentQuestion(s) as SprintQuestion;
    s = runReducer(s, { type: 'choose', option: q.correct, now: COUNTDOWN_MS + 360_000 });
    expect([s.endedBy, s.answers.length, resultOf(s)]).toEqual(['time', 0, null]);
  });
});

describe('the review', () => {
  it('compares the score with the test, and advises by how the run went', () => {
    const { s } = runThrough('choice-80', 20, () => 'right');
    const clean = reviewOf(resultOf(s) as never, 'choice-80');
    expect(clean.standing).toBe(
      '80 of 80: candidates commonly report needing the mid-50s or better on tests of this kind.',
    );
    expect(clean.advice).toEqual([
      'Every question reached with few mistakes. Try the typed mode, where there are no options to check against.',
    ]);
    const skippy = runThrough('choice-60', 20, (_, i) => (i % 2 ? 'skip' : 'right')).s;
    const r = reviewOf(resultOf(skippy) as never, 'choice-60');
    expect(r.standing).toMatch(/^30 of 60\. /);
    expect(r.advice.join(' ')).toMatch(/You skipped 30 of 60/);
    expect(r.paceSec).toBeCloseTo(2);
    expect(r.targetSec).toBe(6);
  });
});
