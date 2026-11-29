import { describe, expect, it } from 'vitest';
import {
  TARGET_NUMBER_PUZZLE_MS,
  type TargetNumberPuzzle,
  type TargetNumberResult,
  type TargetNumberStep,
  targetNumber,
  targetNumberApply,
  targetNumberFormat,
  targetNumberParse,
  targetNumberPoints,
  targetNumberRat,
  targetNumberReplay,
  targetNumberSolves,
} from '../src';

const r = targetNumberRat;
const step = (a: string, op: TargetNumberStep['op'], b: string): TargetNumberStep => ({ a, op, b });
/** 8 ÷ (3 − 8 ÷ 3) = 24. */
const classic = [step('8', '/', '3'), step('3', '-', '8/3'), step('8', '/', '1/3')];
const solved = (over: Partial<TargetNumberPuzzle> = {}): TargetNumberPuzzle => ({
  numbers: [3, 3, 8, 8],
  target: 24,
  ending: 'solved',
  ms: 12_000,
  steps: classic,
  ...over,
});
const missed = (ending: TargetNumberPuzzle['ending'], ms: number): TargetNumberPuzzle => ({
  numbers: [1, 5, 5, 5],
  target: 24,
  ending,
  ms,
  steps: [],
});
const problems = (puzzles: TargetNumberPuzzle[], mode = 'twenty-four', elapsed = 700_000) =>
  targetNumber.check?.({ puzzles }, mode, elapsed) ?? [];

describe('exact arithmetic', () => {
  it('reduces, keeps the sign on top, and turns -0 into 0', () => {
    expect(r(6, 4)).toEqual({ n: 3, d: 2 });
    expect(r(3, -6)).toEqual({ n: -1, d: 2 });
    expect(r(-4, -2)).toEqual({ n: 2, d: 1 });
    expect(r(0, -5)).toEqual({ n: 0, d: 1 });
    expect(Object.is(r(0, -5).n, -0)).toBe(false);
    expect(() => r(1, 0)).toThrow();
  });

  it('adds, subtracts, multiplies and divides, refusing division by zero', () => {
    expect(targetNumberApply(r(1, 3), '+', r(1, 6))).toEqual(r(1, 2));
    expect(targetNumberApply(r(3), '-', r(8, 3))).toEqual(r(1, 3));
    expect(targetNumberApply(r(2), '-', r(5))).toEqual(r(-3));
    expect(targetNumberApply(r(-2, 3), '*', r(3, 4))).toEqual(r(-1, 2));
    expect(targetNumberApply(r(8), '/', r(1, 3))).toEqual(r(24));
    expect(targetNumberApply(r(5), '/', r(-10))).toEqual(r(-1, 2));
    expect(targetNumberApply(r(5), '/', r(0))).toBeNull();
    expect(targetNumberApply(r(0), '/', r(5))).toEqual(r(0));
  });

  it('writes and reads values, only in lowest terms', () => {
    expect(targetNumberFormat(r(8, 3))).toBe('8/3');
    expect(targetNumberFormat(r(-2))).toBe('-2');
    expect(targetNumberParse('8/3')).toEqual(r(8, 3));
    expect(targetNumberParse('-1/5')).toEqual(r(-1, 5));
    expect(targetNumberParse('24')).toEqual(r(24));
    for (const bad of ['4/2', '3/1', '1/0', '08', '-0', '1/-3', '2.5', '', 'x'])
      expect(targetNumberParse(bad), bad).toBeNull();
  });
});

describe('replaying steps', () => {
  it('follows the tiles, using two tiles even when they hold the same value', () => {
    expect(targetNumberReplay([3, 3, 8, 8], classic)).toEqual({ tiles: [r(24)], problem: null });
    expect(targetNumberSolves([3, 3, 8, 8], 24, classic)).toBe(true);
    // 5 × (5 − 1 ÷ 5)
    const five = [step('1', '/', '5'), step('5', '-', '1/5'), step('5', '*', '24/5')];
    expect(targetNumberSolves([1, 5, 5, 5], 24, five)).toBe(true);
    // Two 4s on the table: 4 − 4 takes both.
    expect(targetNumberReplay([4, 4, 1, 2], [step('4', '-', '4')]).tiles).toEqual([
      r(1),
      r(2),
      r(0),
    ]);
    expect(targetNumberReplay([4, 1, 2, 3], [step('4', '-', '4')]).problem).toMatch(/uses 4/);
  });

  it('refuses a number not on the table, a value used up, division by zero and the wrong end', () => {
    expect(targetNumberReplay([3, 3, 8, 8], [step('7', '+', '3')]).problem).toMatch(/uses 7/);
    // The 8/3 has not been made yet.
    expect(targetNumberReplay([3, 3, 8, 8], [step('3', '-', '8/3')]).problem).toMatch(/8\/3/);
    expect(
      targetNumberReplay([1, 1, 2, 3], [step('1', '-', '1'), step('2', '/', '0')]).problem,
    ).toMatch(/divides by zero/);
    expect(targetNumberReplay([1, 2, 3, 4], [step('4/2', '+', '1')]).problem).toMatch(/reduced/);
    const wrong = [step('1', '+', '2'), step('3', '+', '3'), step('6', '+', '4')];
    expect(targetNumberReplay([1, 2, 3, 4], wrong).problem).toBeNull();
    expect(targetNumberSolves([1, 2, 3, 4], 24, wrong)).toBe(false);
    expect(targetNumberSolves([1, 2, 3, 4], 10, wrong)).toBe(true);
    expect(targetNumberSolves([1, 2, 3, 4], 10, wrong.slice(0, 2))).toBe(false);
  });
});

describe('scoring', () => {
  it('gives 2 for a solve and 1 more within 20 s, nothing otherwise', () => {
    expect(targetNumberPoints({ ending: 'solved', ms: 20_000 })).toBe(3);
    expect(targetNumberPoints({ ending: 'solved', ms: 20_001 })).toBe(2);
    expect(targetNumberPoints({ ending: 'skipped', ms: 16_000 })).toBe(0);
    expect(targetNumberPoints({ ending: 'timeout', ms: 60_000 })).toBe(0);
    const result: TargetNumberResult = {
      puzzles: [
        solved({ ms: 5_000 }),
        solved({ ms: 45_000 }),
        missed('skipped', 15_000),
        missed('timeout', 60_000),
      ],
    };
    expect(targetNumber.score(result, 'twenty-four')).toBe(5);
    const mixed: TargetNumberResult = {
      puzzles: [
        solved({
          numbers: [1, 2, 3, 4],
          target: 10,
          steps: [step('1', '+', '2'), step('3', '+', '3'), step('6', '+', '4')],
          ms: 3_000,
        }),
        missed('stopped', 2_000),
      ],
    };
    expect(targetNumber.score(mixed, 'mixed')).toBe(3);
    expect(problems(mixed.puzzles, 'mixed')).toEqual([]);
    expect(targetNumber.maxElapsedMs('mixed')).toBeGreaterThan(10 * TARGET_NUMBER_PUZZLE_MS);
  });
});

describe('check', () => {
  it('accepts what a run can produce', () => {
    expect(
      problems([
        solved(),
        missed('skipped', 15_000),
        missed('timeout', 60_000),
        missed('stopped', 10),
      ]),
    ).toEqual([]);
  });

  it('refuses steps that do not solve, and steps on a puzzle not solved', () => {
    expect(problems([solved({ steps: classic.slice(0, 2) })])).toEqual([
      'puzzle 1: a solve takes three steps',
    ]);
    expect(problems([solved({ steps: [step('9', '/', '3'), ...classic.slice(1)] })])[0]).toMatch(
      /uses 9, not on the table/,
    );
    expect(problems([solved({ target: 25 })])).toContain(
      "puzzle 1: the target 25 is not this mode's",
    );
    expect(
      problems([
        solved({
          numbers: [1, 2, 3, 4],
          target: 24,
          steps: [step('1', '+', '2'), step('3', '+', '3'), step('6', '+', '4')],
        }),
      ]),
    ).toEqual(['puzzle 1: the steps do not reach the target']);
    expect(problems([{ ...missed('skipped', 20_000), steps: classic }])).toEqual([
      'puzzle 1: a puzzle skipped has no steps',
    ]);
  });

  it("refuses numbers and targets outside the mode's, early skips and timeouts, a stop mid-run", () => {
    expect(problems([solved({ numbers: [14, 3, 8, 8] })])[0]).toMatch(/outside 1 to 13/);
    expect(problems([{ ...missed('skipped', 20_000), numbers: [20, 1, 1, 1] }], 'mixed')).toEqual(
      [],
    );
    expect(problems([{ ...missed('skipped', 20_000), target: 9 }], 'mixed')).toEqual([
      "puzzle 1: the target 9 is not this mode's",
    ]);
    expect(problems([missed('skipped', 14_999)])).toEqual([
      'puzzle 1: skipped before skip was offered',
    ]);
    expect(problems([missed('timeout', 59_000)])).toEqual([
      'puzzle 1: timed out before the clock ran out',
    ]);
    expect(problems([missed('stopped', 100), solved()])).toEqual([
      'puzzle 1 was stopped but the run went on',
    ]);
    expect(
      problems([missed('timeout', 60_000), missed('timeout', 60_000)], 'twenty-four', 60_000),
    ).toEqual(['the puzzles took longer than the run']);
  });

  it('bounds what a result may hold', () => {
    const ok = (result: unknown) => targetNumber.result.safeParse(result).success;
    expect(ok({ puzzles: [solved()] })).toBe(true);
    expect(ok({ puzzles: [] })).toBe(false);
    expect(ok({ puzzles: Array.from({ length: 11 }, () => solved()) })).toBe(false);
    expect(ok({ puzzles: [solved({ numbers: [1, 2, 3] })] })).toBe(false);
    expect(ok({ puzzles: [solved({ numbers: [0, 2, 3, 4] })] })).toBe(false);
    expect(ok({ puzzles: [solved({ ms: 60_001 })] })).toBe(false);
    expect(ok({ puzzles: [solved({ ms: 1.5 })] })).toBe(false);
    expect(ok({ puzzles: [solved({ target: 101 })] })).toBe(false);
    expect(ok({ puzzles: [solved({ steps: [...classic, ...classic] })] })).toBe(false);
    expect(
      ok({ puzzles: [solved({ steps: [step('1'.repeat(9), '+', '1'), ...classic.slice(1)] })] }),
    ).toBe(false);
    expect(ok({ puzzles: [{ ...solved(), ending: 'won' }] })).toBe(false);
    expect(ok({ puzzles: [{ ...solved(), steps: [{ a: '1', op: '^', b: '2' }] }] })).toBe(false);
  });
});
