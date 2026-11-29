import { describe, expect, it } from 'vitest';
import {
  FLANKER_MAX_TRIALS,
  FLANKER_MIN_TRIAL_MS,
  FLANKER_WINDOW_MS,
  type FlankerTrial,
  flanker,
  flankerAnswer,
  flankerOuterDir,
  flankerScore,
  minigameScore,
} from '../src';

const t = (
  outcome: FlankerTrial['outcome'],
  ms = 450,
  congruent = true,
  style: 0 | 1 = 0,
): FlankerTrial => ({
  congruent,
  style,
  outcome,
  ms: outcome === 'timeout' ? FLANKER_WINDOW_MS : ms,
});
const problems = (trials: FlankerTrial[], mode = 'classic', elapsedMs = 63_000) =>
  flanker.check?.({ trials }, mode, elapsedMs) ?? [];
const ok = (result: unknown) => flanker.result.safeParse(result).success;

describe('arrows', () => {
  it('answers the middle arrow on a solid row and the outer ones on an outlined row', () => {
    expect(flankerOuterDir(1, true)).toBe(1);
    expect(flankerOuterDir(1, false)).toBe(-1);
    expect(flankerOuterDir(-1, false)).toBe(1);
    expect(flankerAnswer(-1, false, 0)).toBe(-1);
    expect(flankerAnswer(-1, true, 0)).toBe(-1);
    expect(flankerAnswer(-1, false, 1)).toBe(1);
    expect(flankerAnswer(1, false, 1)).toBe(-1);
    expect(flankerAnswer(1, true, 1)).toBe(1);
  });

  it('scores right answers less wrong ones and timeouts', () => {
    expect(flankerScore([])).toBe(0);
    expect(flankerScore([t('right'), t('right'), t('wrong'), t('timeout'), t('right')])).toBe(1);
    expect(flanker.score({ trials: [t('wrong'), t('timeout')] }, 'rule')).toBe(-2);
    expect(minigameScore('flanker', 'classic', { trials: [t('right'), t('right')] })).toBe(2);
  });

  it('bounds what a result may hold', () => {
    expect(ok({ trials: [t('right')] })).toBe(true);
    expect(ok({ trials: [t('right', 450, false, 1)] })).toBe(true);
    expect(ok({ trials: [] })).toBe(false);
    expect(ok({ trials: [{ ...t('right'), style: 2 }] })).toBe(false);
    expect(ok({ trials: [{ ...t('right'), outcome: 'late' }] })).toBe(false);
    expect(ok({ trials: [{ ...t('right'), ms: 99 }] })).toBe(false);
    expect(ok({ trials: [{ ...t('right'), ms: 450.5 }] })).toBe(false);
    expect(ok({ trials: [{ ...t('right'), ms: FLANKER_WINDOW_MS + 1 }] })).toBe(false);
    expect(ok({ trials: [{ congruent: true, style: 0, outcome: 'right' }] })).toBe(false);
    expect(ok({ trials: Array.from({ length: FLANKER_MAX_TRIALS }, () => t('right')) })).toBe(true);
    expect(ok({ trials: Array.from({ length: FLANKER_MAX_TRIALS + 1 }, () => t('right')) })).toBe(
      false,
    );
  });

  it('accepts what a run can produce', () => {
    const trials = [t('right'), t('wrong', 700, false), t('timeout'), t('right', 310, false)];
    expect(problems(trials)).toEqual([]);
    expect(
      problems(
        trials.map((x) => ({ ...x, style: 1 as const })),
        'rule',
      ),
    ).toEqual([]);
    // As fast as the game allows, all through the clock.
    const fastest = Array.from({ length: FLANKER_MAX_TRIALS }, () => t('right', 100));
    expect(problems(fastest, 'classic', 63_000)).toEqual([]);
  });

  it('refuses more rows or more time than the run had, and rows the game cannot produce', () => {
    const fastest = Array.from({ length: FLANKER_MAX_TRIALS }, () => t('right', 100));
    expect(problems(fastest, 'classic', 20_000)[0]).toMatch(/cannot be answered/);
    const slow = Array.from({ length: 30 }, () => t('right', 1900));
    expect(30 * FLANKER_MIN_TRIAL_MS).toBeLessThan(20_000);
    expect(problems(slow, 'classic', 20_000)).toEqual([
      'the response times add up to more than the time played',
    ]);
    expect(problems([{ ...t('timeout'), ms: 1500 }])).toEqual([
      'row 1 timed out before its window ended',
    ]);
    expect(problems([t('right'), { ...t('wrong'), ms: FLANKER_WINDOW_MS }])).toEqual([
      'row 2 was answered after its window ended',
    ]);
    expect(problems([t('right', 450, true, 1)], 'classic')).toEqual([
      'row 1 has a style this mode does not use',
    ]);
    expect(problems([t('right', 450, true, 1)], 'rule')).toEqual([]);
  });
});
