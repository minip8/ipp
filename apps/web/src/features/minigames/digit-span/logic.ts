/**
 * Digit span, in the browser: the sequences (from the run's seed), the run as a pure reducer
 * driven by the clock and the keys, and what the review shows. The rules of the staircase and
 * the marking are the contract's (`digitSpanNextLength`, `digitSpanExpected`), so what this
 * plays is what the API accepts.
 */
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

/** Each digit is on screen for this long … */
export const SHOW_MS = 700;
/** … then the screen is blank for this long, so a repeat reads as two digits. */
export const GAP_MS = 300;
export const STEP_MS = SHOW_MS + GAP_MS;
/** How long the mark of a sequence stays before the next one starts. */
export const FEEDBACK_MS = 1400;
/** A little room past the sequence's length: a slip is typed, seen and deleted, not blocked. */
export const TYPED_MAX = DIGIT_SPAN_MAX + 4;

/**
 * The `index`-th sequence of a run, `length` digits long. No digit follows itself, so each one
 * is a change on the screen. A function of the seed and the index alone: the reducer stays pure.
 */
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
  /** When the phase began (`performance.now()`). */
  phaseAt: number;
  /**
   * What the clock shows within the phase: the countdown's digit, or the position in the
   * sequence being shown (`-1` in the gap between two digits). A tick that changes neither
   * this nor the phase returns the same state.
   */
  frame: number;
  /** The sequence being shown or recalled (the last one, once the run is over). */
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

/** The digit on screen while a sequence is shown, or null in a gap. */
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
      // Nothing typed is not an answer: Enter on an empty field does nothing.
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

/** What the run reports: null when it was stopped before a sequence was answered. */
export const resultOf = (s: RunState): DigitSpanResult | null =>
  s.trials.length > 0 ? { trials: s.trials } : null;

export const lastTrial = (s: RunState) => s.trials.at(-1) ?? null;

/** What to type the digits back as, in the words of the screen. */
export const RECALL_PROMPT: Record<string, string> = {
  forward: 'Type them in the order shown',
  reverse: 'Type them in reverse order',
  sorted: 'Type them from lowest to highest',
};

export interface TrialReview extends DigitSpanTrial {
  expected: string;
  correct: boolean;
}

export interface SpanSummary {
  span: number;
  trials: TrialReview[];
  recalled: number;
  /** The length the run ended on without recalling it, when it did. */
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

/** Where an answer first departs from what was expected (the review underlines from there). */
export function firstDifference(expected: string, typed: string): number {
  let i = 0;
  while (i < expected.length && i < typed.length && expected[i] === typed[i]) i++;
  return i;
}
