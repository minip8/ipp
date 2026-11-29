import { describe, expect, it } from 'vitest';
import {
  DEDUCTION_MAX_GUESSES,
  DEDUCTION_MODE_ROUNDS,
  type DeductionResult,
  type DeductionRound,
  deduction,
  deductionFeedback,
  deductionPoints,
  deductionRoundPoints,
  deductionSolved,
  RecordMinigameRunRequest,
} from '../src';

/** A round of `attributes` with the hidden figure all 3s, found on guess `found` (or never). */
function round(attributes: number, guesses: number, found = true): DeductionRound {
  const hidden = Array.from({ length: attributes }, () => 3);
  const miss = Array.from({ length: attributes }, () => 0);
  return {
    attributes,
    hidden,
    guesses: Array.from({ length: guesses }, (_, i) =>
      found && i === guesses - 1 ? [...hidden] : [...miss],
    ),
  };
}
const solvedRun = (mode: string, guesses = 5): DeductionResult => ({
  rounds: (DEDUCTION_MODE_ROUNDS[mode] ?? []).map((a) => round(a, guesses)),
});
const problems = (r: DeductionResult, mode = 'standard') => deduction.check?.(r, mode, 0) ?? [];

describe('hidden figure', () => {
  it('counts the attributes a guess has right', () => {
    expect(deductionFeedback([0, 1, 2, 3], [0, 1, 2, 3])).toBe(4);
    expect(deductionFeedback([0, 1, 2, 3], [3, 2, 1, 0])).toBe(0);
    expect(deductionFeedback([0, 1, 2, 3], [0, 0, 2, 0])).toBe(2);
    expect(deductionFeedback([1, 1], [1, 2])).toBe(1);
  });

  it('gives 2 × attributes + 2 − guesses points, at least 1, and 0 unsolved', () => {
    expect(deductionPoints(4, 5)).toBe(5);
    expect(deductionPoints(4, 9)).toBe(1);
    expect(deductionPoints(4, 12)).toBe(1);
    expect(deductionPoints(2, 1)).toBe(5);
    expect(deductionPoints(6, 1)).toBe(13);
    expect(deductionRoundPoints(round(3, 4))).toBe(4);
    expect(deductionRoundPoints(round(3, 12, false))).toBe(0);
    expect(deductionSolved(round(3, 12, false))).toBe(false);
    expect(deductionSolved(round(3, 2))).toBe(true);
  });

  it('scores the sum of the rounds, in every mode', () => {
    // Standard: 2,3,3,4,4 attributes in 5 guesses: 1 + 3 + 3 + 5 + 5.
    expect(deduction.score(solvedRun('standard'), 'standard')).toBe(17);
    // Deep: 3,4,5,5,6 in 5 guesses: 3 + 5 + 7 + 7 + 9.
    expect(deduction.score(solvedRun('deep'), 'deep')).toBe(31);
    const mixed: DeductionResult = {
      rounds: [round(2, 3), round(3, 12, false), round(3, 2)],
    };
    expect(deduction.score(mixed, 'standard')).toBe(3 + 0 + 6);
  });

  it('accepts runs the game produces, stopped ones included', () => {
    expect(problems(solvedRun('standard'))).toEqual([]);
    expect(problems(solvedRun('deep'), 'deep')).toEqual([]);
    expect(problems({ rounds: [round(2, 12, false), round(3, 4, false)] })).toEqual([]);
    expect(problems({ rounds: [round(2, 1, false)] })).toEqual([]);
  });

  it('refuses guesses after a right one, wrong attribute counts and early unsolved ends', () => {
    const after = round(2, 3);
    after.guesses = [
      [3, 3],
      [0, 0],
    ];
    expect(problems({ rounds: [after] })).toEqual([
      'round 1 has guesses after the figure was found',
    ]);
    expect(problems({ rounds: [round(3, 4)] })).toEqual(['round 1 has 3 attributes, not 2']);
    expect(problems(solvedRun('standard'), 'deep')).not.toEqual([]);
    expect(problems({ rounds: [round(2, 5, false), round(3, 2)] })).toEqual([
      `round 1 ended unsolved before its ${DEDUCTION_MAX_GUESSES} guesses`,
    ]);
    expect(problems({ rounds: [...solvedRun('standard').rounds, round(4, 2)] })).not.toEqual([]);
    expect(problems(solvedRun('standard'), 'sideways')).not.toEqual([]);
  });

  it('bounds what a result may hold', () => {
    const ok = (result: unknown) => deduction.result.safeParse(result).success;
    expect(ok(solvedRun('deep'))).toBe(true);
    expect(ok({ rounds: [] })).toBe(false);
    expect(ok({ rounds: [{ ...round(2, 1), guesses: [] }] })).toBe(false);
    expect(ok({ rounds: [round(2, DEDUCTION_MAX_GUESSES + 1, false)] })).toBe(false);
    expect(ok({ rounds: [{ attributes: 2, hidden: [0, 4], guesses: [[0, 4]] }] })).toBe(false);
    expect(ok({ rounds: [{ attributes: 2, hidden: [0, 1], guesses: [[0, 1, 2]] }] })).toBe(false);
    expect(ok({ rounds: [{ attributes: 3, hidden: [0, 1], guesses: [[0, 1]] }] })).toBe(false);
    expect(ok({ rounds: [{ attributes: 7, hidden: [0], guesses: [[0]] }] })).toBe(false);
    expect(ok({ rounds: [{ attributes: 2, hidden: [0, 1.5], guesses: [[0, 1]] }] })).toBe(false);
    expect(ok({ rounds: Array.from({ length: 6 }, () => round(2, 1)) })).toBe(false);
  });

  it('is recorded through the run request, its score computed', () => {
    const parsed = RecordMinigameRunRequest.safeParse({
      game: 'deduction',
      mode: 'standard',
      result: solvedRun('standard'),
      elapsedMs: 120_000,
    });
    expect(parsed.success).toBe(true);
  });
});
