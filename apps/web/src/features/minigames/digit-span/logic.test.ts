import { DIGIT_SPAN_MAX, DIGIT_SPAN_START, digitSpan, digitSpanExpected } from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  FEEDBACK_MS,
  firstDifference,
  initRun,
  type RunAction,
  type RunState,
  resultOf,
  runReducer,
  SHOW_MS,
  STEP_MS,
  sequenceAt,
  summarize,
  TYPED_MAX,
  visibleDigit,
} from './logic';

const play = (s: RunState, ...actions: RunAction[]) => actions.reduce(runReducer, s);
const tick = (now: number): RunAction => ({ type: 'tick', now });
const type = (text: string): RunAction[] => [...text].map((digit) => ({ type: 'digit', digit }));

/** From a state that is showing a sequence at `now`, to recall. Returns the state and the time. */
function watch(s: RunState, now: number): [RunState, number] {
  const end = now + s.shown.length * STEP_MS;
  return [runReducer(s, tick(end)), end];
}

/** Start a run and answer each sequence with `answer(shown, index)` until it is over. */
function runThrough(mode: string, seed: number, answer: (shown: string, i: number) => string) {
  let now = 1000;
  let s = initRun(mode, seed, now);
  now += COUNTDOWN_MS;
  s = runReducer(s, tick(now));
  for (let i = 0; s.phase !== 'over' && i < 100; i++) {
    expect(s.phase).toBe('showing');
    [s, now] = watch(s, now);
    expect(s.phase).toBe('recall');
    s = play(s, ...type(answer(s.shown, i)), { type: 'submit', now });
    expect(s.phase).toBe('feedback');
    now += FEEDBACK_MS;
    s = runReducer(s, tick(now));
  }
  return s;
}

describe('sequences', () => {
  it('are a function of the seed and index, of the length asked, with no digit twice running', () => {
    for (let i = 0; i < 40; i++) {
      const length = DIGIT_SPAN_START + (i % 10);
      const seq = sequenceAt(77, i, length);
      expect(seq).toMatch(new RegExp(`^\\d{${length}}$`));
      expect(seq).not.toMatch(/(\d)\1/);
      expect(sequenceAt(77, i, length)).toBe(seq);
    }
    expect(sequenceAt(1, 0, 9)).not.toBe(sequenceAt(2, 0, 9));
    expect(sequenceAt(1, 0, 9)).not.toBe(sequenceAt(1, 1, 9));
  });
});

describe('the run', () => {
  it('counts down, then shows the first sequence a digit at a time with gaps', () => {
    let s = initRun('forward', 5, 0);
    expect([s.phase, s.frame]).toEqual(['countdown', 3]);
    s = runReducer(s, tick(1500));
    expect(s.frame).toBe(2);
    // A tick that changes nothing visible returns the same state.
    expect(runReducer(s, tick(1600))).toBe(s);
    s = runReducer(s, tick(COUNTDOWN_MS + 40));
    const seq = sequenceAt(5, 0, DIGIT_SPAN_START);
    expect([s.phase, s.shown, s.phaseAt]).toEqual(['showing', seq, COUNTDOWN_MS]);
    expect(visibleDigit(s)).toBe(seq[0]);
    s = runReducer(s, tick(COUNTDOWN_MS + SHOW_MS + 1));
    expect(visibleDigit(s)).toBeNull();
    s = runReducer(s, tick(COUNTDOWN_MS + STEP_MS + 1));
    expect(visibleDigit(s)).toBe(seq[1]);
    s = runReducer(s, tick(COUNTDOWN_MS + seq.length * STEP_MS));
    expect(s.phase).toBe('recall');
    expect(visibleDigit(s)).toBeNull();
  });

  it('takes digits only while recalling, and an empty answer is not sent', () => {
    let s = initRun('forward', 5, 0);
    expect(play(s, ...type('12'))).toBe(s);
    s = runReducer(s, tick(COUNTDOWN_MS));
    expect(play(s, ...type('12'), { type: 'submit', now: 1 })).toBe(s);
    [s] = watch(s, COUNTDOWN_MS);
    expect(runReducer(s, { type: 'submit', now: 9000 })).toBe(s);
    expect(runReducer(s, { type: 'backspace' })).toBe(s);
    s = play(s, ...type('12'), { type: 'digit', digit: 'x' }, { type: 'backspace' }, ...type('3'));
    expect(s.typed).toBe('13');
    s = play(s, ...type('9'.repeat(40)));
    expect(s.typed).toHaveLength(TYPED_MAX);
  });

  it('climbs while sequences are recalled and ends at the longest', () => {
    const s = runThrough('forward', 9, (shown) => shown);
    expect(s.phase).toBe('over');
    const result = resultOf(s);
    expect(result?.trials.map((t) => t.shown.length)).toEqual(
      Array.from({ length: DIGIT_SPAN_MAX - DIGIT_SPAN_START + 1 }, (_, i) => DIGIT_SPAN_START + i),
    );
    expect(result?.trials.map((t) => t.shown)).toEqual(
      result?.trials.map((t, i) => sequenceAt(9, i, t.shown.length)),
    );
    expect(digitSpan.result.safeParse(result).success).toBe(true);
    expect(digitSpan.check?.(result as never, 'forward', 0)).toEqual([]);
    expect(digitSpan.score(result as never, 'forward')).toBe(DIGIT_SPAN_MAX);
  });

  it('gives a second sequence at a missed length and ends on a second miss', () => {
    // Recalled up to 5; the first 6 is missed, the second recalled; both 7s missed.
    const misses = new Set([3, 5, 6]);
    for (const mode of ['forward', 'reverse', 'sorted']) {
      const s = runThrough(mode, 31, (shown, i) =>
        misses.has(i) ? '0' : digitSpanExpected(shown, mode),
      );
      const result = resultOf(s);
      expect(result?.trials.map((t) => t.shown.length)).toEqual([3, 4, 5, 6, 6, 7, 7]);
      expect(digitSpan.check?.(result as never, mode, 0)).toEqual([]);
      expect(digitSpan.score(result as never, mode)).toBe(6);
      const sum = summarize(result as never, mode);
      expect([sum.span, sum.recalled, sum.failedAt]).toEqual([6, 4, 7]);
      expect(sum.trials[3]).toMatchObject({ typed: '0', correct: false });
    }
  });

  it('reports nothing when stopped before an answer, and the trials so far after one', () => {
    let s = initRun('forward', 5, 0);
    s = runReducer(s, { type: 'stop' });
    expect([s.phase, resultOf(s)]).toEqual(['over', null]);
    expect(runReducer(s, tick(99_999))).toBe(s);

    let now = COUNTDOWN_MS;
    s = runReducer(initRun('forward', 5, 0), tick(now));
    [s, now] = watch(s, now);
    s = play(s, ...type(s.shown), { type: 'submit', now }, { type: 'stop' });
    const result = resultOf(s);
    expect(result?.trials).toHaveLength(1);
    expect(digitSpan.check?.(result as never, 'forward', 0)).toEqual([]);
  });
});

describe('the review', () => {
  it('finds where an answer goes wrong', () => {
    expect(firstDifference('12345', '12845')).toBe(2);
    expect(firstDifference('12345', '123')).toBe(3);
    expect(firstDifference('12345', '12345')).toBe(5);
    expect(firstDifference('12345', '')).toBe(0);
  });
});
