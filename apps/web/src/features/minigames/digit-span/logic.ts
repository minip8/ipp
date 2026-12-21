import {
  DIGIT_SPAN_MAX,
  type DigitSpanResult,
  type DigitSpanTrial,
  digitSpanCorrect,
  digitSpanExpected,
  digitSpanNextLength,
  digitSpanOf,
} from '@ipp/contracts';
import { COUNTDOWN_MS, countdownDigit } from '../shell/logic';
import { Rng } from '../shell/rng';

const SHOW_MS = 700;
const GAP_MS = 300;
export const STEP_MS = SHOW_MS + GAP_MS;
export const FEEDBACK_MS = 1400;
const TYPED_MAX = DIGIT_SPAN_MAX + 4;

export function sequenceAt(seed: number, index: number, length: number): string {
  const rng = new Rng((seed ^ Math.imul(index + 1, 0x9e3779b1)) >>> 0);
  let out = '';
  while (out.length < length) {
    const d = String(rng.int(0, 9));
    if (d !== out.at(-1)) out += d;
  }
  return out;
}

export type Phase = 'countdown' | 'showing' | 'recall' | 'feedback' | 'over';

export interface RunState {
  mode: string;
  seed: number;
  phase: Phase;
  phaseAt: number;
  frame: number;
  shown: string;
  typed: string;
  trials: DigitSpanTrial[];
}

export type RunAction =
  | { type: 'tick'; now: number }
  | { type: 'digit'; digit: string }
  | { type: 'backspace' }
  | { type: 'submit'; now: number }
  | { type: 'stop' };

export const initRun = (mode: string, seed: number, now: number): RunState => ({
  mode,
  seed,
  phase: 'countdown',
  phaseAt: now,
  frame: 3,
  shown: '',
  typed: '',
  trials: [],
});

export const visibleDigit = (s: RunState): string | null =>
  s.phase === 'showing' && s.frame >= 0 ? (s.shown[s.frame] ?? null) : null;

function show(s: RunState, length: number, now: number): RunState {
  return {
    ...s,
    phase: 'showing',
    phaseAt: now,
    frame: 0,
    shown: sequenceAt(s.seed, s.trials.length, length),
    typed: '',
  };
}

function tick(s: RunState, now: number): RunState {
  const t = now - s.phaseAt;
  if (s.phase === 'countdown') {
    const digit = countdownDigit(t);
    if (digit === null)
      return show(s, digitSpanNextLength([], s.mode) ?? 0, s.phaseAt + COUNTDOWN_MS);
    return digit === s.frame ? s : { ...s, frame: digit };
  }
  if (s.phase === 'showing') {
    if (t >= s.shown.length * STEP_MS) return { ...s, phase: 'recall', phaseAt: now, frame: 0 };
    const frame = t % STEP_MS < SHOW_MS ? Math.floor(t / STEP_MS) : -1;
    return frame === s.frame ? s : { ...s, frame };
  }
  if (s.phase === 'feedback' && t >= FEEDBACK_MS) {
    const next = digitSpanNextLength(s.trials, s.mode);
    return next === null ? { ...s, phase: 'over', phaseAt: now } : show(s, next, now);
  }
  return s;
}

export function runReducer(s: RunState, a: RunAction): RunState {
  if (s.phase === 'over') return s;
  switch (a.type) {
    case 'tick':
      return tick(s, a.now);
    case 'digit':
      if (s.phase !== 'recall' || !/^\d$/.test(a.digit) || s.typed.length >= TYPED_MAX) return s;
      return { ...s, typed: s.typed + a.digit };
    case 'backspace':
      return s.phase === 'recall' && s.typed ? { ...s, typed: s.typed.slice(0, -1) } : s;
    case 'submit':
      if (s.phase !== 'recall' || !s.typed) return s;
      return {
        ...s,
        phase: 'feedback',
        phaseAt: a.now,
        trials: [...s.trials, { shown: s.shown, typed: s.typed }],
      };
    case 'stop':
      return { ...s, phase: 'over' };
  }
}

export const resultOf = (s: RunState): DigitSpanResult | null =>
  s.trials.length > 0 ? { trials: s.trials } : null;

export const lastTrial = (s: RunState) => s.trials.at(-1) ?? null;

export const RECALL_PROMPT: Record<string, string> = {
  forward: 'Type them in the order shown',
  reverse: 'Type them in reverse order',
  sorted: 'Type them from lowest to highest',
};

interface TrialReview extends DigitSpanTrial {
  expected: string;
  correct: boolean;
}

interface SpanSummary {
  span: number;
  trials: TrialReview[];
  recalled: number;
  failedAt: number | null;
}

export function summarize(r: DigitSpanResult, mode: string): SpanSummary {
  const trials = r.trials.map((t) => ({
    ...t,
    expected: digitSpanExpected(t.shown, mode),
    correct: digitSpanCorrect(t, mode),
  }));
  const span = digitSpanOf(r, mode);
  const last = trials.at(-1);
  return {
    span,
    trials,
    recalled: trials.filter((t) => t.correct).length,
    failedAt: last && !last.correct ? last.shown.length : null,
  };
}

export function firstDifference(expected: string, typed: string): number {
  let i = 0;
  while (i < expected.length && i < typed.length && expected[i] === typed[i]) i++;
  return i;
}
