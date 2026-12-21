import { DIGIT_SPAN_MAX, DIGIT_SPAN_START, digitSpan } from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  FEEDBACK_MS,
  initRun,
  type RunAction,
  type RunState,
  resultOf,
  runReducer,
  STEP_MS,
  sequenceAt,
} from './logic';

const play = (s: RunState, ...actions: RunAction[]) => actions.reduce(runReducer, s);
const tick = (now: number): RunAction => ({ type: 'tick', now });
const type = (text: string): RunAction[] => [...text].map((digit) => ({ type: 'digit', digit }));

function watch(s: RunState, now: number): [RunState, number] {
  const end = now + s.shown.length * STEP_MS;
  return [runReducer(s, tick(end)), end];
}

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

describe('the run', () => {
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
});
