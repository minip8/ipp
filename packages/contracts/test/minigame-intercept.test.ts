import { describe, expect, it } from 'vitest';
import {
  INTERCEPT_FEEDBACK_MS,
  INTERCEPT_TRIALS,
  type InterceptTrial,
  intercept,
  interceptCoverOf,
  interceptCredit,
  interceptErrorMs,
  interceptIdealMs,
  interceptScore,
  MINIGAME_GRACE_MS,
  minigameScore,
} from '../src';

/** A ball in sight: the moment to fire at 1500 ms, a 500 ms shot. */
const open = (fireMs: number | null, speed = 0): InterceptTrial => ({
  speed,
  ballMs: 2000,
  shotMs: 500,
  hiddenMs: 0,
  fireMs,
});
/** A covered ball: in sight for 1000 ms, then hidden for the shot's flight and `lead` more. */
const covered = (fireMs: number | null, lead = 300, speed = 0): InterceptTrial => ({
  speed,
  ballMs: 1000 + 500 + lead,
  shotMs: 500,
  hiddenMs: 500 + lead,
  fireMs,
});
const problems = (trials: InterceptTrial[], mode = 'open', elapsedMs = 120_000) =>
  intercept.check?.({ trials }, mode, elapsedMs) ?? [];
const ok = (result: unknown) => intercept.result.safeParse(result).success;
/** Six of each speed. */
const spread = <T>(xs: T[], f: (x: T, speed: number) => InterceptTrial) =>
  xs.map((x, i) => f(x, i % 3));

describe('intercept', () => {
  it('measures the error as the shot’s arrival less the ball’s', () => {
    expect(interceptIdealMs(open(null))).toBe(1500);
    expect(interceptErrorMs(open(1500))).toBe(0);
    expect(interceptErrorMs(open(1420))).toBe(-80);
    expect(interceptErrorMs(open(1610))).toBe(110);
    expect(interceptErrorMs(open(null))).toBeNull();
  });

  it('gives full credit near a perfect meeting and falls off smoothly to none', () => {
    expect(interceptCredit(0)).toBe(100);
    expect(interceptCredit(-20)).toBe(100);
    expect(interceptCredit(20)).toBe(100);
    expect(interceptCredit(21)).toBe(99);
    expect(interceptCredit(160)).toBe(15);
    expect(interceptCredit(-160)).toBe(15);
    expect(interceptCredit(249)).toBe(0);
    expect(interceptCredit(250)).toBe(0);
    expect(interceptCredit(-5000)).toBe(0);
    expect(interceptCredit(null)).toBe(0);
    // Never rises with the error.
    let last = 100;
    let rising = 0;
    for (let e = 0; e <= 400; e++) {
      const c = interceptCredit(e);
      if (c > last || c !== interceptCredit(-e)) rising++;
      last = c;
    }
    expect(rising).toBe(0);
  });

  it('scores the credit of every ball, and firing at random earns almost nothing', () => {
    expect(interceptScore([open(1500), open(1660), open(null), open(0)])).toBe(115);
    expect(intercept.score({ trials: [open(1500), open(1500)] }, 'open')).toBe(200);
    expect(minigameScore('intercept', 'covered', { trials: [covered(1300)] })).toBe(100);
    // Firing at every millisecond the ball allows, averaged: a few points a ball of the 100.
    let sum = 0;
    for (let f = 0; f < 2000; f++) sum += interceptCredit(interceptErrorMs(open(f)));
    expect(sum / 2000).toBeLessThan(10);
  });

  it('tells a covered ball’s cover from how long before the moment it disappears', () => {
    expect(interceptCoverOf(covered(null, 200))).toBe('short');
    expect(interceptCoverOf(covered(null, 400))).toBe('short');
    expect(interceptCoverOf(covered(null, 550))).toBe('long');
    expect(interceptCoverOf(covered(null, 850))).toBe('long');
    expect(interceptCoverOf(covered(null, 470))).toBeNull();
    expect(interceptCoverOf(open(null))).toBeNull();
  });

  it('bounds what a result may hold', () => {
    expect(ok({ trials: [open(1500)] })).toBe(true);
    expect(ok({ trials: [open(null)] })).toBe(true);
    expect(ok({ trials: [] })).toBe(false);
    expect(ok({ trials: [{ ...open(1500), speed: 3 }] })).toBe(false);
    expect(ok({ trials: [{ ...open(1500), shotMs: 349 }] })).toBe(false);
    expect(ok({ trials: [{ ...open(1500), shotMs: 801 }] })).toBe(false);
    expect(ok({ trials: [{ ...open(1500), ballMs: 1349 }] })).toBe(false);
    expect(ok({ trials: [{ ...open(1500), ballMs: 3601 }] })).toBe(false);
    expect(ok({ trials: [open(1500.5)] })).toBe(false);
    expect(ok({ trials: [open(-1)] })).toBe(false);
    expect(ok({ trials: [{ speed: 0, ballMs: 2000, shotMs: 500, hiddenMs: 0 }] })).toBe(false);
    const full = spread(Array.from({ length: INTERCEPT_TRIALS }), (_, s) => open(1500, s));
    expect(ok({ trials: full })).toBe(true);
    expect(ok({ trials: [...full, open(1500)] })).toBe(false);
  });

  it('accepts what a run can produce', () => {
    const full = spread(Array.from({ length: INTERCEPT_TRIALS }), (_, s) => open(1500, s));
    expect(problems(full)).toEqual([]);
    expect(problems([open(null), open(0), open(1999)])).toEqual([]);
    const cov = spread(
      Array.from({ length: INTERCEPT_TRIALS }, (_, i) => i),
      (i, s) => covered(i % 4 === 0 ? null : 1300, i % 2 ? 300 : 700, s),
    );
    expect(problems(cov, 'covered')).toEqual([]);
    // As quick as the run allows: each ball's wait, an instant shot, and the meeting on screen.
    const quickest = spread(Array.from({ length: 6 }), (_, s) => open(0, s));
    const ms = 6 * (500 + 700 + 500) + 5 * INTERCEPT_FEEDBACK_MS - MINIGAME_GRACE_MS;
    expect(problems(quickest, 'open', ms)).toEqual([]);
    expect(problems(quickest, 'open', ms - 1)[0]).toMatch(/cannot be played/);
  });

  it('refuses balls no run of the mode could produce', () => {
    expect(problems([{ ...open(null), ballMs: 1400 }])).toEqual([
      "ball 1 has its moment to fire at 900 ms, outside this mode's range",
    ]);
    expect(problems([{ ...open(1500), ballMs: 3200, shotMs: 350 }])[0]).toMatch(/2850 ms/);
    expect(problems([open(2000)])).toEqual([
      'ball 1 was fired after the ball reached the crossing',
    ]);
    expect(problems([covered(1300)], 'open')).toEqual([
      'ball 1 is hidden, which this mode never does',
    ]);
    expect(problems([open(1500)], 'covered')[0]).toMatch(/a cover this mode does not use/);
    expect(problems([covered(1300, 470)], 'covered')).toEqual([
      'ball 1 has a cover this mode does not use',
    ]);
    // In sight for 600 ms only.
    expect(problems([{ ...covered(1000, 700), ballMs: 1800 }], 'covered')).toEqual([
      'ball 1 is in sight for only 600 ms',
    ]);
    const sevenSlow = Array.from({ length: 7 }, () => open(1500, 0));
    expect(problems(sevenSlow)).toEqual(['more than 6 balls of one speed']);
    const tenShort = spread(Array.from({ length: 10 }), (_, s) => covered(1300, 300, s));
    expect(problems(tenShort, 'covered')).toEqual(['more than 9 balls of one cover']);
  });
});
