import { describe, expect, it } from 'vitest';
import {
  CODE_COMPARE_GAP_MS,
  CODE_COMPARE_LOOKALIKES,
  CODE_COMPARE_ROUNDS,
  type CodeCompareRound,
  codeCompare,
  codeCompareGroups,
  codeCompareIsLookalike,
  codeCompareLength,
  codeCompareWindowMs,
  MINIGAME_GRACE_MS,
  RecordMinigameRunRequest,
} from '../src';

const right = (ms = 1000): CodeCompareRound => ({ outcome: 'right', ms });
const wrong = (ms = 1000): CodeCompareRound => ({ outcome: 'wrong', ms, kind: 'lookalike' });
const problems = (rounds: CodeCompareRound[], mode = 'standard', elapsedMs = 600_000) =>
  codeCompare.check?.({ rounds }, mode, elapsedMs) ?? [];

describe('code compare', () => {
  it('shrinks the window evenly from the first round to the last', () => {
    expect(codeCompareWindowMs('standard', 0)).toBe(6000);
    expect(codeCompareWindowMs('standard', CODE_COMPARE_ROUNDS - 1)).toBe(3000);
    expect(codeCompareWindowMs('pressure', 0)).toBe(4000);
    expect(codeCompareWindowMs('pressure', CODE_COMPARE_ROUNDS - 1)).toBe(1500);
    expect(codeCompareWindowMs('standard', 1)).toBe(Math.round(6000 - 3000 / 29));
    for (const mode of ['standard', 'pressure'])
      for (let i = 1; i < CODE_COMPARE_ROUNDS; i++)
        expect(codeCompareWindowMs(mode, i)).toBeLessThan(codeCompareWindowMs(mode, i - 1));
  });

  it('lengthens the codes: ten of 7, ten of 8, five of 9, five of 10', () => {
    const lengths = Array.from({ length: CODE_COMPARE_ROUNDS }, (_, i) => codeCompareLength(i));
    expect(lengths).toEqual([
      ...Array(10).fill(7),
      ...Array(10).fill(8),
      ...Array(5).fill(9),
      ...Array(5).fill(10),
    ]);
    for (const n of [7, 8, 9, 10]) expect(codeCompareGroups(n).reduce((a, b) => a + b, 0)).toBe(n);
  });

  it('has lookalikes both ways round', () => {
    expect(codeCompareIsLookalike('O', '0')).toBe(true);
    expect(codeCompareIsLookalike('0', 'O')).toBe(true);
    expect(codeCompareIsLookalike('A', 'B')).toBe(false);
    for (const [a, bs] of Object.entries(CODE_COMPARE_LOOKALIKES))
      for (const b of bs) expect(codeCompareIsLookalike(b, a)).toBe(true);
  });

  it('scores right picks less wrong ones, timeouts for nothing', () => {
    const timeout: CodeCompareRound = { outcome: 'timeout', ms: 6000 };
    expect(codeCompare.score({ rounds: [right(), right(), wrong(), timeout] }, 'standard')).toBe(1);
    expect(codeCompare.score({ rounds: [wrong(), wrong(), timeout] }, 'pressure')).toBe(-2);
    expect(codeCompare.score({ rounds: Array(30).fill(right()) }, 'pressure')).toBe(30);
  });

  it('refuses answers after the window, a mutation on anything but a wrong pick, too little time', () => {
    expect(
      problems([
        right(5999),
        wrong(),
        { outcome: 'timeout', ms: codeCompareWindowMs('standard', 2) },
      ]),
    ).toEqual([]);
    expect(problems([right(4001)], 'pressure')).toEqual([
      'round 1 answered after its 4000 ms window',
    ]);
    expect(problems([right(), { outcome: 'timeout', ms: 1000 }])).toEqual([
      'round 2 timed out before its window closed',
    ]);
    expect(problems([{ outcome: 'wrong', ms: 10 }])).toHaveLength(1);
    expect(problems([{ outcome: 'right', ms: 10, kind: 'replace' }])).toHaveLength(1);
    // Two rounds of a second each and the blank between take 2.3 s at the least.
    expect(problems([right(), right()], 'standard', 2000 + CODE_COMPARE_GAP_MS)).toEqual([]);
    expect(problems([right(), right()], 'standard', 2000)).toEqual([
      'the rounds take longer than the run lasted',
    ]);
  });

  it('bounds what a result may hold', () => {
    const ok = (result: unknown) => codeCompare.result.safeParse(result).success;
    expect(ok({ rounds: [right()] })).toBe(true);
    expect(ok({ rounds: [] })).toBe(false);
    expect(ok({ rounds: Array(31).fill(right()) })).toBe(false);
    expect(ok({ rounds: [{ outcome: 'skipped', ms: 10 }] })).toBe(false);
    expect(ok({ rounds: [{ outcome: 'right', ms: -1 }] })).toBe(false);
    expect(ok({ rounds: [{ outcome: 'right', ms: 1.5 }] })).toBe(false);
    expect(ok({ rounds: [{ outcome: 'right', ms: 6001 }] })).toBe(false);
    expect(ok({ rounds: [{ outcome: 'wrong', ms: 10, kind: 'typo' }] })).toBe(false);
  });

  it('caps a run at every window, the blanks and the countdown', () => {
    let windows = 0;
    for (let i = 0; i < CODE_COMPARE_ROUNDS; i++) windows += codeCompareWindowMs('standard', i);
    expect(codeCompare.maxElapsedMs('standard')).toBe(windows + 29 * CODE_COMPARE_GAP_MS + 3000);
    const rounds = Array.from({ length: CODE_COMPARE_ROUNDS }, (_, i) => ({
      outcome: 'timeout' as const,
      ms: codeCompareWindowMs('pressure', i),
    }));
    const elapsedMs = codeCompare.maxElapsedMs('pressure');
    expect(problems(rounds, 'pressure', elapsedMs)).toEqual([]);
    const parsed = RecordMinigameRunRequest.safeParse({
      game: 'code-compare',
      mode: 'pressure',
      result: { rounds },
      elapsedMs: elapsedMs + MINIGAME_GRACE_MS,
    });
    expect(parsed.success).toBe(true);
  });
});
