import { describe, expect, it } from 'vitest';
import {
  GO_OR_HOLD_MAX_TRIALS,
  GO_OR_HOLD_MAX_WINDOW_MS,
  type GoOrHoldTrial,
  goOrHold,
  goOrHoldBlocks,
  goOrHoldHolds,
  goOrHoldIsTarget,
  goOrHoldOutcome,
  goOrHoldPoints,
  goOrHoldScore,
  goOrHoldTiming,
  minigameScore,
} from '../src';

/** A target under a rule (circles by default), and a shape to hold. */
const go = (ms: number | null = 400, rule = 0): GoOrHoldTrial =>
  rule < 3 ? { rule, shape: rule, fill: 0, ms } : { rule, shape: 0, fill: rule === 3 ? 0 : 1, ms };
const no = (ms: number | null = null, rule = 0): GoOrHoldTrial =>
  rule < 3
    ? { rule, shape: (rule + 1) % 3, fill: 0, ms }
    : { rule, shape: 0, fill: rule === 3 ? 1 : 0, ms };

/** A rule of `length` shapes with its share to hold first, the rest targets, all answered right. */
function block(length: number, rule = 0): GoOrHoldTrial[] {
  const holds = goOrHoldHolds(length);
  return Array.from({ length }, (_, i) => (i < holds ? no(null, rule) : go(400, rule)));
}

const problems = (trials: GoOrHoldTrial[], mode = 'standard', elapsedMs = 100_000) =>
  goOrHold.check?.({ trials }, mode, elapsedMs) ?? [];
const ok = (result: unknown) => goOrHold.result.safeParse(result).success;

describe('go or hold', () => {
  it('makes a target by shape or by fill', () => {
    expect(goOrHoldIsTarget(0, 0, 1)).toBe(true);
    expect(goOrHoldIsTarget(0, 1, 0)).toBe(false);
    expect(goOrHoldIsTarget(2, 2, 0)).toBe(true);
    expect(goOrHoldIsTarget(3, 2, 0)).toBe(true);
    expect(goOrHoldIsTarget(3, 2, 1)).toBe(false);
    expect(goOrHoldIsTarget(4, 0, 1)).toBe(true);
    expect([go(), go(null), no(300), no()].map(goOrHoldOutcome)).toEqual([
      'hit',
      'miss',
      'false-alarm',
      'held',
    ]);
  });

  it('scores a hit by its speed, and costs false alarms most', () => {
    expect(goOrHoldPoints(go(100), 'standard')).toBe(15);
    expect(goOrHoldPoints(go(550), 'standard')).toBe(13);
    expect(goOrHoldPoints(go(999), 'standard')).toBe(10);
    expect(goOrHoldPoints(go(375), 'fast')).toBe(13);
    expect(goOrHoldPoints(go(null), 'standard')).toBe(-10);
    expect(goOrHoldPoints(no(200), 'standard')).toBe(-50);
    expect(goOrHoldPoints(no(), 'standard')).toBe(0);
    expect(goOrHoldScore([go(100), no(), no(300), go(null)], 'standard')).toBe(15 - 50 - 10);
    expect(minigameScore('go-or-hold', 'standard', { trials: [go(100), no()] })).toBe(15);
  });

  it('scores pressing on everything, and on nothing, below zero', () => {
    // Rules of every length once, then more: the mix a run deals (its logic tests check the
    // same over many seeds).
    const rules = [5, 6, 7, 8, 9, 10, 5, 8, 10].flatMap((n, k) => block(n, k % 5)).slice(0, 60);
    const all = rules.map((t) => ({ ...t, ms: 100 }));
    const none = rules.map((t) => ({ ...t, ms: null }));
    expect(goOrHoldScore(all, 'standard')).toBeLessThan(0);
    expect(goOrHoldScore(none, 'standard')).toBeLessThan(0);
    expect(goOrHoldScore(rules, 'standard')).toBeGreaterThan(0);
  });

  it('cuts the trials into rules', () => {
    expect(goOrHoldBlocks([go(400, 0), go(400, 0), go(400, 3), go(400, 0)])).toEqual([
      { rule: 0, start: 0, length: 2 },
      { rule: 3, start: 2, length: 1 },
      { rule: 0, start: 3, length: 1 },
    ]);
    expect([5, 6, 7, 8, 9, 10].map(goOrHoldHolds)).toEqual([1, 2, 2, 2, 3, 3]);
  });

  it('bounds what a result may hold', () => {
    expect(ok({ trials: [go()] })).toBe(true);
    expect(ok({ trials: [no()] })).toBe(true);
    expect(ok({ trials: [] })).toBe(false);
    expect(ok({ trials: [{ ...go(), rule: 5 }] })).toBe(false);
    expect(ok({ trials: [{ ...go(), shape: 3 }] })).toBe(false);
    expect(ok({ trials: [{ ...go(), fill: 2 }] })).toBe(false);
    expect(ok({ trials: [go(99)] })).toBe(false);
    expect(ok({ trials: [go(400.5)] })).toBe(false);
    expect(ok({ trials: [go(GO_OR_HOLD_MAX_WINDOW_MS)] })).toBe(false);
    expect(ok({ trials: [{ rule: 0, shape: 0, fill: 0 }] })).toBe(false);
    const many = (n: number) => Array.from({ length: n }, () => go());
    expect(ok({ trials: many(GO_OR_HOLD_MAX_TRIALS) })).toBe(true);
    expect(ok({ trials: many(GO_OR_HOLD_MAX_TRIALS + 1) })).toBe(false);
  });

  it('accepts what a run can produce', () => {
    const run = [...block(7, 0), ...block(10, 4), ...block(5, 1), ...block(3, 3)];
    expect(problems(run)).toEqual([]);
    // Stopped part-way through the first rule.
    expect(problems([go(), go(null)])).toEqual([]);
    // A full run of the fast mode, as fast as it allows.
    const fast = [5, 6, 7, 8, 9, 10, 5, 6, 7, 8, 9]
      .flatMap((n, k) => block(n, k % 2))
      .slice(0, goOrHoldTiming('fast').count)
      .map((t) => (t.ms === null ? t : { ...t, ms: 100 }));
    expect(fast).toHaveLength(80);
    expect(problems(fast, 'fast', goOrHold.maxElapsedMs('fast'))).toEqual([]);
  });

  it('refuses more shapes, presses or time than the mode has', () => {
    const long = [5, 6, 7, 8, 9, 10, 5, 6, 7].flatMap((n, k) => block(n, k % 2));
    expect(long.length).toBeGreaterThan(60);
    expect(problems(long.slice(0, 61))[0]).toMatch(/61 shapes, but a run of this mode has 60/);
    expect(problems(long.slice(0, 60), 'standard', 20_000)).toEqual([
      'the shapes take longer than the time played',
    ]);
    expect(problems([go(800)], 'fast')).toEqual(['shape 1 was pressed after its window ended']);
    expect(problems([go(800)], 'standard')).toEqual([]);
  });

  it('refuses rules of a length or a share to hold that no run deals', () => {
    expect(problems([...block(4, 0), ...block(5, 1)])).toEqual(['rule 1 lasts 4 shapes']);
    expect(problems([...block(11, 0)])).toEqual(['rule 1 lasts 11 shapes']);
    // All targets, or too many to hold, in a finished rule.
    const allGo = Array.from({ length: 8 }, () => go());
    expect(problems([...allGo, ...block(5, 1)])).toEqual(['rule 1 has 0 shapes to hold in 8']);
    expect(problems([...block(6, 0).map(() => no()), go(400, 1)])).toEqual([
      'rule 1 has 6 shapes to hold in 6',
    ]);
    // The last rule may be cut, but not hold more than any rule does.
    expect(problems([...block(6, 0), no(null, 1), no(null, 1), no(null, 1), no(null, 1)])).toEqual([
      'rule 2 has 4 shapes to hold in 4',
    ]);
  });
});
