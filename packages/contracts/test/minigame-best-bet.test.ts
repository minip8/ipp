import { describe, expect, it } from 'vitest';
import {
  BEST_BET_FEEDBACK_MS,
  BEST_BET_ROUNDS,
  type BestBetRound,
  type BestBetWager,
  bestBet,
  bestBetBest,
  bestBetCompare,
  bestBetEdgesOk,
  bestBetEv,
  bestBetGapOk,
  bestBetRoundMs,
  bestBetRoundPoints,
  bestBetScore,
  bestBetTally,
  bestBetWagerCount,
} from '../src';

const w = (stake: number, payout: number, num: number, den: number): BestBetWager => ({
  text: `if ${num} in ${den}`,
  num,
  den,
  stake,
  payout,
});
// A: 1/6 · 90 − 10 = +5.00, B: 1/2 · 26 − 10 = +3.00, C: 3/4 · 24 − 20 = −2.00.
const three: BestBetWager[] = [w(10, 90, 1, 6), w(10, 26, 1, 2), w(20, 24, 3, 4)];
// A: 1/4 · 32 − 10 = −2.00, B: 1/3 · 21 − 10 = −3.00, C: 3/5 · 20 − 15 = −3.00: Pass is best by $2.
const noneGood: BestBetWager[] = [w(10, 32, 1, 4), w(10, 21, 1, 3), w(15, 20, 3, 5)];
const r = (choice: BestBetRound['choice'], ms = 5000, wagers = three): BestBetRound => ({
  wagers,
  choice,
  ms,
});
const problems = (rounds: BestBetRound[], mode = 'standard', elapsed = 3_600_000) =>
  bestBet.check?.({ rounds }, mode, elapsed) ?? [];

describe('best bet', () => {
  it('works out each wager’s expected value exactly, and the best choice', () => {
    expect(bestBetEv(three[0] as BestBetWager)).toEqual({ num: 30, den: 6 });
    expect(bestBetCompare(bestBetEv(w(10, 90, 1, 6)), { num: 5, den: 1 })).toBe(0);
    expect(bestBetCompare(bestBetEv(w(10, 89, 1, 6)), { num: 5, den: 1 })).toBe(-1);
    expect(bestBetBest(three)).toBe(0);
    expect(bestBetBest([three[1], three[0], three[2]] as BestBetWager[])).toBe(1);
    expect(bestBetBest(noneGood)).toBe('pass');
  });

  it('credits the share of the best EV captured, and charges for a losing wager', () => {
    expect(bestBetRoundPoints(r(0))).toBe(100);
    // +3 of a best +5.
    expect(bestBetRoundPoints(r(1))).toBe(60);
    expect(bestBetRoundPoints(r(2))).toBe(-50);
    expect(bestBetRoundPoints(r('pass'))).toBe(0);
    expect(bestBetRoundPoints(r('timed-out', 25_000))).toBe(0);
    expect(bestBetRoundPoints(r('pass', 5000, noneGood))).toBe(100);
    expect(bestBetRoundPoints(r(0, 5000, noneGood))).toBe(-50);
    expect(bestBetRoundPoints(r('timed-out', 25_000, noneGood))).toBe(0);
    // +3.50 of +5, and +4 of +6 (rounded).
    expect(bestBetRoundPoints(r(1, 5000, [w(10, 90, 1, 6), w(10, 27, 1, 2)]))).toBe(70);
    expect(bestBetRoundPoints(r(1, 5000, [w(10, 96, 1, 6), w(10, 28, 1, 2)]))).toBe(67);
  });

  it('adds the rounds up, the same in every mode, and tallies the kinds of choice', () => {
    const run = [r(0), r(1), r(2), r('pass'), r('pass', 100, noneGood), r('timed-out', 25_000)];
    expect(bestBetScore(run)).toBe(100 + 60 - 50 + 0 + 100 + 0);
    expect(bestBet.score({ rounds: run }, 'standard')).toBe(210);
    expect(bestBet.score({ rounds: run }, 'four-wagers')).toBe(210);
    expect(bestBetTally(run)).toEqual({ best: 2, short: 1, losing: 1, passed: 1, timedOut: 1 });
  });

  it('applies each mode’s rule on how far the best is ahead, with Pass worth 0', () => {
    // Best +5 over +3: $2 ahead.
    expect(bestBetGapOk(three, 'standard')).toBe(true);
    expect(bestBetGapOk(three, 'four-wagers')).toBe(true);
    // +5 over +1.50: $3.50 ahead, too far for four wagers.
    const wide = [w(10, 90, 1, 6), w(10, 23, 1, 2), w(20, 24, 3, 4)];
    expect(bestBetGapOk(wide, 'standard')).toBe(true);
    expect(bestBetGapOk(wide, 'four-wagers')).toBe(false);
    // +5 over +4.50: too close for either.
    expect(bestBetGapOk([w(10, 90, 1, 6), w(10, 29, 1, 2), w(20, 24, 3, 4)], 'four-wagers')).toBe(
      false,
    );
    // Only one positive wager, +5: it is $5 ahead of Pass.
    const lone = [w(10, 90, 1, 6), w(10, 14, 1, 2), w(20, 24, 3, 4)];
    expect(bestBetGapOk(lone, 'standard')).toBe(true);
    expect(bestBetGapOk(lone, 'four-wagers')).toBe(false);
    // Pass is right, the best wager $2 below it.
    expect(bestBetGapOk(noneGood, 'standard')).toBe(true);
    expect(bestBetGapOk([w(10, 38, 1, 4), ...noneGood.slice(1)], 'standard')).toBe(false);
    // A wager 25 cents from even.
    expect(bestBetEdgesOk([w(10, 39, 1, 4)])).toBe(false);
    expect(bestBetEdgesOk([w(10, 42, 1, 4)])).toBe(true);
  });

  it('accepts results the game produces and refuses impossible ones', () => {
    expect(problems([r(0), r('pass', 100, noneGood), r('timed-out', 25_000)])).toEqual([]);
    const four = [...three, w(10, 30, 1, 4)];
    // Four wagers: +5 over +3 still, and the fourth at −2.50.
    expect(problems([r(3, 1000, four), r('timed-out', 30_000, four)], 'four-wagers')).toEqual([]);
    expect(problems([r(0, 1000, four)])).toEqual(["round 1 has 4 wagers, not the mode's 3"]);
    expect(problems([r(0)], 'four-wagers')).toHaveLength(1);
    expect(problems([r(3)])).toEqual(['round 1 took a wager it does not have']);
    expect(problems([r('timed-out', 24_000)])).toEqual([
      'round 1 took 24000 ms of a 25000 ms clock',
    ]);
    expect(problems([r(0, 26_000)])).toHaveLength(1);
    expect(problems([r(0, 1000, [w(10, 90, 6, 6), ...three.slice(1)])])).toEqual([
      'round 1 has a wager that is not a gamble',
    ]);
    expect(problems([r(0, 1000, [w(10, 10, 1, 6), ...three.slice(1)])])).toHaveLength(1);
    expect(problems([r(0, 1000, [w(10, 39, 1, 4), ...three.slice(1)])])).toEqual([
      'round 1 has a wager too close to even',
    ]);
    expect(problems([r(0, 1000, [w(10, 90, 1, 6), w(10, 29, 1, 2), w(20, 24, 3, 4)])])).toEqual([
      'round 1 is not as far apart as the mode deals them',
    ]);
    // Two choices of 5 s with the mark between them need 12.5 s.
    expect(problems([r(0), r(0)], 'standard', 12_499)).toEqual([
      'the rounds took longer than the run',
    ]);
    expect(problems([r(0), r(0)], 'standard', 10_000 + BEST_BET_FEEDBACK_MS)).toEqual([]);
  });

  it('bounds what a result may hold', () => {
    const ok = (result: unknown) => bestBet.result.safeParse(result).success;
    expect(ok({ rounds: [r(0)] })).toBe(true);
    expect(ok({ rounds: [] })).toBe(false);
    expect(ok({ rounds: Array.from({ length: BEST_BET_ROUNDS + 1 }, () => r('pass')) })).toBe(
      false,
    );
    expect(ok({ rounds: [r(4)] })).toBe(false);
    expect(ok({ rounds: [r(-1)] })).toBe(false);
    expect(ok({ rounds: [r('skip' as never)] })).toBe(false);
    expect(ok({ rounds: [r(0, -1)] })).toBe(false);
    expect(ok({ rounds: [r(0, 1.5)] })).toBe(false);
    expect(ok({ rounds: [r(0, 30_001)] })).toBe(false);
    expect(ok({ rounds: [r(0, 1000, three.slice(0, 2))] })).toBe(false);
    expect(ok({ rounds: [r(0, 1000, [...three, ...three])] })).toBe(false);
    expect(ok({ rounds: [r(0, 1000, [w(10, 90, 0, 6), ...three.slice(1)])] })).toBe(false);
    expect(ok({ rounds: [r(0, 1000, [w(10, 90.5, 1, 6), ...three.slice(1)])] })).toBe(false);
    expect(ok({ rounds: [r(0, 1000, [w(0, 90, 1, 6), ...three.slice(1)])] })).toBe(false);
    expect(ok({ rounds: [r(0, 1000, [w(10, 5001, 1, 6), ...three.slice(1)])] })).toBe(false);
    expect(
      ok({
        rounds: [r(0, 1000, [{ ...w(10, 90, 1, 6), text: 'x'.repeat(61) }, ...three.slice(1)])],
      }),
    ).toBe(false);
  });

  it('gives each mode its wagers and its clock', () => {
    expect([bestBetWagerCount('standard'), bestBetWagerCount('four-wagers')]).toEqual([3, 4]);
    expect([bestBetRoundMs('standard'), bestBetRoundMs('four-wagers')]).toEqual([25_000, 30_000]);
    expect(bestBet.maxElapsedMs('standard')).toBeLessThan(bestBet.maxElapsedMs('four-wagers'));
    expect(bestBet.maxElapsedMs('four-wagers')).toBeLessThanOrEqual(3_600_000);
  });
});
