import { describe, expect, it } from 'vitest';
import {
  INTERVALS_QUESTIONS,
  type IntervalsEntry,
  type IntervalsKind,
  intervals,
  intervalsMixProblems,
  intervalsPoints,
  intervalsScore,
} from '../src';

const entry = (
  kind: IntervalsKind,
  truth: number,
  answer: IntervalsEntry['answer'],
  unit: IntervalsEntry['unit'] = 'number',
): IntervalsEntry => ({ kind, text: 'How many?', truth, unit, decimals: 0, answer });
const answered = (lo: number, hi: number) => ({ outcome: 'answered' as const, lo, hi });

/** A full mixed run's kinds: each four times or three, never three running. */
const MIXED: IntervalsKind[] = [
  'probability',
  'numeric',
  'dots',
  'expectation',
  'probability',
  'numeric',
  'dots',
  'expectation',
  'probability',
  'numeric',
  'dots',
  'expectation',
  'probability',
  'numeric',
  'dots',
];

const problems = (questions: IntervalsEntry[], mode = 'mixed') =>
  intervals.check?.({ questions }, mode, 0) ?? [];

describe('interval estimation', () => {
  it('scores an interval by its width as a share of the truth, at every boundary', () => {
    const T = 100;
    const at = (w: number) => intervalsPoints(T, T - (w * T) / 2, T + (w * T) / 2);
    expect(at(0)).toBe(10);
    expect(at(0.1)).toBe(10);
    expect(at(0.1001)).toBe(8);
    expect(at(0.25)).toBe(8);
    expect(at(0.2501)).toBe(6);
    expect(at(0.5)).toBe(6);
    expect(at(0.5001)).toBe(4);
    expect(at(1)).toBe(4);
    expect(at(1.0001)).toBe(2);
    expect(at(2)).toBe(2);
    expect(at(2.0001)).toBe(1);
    expect(intervalsPoints(100, 0, 1e9)).toBe(1);
    // The bounds themselves are inside.
    expect(intervalsPoints(100, 100, 105)).toBe(10);
    expect(intervalsPoints(100, 95, 100)).toBe(10);
    // A miss is 0 however tight.
    expect(intervalsPoints(100, 100.01, 101)).toBe(0);
    expect(intervalsPoints(100, 50, 99.99)).toBe(0);
    // Rounding does not push an exact tier boundary over it.
    expect(intervalsPoints(3, 2.85, 3.15)).toBe(10);
    expect(intervalsPoints(0.7, 0.665, 0.735)).toBe(10);
  });

  it('sums the points of the questions', () => {
    expect(
      intervalsScore({
        questions: [
          entry('numeric', 3901, answered(3500, 4500)), // 1000 / 3901 = 25.6% -> 6
          entry('dots', 120, answered(130, 150)), // miss
          entry('probability', 40, { outcome: 'skipped' }, 'percent'),
          entry('expectation', 7, { outcome: 'timeout' }),
          entry('numeric', 1000, answered(990, 1010)), // 2% -> 10
        ],
      }),
    ).toBe(16);
    expect(intervals.score({ questions: [entry('dots', 50, answered(0, 1000))] }, 'mixed')).toBe(1);
  });

  it('accepts real results and refuses junk', () => {
    const ok = (result: unknown) => intervals.result.safeParse(result).success;
    expect(ok({ questions: [entry('dots', 120, answered(100, 140))] })).toBe(true);
    expect(ok({})).toBe(false);
    expect(ok({ questions: [] })).toBe(false);
    expect(
      ok({ questions: Array.from({ length: 16 }, () => entry('dots', 9, { outcome: 'skipped' })) }),
    ).toBe(false);
    expect(ok({ questions: [entry('dots', 0, { outcome: 'skipped' })] })).toBe(false);
    expect(ok({ questions: [entry('dots', Number.NaN, { outcome: 'skipped' })] })).toBe(false);
    expect(ok({ questions: [entry('dots', 9, answered(Number.POSITIVE_INFINITY, 1))] })).toBe(
      false,
    );
    expect(ok({ questions: [entry('dots', 9, answered(-1, 10))] })).toBe(false);
    expect(ok({ questions: [{ ...entry('dots', 9, answered(1, 10)), kind: 'trivia' }] })).toBe(
      false,
    );
    expect(
      ok({ questions: [{ ...entry('dots', 9, answered(1, 10)), text: 'x'.repeat(161) }] }),
    ).toBe(false);
    expect(ok({ questions: [entry('dots', 9, { outcome: 'guessed' } as never)] })).toBe(false);
    expect(ok({ questions: [{ ...entry('dots', 9, answered(1, 10)), decimals: 1.5 }] })).toBe(
      false,
    );
  });

  it('checks the bounds, the percentages and the mix of kinds', () => {
    const full = MIXED.map((k) => entry(k, 10, { outcome: 'skipped' }));
    expect(full).toHaveLength(INTERVALS_QUESTIONS);
    expect(problems(full)).toEqual([]);
    expect(problems([entry('dots', 10, answered(20, 5))])).toEqual([
      'question 1 has its low bound above its high',
    ]);
    expect(problems([entry('probability', 120, answered(1, 5), 'percent')])).toEqual([
      'question 1 is a percentage over 100',
    ]);
    // A kind the mode does not ask.
    expect(problems([entry('dots', 10, { outcome: 'skipped' })], 'probability')).toEqual([
      'question 1 is a dots question',
    ]);
    // Three running.
    expect(intervalsMixProblems(['dots', 'dots', 'dots'], 'mixed')).toEqual([
      'question 3 is a dots question again',
    ]);
    expect(
      intervalsMixProblems(['probability', 'expectation', 'expectation'], 'probability'),
    ).toEqual([]);
    // A full mixed run needs each kind three times; a stopped one does not.
    const fewDots: IntervalsKind[] = [...MIXED];
    fewDots[2] = 'probability';
    fewDots[6] = 'expectation';
    expect(intervalsMixProblems(fewDots, 'mixed')).toEqual(['too few dots questions']);
    expect(intervalsMixProblems(fewDots.slice(0, 10), 'mixed')).toEqual([]);
  });

  it('allows the whole run in time', () => {
    for (const m of intervals.modes) expect(intervals.maxElapsedMs(m.id)).toBeGreaterThan(700_000);
  });
});
