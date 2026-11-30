import { describe, expect, it } from 'vitest';
import {
  type FairStakeBet,
  type FairStakeResult,
  fairStake,
  fairStakeCents,
  fairStakeMark,
  fairStakeMode,
  fairStakeParse,
  fairStakeText,
  fairStakeTotals,
  MINIGAME_SPECS,
  minigameScore,
  RecordMinigameRunRequest,
} from '../src';

let n = 0;
/** A bet on a sum of 7 (p = 1/6) paying $30: the fair stake is $6. Each has its own event. */
const bet = (given: string | null = '6', over: Partial<FairStakeBet> = {}): FairStakeBet => ({
  family: 'two-dice',
  event: `Two dice: the sum is 7 (${n++})`,
  p: '1/6',
  payout: 30,
  stake: '6',
  given,
  ms: 10_000,
  ...over,
});

const result = (over: Partial<FairStakeResult> = {}): FairStakeResult => ({
  bets: [bet(), bet(), bet('5'), bet(null), bet('$6'), bet('12/2')],
  endedBy: 'stop',
  playedMs: 60_000,
  ...over,
});

const ok = (r: unknown) => fairStake.result.safeParse(r).success;
const problems = (r: FairStakeResult, mode = 'standard', elapsedMs = r.playedMs + 3000) =>
  fairStake.check?.(r, mode, elapsedMs) ?? [];

describe('fair stake', () => {
  it('works out the fair stake exactly, in cents, and writes it', () => {
    // p = 1/6 pays 1 to 5: $30 is worth $6.
    expect(fairStakeCents(30, 1, 6)).toBe(600);
    // p = 5/16 (at least 3 heads in 4 flips) pays 5 to 11: $22 is worth $10.
    expect(fairStakeCents(22, 5, 16)).toBe(1000);
    expect(fairStakeCents(3, 1, 4)).toBe(100);
    expect(fairStakeCents(15, 1, 3)).toBe(750);
    // Not a whole number of cents, or not a probability.
    expect(fairStakeCents(10, 1, 4)).toBeNull();
    expect(fairStakeCents(10, 0, 4)).toBeNull();
    expect(fairStakeCents(10, 4, 4)).toBeNull();
    expect([fairStakeText(600), fairStakeText(750), fairStakeText(5)]).toEqual([
      '6',
      '7.50',
      '0.05',
    ]);
  });

  it('marks a typed stake exactly, in any form a number is typed', () => {
    const mark = (given: string | null, stake = '7.50') => fairStakeMark({ stake, given });
    for (const g of ['7.5', '7.50', '$7.50', ' $ 7.5 ', '15/2']) expect(mark(g)).toBe('right');
    for (const g of ['7.49', '7.51', '8', '-7.5', '0.75']) expect(mark(g)).toBe('wrong');
    expect(mark(null)).toBe('skipped');
    expect(mark('1,200', '1200')).toBe('right');
    expect(mark('6', '6')).toBe('right');
    expect(fairStakeParse('7.5%')).toBeNull();
    expect(fairStakeParse('seven')).toBeNull();
    expect(fairStakeParse('$')).toBeNull();
  });

  it('scores right minus wrong, skips free, in every mode', () => {
    const r = result();
    expect(fairStakeTotals(r)).toEqual({ right: 4, wrong: 1, skipped: 1, total: 6 });
    for (const mode of ['standard', 'short']) expect(fairStake.score(r, mode)).toBe(3);
    const bad = result({ bets: [bet('1'), bet('2'), bet(null)] });
    expect(minigameScore('fair-stake', 'short', bad)).toBe(-2);
    expect(MINIGAME_SPECS['fair-stake']).toBe(fairStake);
  });

  it('has the clocks and lengths of its modes', () => {
    expect(fairStakeMode('standard')).toEqual({ bets: 30, clockMs: 720_000 });
    expect(fairStakeMode('short')).toEqual({ bets: 10, clockMs: 240_000 });
    expect(fairStakeMode('nope')).toEqual(fairStakeMode('standard'));
    expect(fairStake.maxElapsedMs('standard')).toBe(723_000);
    expect(fairStake.maxElapsedMs('short')).toBe(243_000);
  });

  it('bounds what a result may hold', () => {
    expect(ok(result())).toBe(true);
    expect(ok({})).toBe(false);
    expect(ok(result({ bets: [] }))).toBe(false);
    expect(ok(result({ bets: Array.from({ length: 31 }, () => bet()) }))).toBe(false);
    expect(ok(result({ playedMs: 13 * 60_000 }))).toBe(false);
    expect(ok(result({ endedBy: 'crash' as never }))).toBe(false);
    const one = (over: Partial<FairStakeBet>) => ok(result({ bets: [bet('6', over)] }));
    expect(one({ family: 'roulette' as never })).toBe(false);
    expect(one({ event: 'x'.repeat(81) })).toBe(false);
    expect(one({ given: '' })).toBe(false);
    expect(one({ given: 'abc' })).toBe(false);
    expect(one({ given: '12%' })).toBe(false);
    expect(one({ given: '1'.repeat(21) })).toBe(false);
    expect(one({ payout: 0 })).toBe(false);
    expect(one({ payout: 1001 })).toBe(false);
    expect(one({ ms: -1 })).toBe(false);
    // A probability strictly between 0 and 1, in lowest terms.
    for (const p of ['0/6', '6/6', '7/6', '2/12', '1/0', '0.5', '1/6 '])
      expect(one({ p }), p).toBe(false);
    // The stake is the fair one of the payout and the probability, written as the game writes it.
    expect(one({ stake: '7' })).toBe(false);
    expect(one({ stake: '6.00' })).toBe(false);
    expect(one({ p: '1/4', payout: 15, stake: '5' })).toBe(true);
    expect(one({ p: '1/4', payout: 10, stake: '3.33' })).toBe(false);
    expect(one({ p: '1/3', payout: 15, stake: '7.50' })).toBe(true);
    expect(one({ p: '1/3', payout: 15, stake: '7.5' })).toBe(false);
    // No event twice.
    const twice = bet();
    expect(ok(result({ bets: [twice, { ...twice, payout: 60, stake: '12' }] }))).toBe(false);
    // A full run stays small.
    const full = result({
      bets: Array.from({ length: 30 }, (_, i) =>
        bet('1'.repeat(20), { event: `${'x'.repeat(76)}${i}`.slice(-80) }),
      ),
    });
    expect(ok(full)).toBe(true);
    expect(JSON.stringify(full).length).toBeLessThan(8_000);
  });

  it('accepts what a run produces and refuses what none could', () => {
    expect(problems(result())).toEqual([]);
    const ten = Array.from({ length: 10 }, () => bet());
    const done = result({ bets: ten, endedBy: 'done', playedMs: 100_000 });
    expect(problems(done, 'short')).toEqual([]);
    expect(problems({ ...done, bets: ten.slice(1) }, 'short')).toEqual([
      'the run ended on its last bet before reaching it',
    ]);
    expect(problems({ ...done, endedBy: 'stop' }, 'short')).toEqual([
      'every bet was reached but the run did not end on the last',
    ]);
    expect(problems({ ...done, bets: [...ten, bet()] }, 'short')).toContain(
      '11 bets reached, the mode has 10',
    );
    // The clock.
    expect(problems(result({ endedBy: 'time', playedMs: 720_000 }))).toEqual([]);
    expect(problems(result({ endedBy: 'time' }))).toEqual(['the clock ran out before its time']);
    expect(problems(result({ playedMs: 300_000 }), 'short')).toContain(
      'the run is longer than its clock',
    );
    expect(problems(result(), 'standard', 30_000)).toContain(
      'more time played than the run lasted',
    );
    expect(problems(result({ playedMs: 20_000 }))).toEqual([
      'more time on the bets than the run played',
    ]);
    // Two answers a second at most; skips are not counted.
    const fast = result({
      bets: [...Array.from({ length: 16 }, () => bet('6', { ms: 0 })), bet(null, { ms: 0 })],
      playedMs: 1_000,
    });
    expect(problems(fast, 'standard', 1_500)).toEqual([
      'more answers than anyone gives in the time',
    ]);
    expect(problems({ ...fast, playedMs: 3_000 }, 'standard', 3_500)).toEqual([]);
  });

  it('goes through the record request', () => {
    const body = { game: 'fair-stake', mode: 'short', result: result(), elapsedMs: 63_000 };
    expect(RecordMinigameRunRequest.safeParse(body).success).toBe(true);
    expect(RecordMinigameRunRequest.safeParse({ ...body, elapsedMs: 250_000 }).success).toBe(false);
    expect(RecordMinigameRunRequest.safeParse({ ...body, mode: 'typed' }).success).toBe(false);
  });
});
