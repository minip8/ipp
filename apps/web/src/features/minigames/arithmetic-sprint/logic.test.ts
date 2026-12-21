import { arithmeticSprint, arithmeticSprintMode, arithmeticSprintTotals } from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { ratEq } from '@/features/drill/logic';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  buildQuestions,
  currentQuestion,
  initRun,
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

const built = new Map<string, SprintQuestion[][]>();
function decks(mode: string): SprintQuestion[][] {
  let d = built.get(mode);
  if (!d) {
    d = Array.from({ length: SEEDS }, (_, seed) => buildQuestions(mode, seed));
    built.set(mode, d);
  }
  return d;
}

const note = (problems: string[], what: string) => {
  if (problems.length < 10) problems.push(what);
};

const play = (s: RunState, ...actions: RunAction[]) => actions.reduce(runReducer, s);
const tick = (now: number): RunAction => ({ type: 'tick', now });

function wrongTyped(q: SprintQuestion): string {
  const opt = q.options.find((_, i) => i !== q.correct);
  if (opt) return opt.typed;
  const a = q.drill.answer;
  const wrong = `${a.num + a.den}/${a.den}`;
  if (q.drill.form === 'fraction' || q.op === 'simplify') return wrong;
  if (q.drill.form === 'percent') return `${q.drill.answerText.replace('%', '')}1%`;
  return `${q.drill.answerText.replace(/%$/, '')}1`;
}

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
      const total = slots.reduce((a, b) => a + b, 0);
      for (const n of slots) expect(n / total).toBeGreaterThan(0.2);
    });
});

describe('the run', () => {
  for (const mode of MODES) {
    const m = arithmeticSprintMode(mode);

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
  }
});
