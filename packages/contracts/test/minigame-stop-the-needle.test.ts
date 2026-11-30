import { describe, expect, it } from 'vitest';
import {
  minigameScore,
  STOP_THE_NEEDLE_LOSS,
  STOP_THE_NEEDLE_READY_MS,
  STOP_THE_NEEDLE_RESULT_MS,
  type StopTheNeedleDial,
  type StopTheNeedleResult,
  stopTheNeedle,
  stopTheNeedleAngle,
  stopTheNeedleCredit,
  stopTheNeedleDialMs,
  stopTheNeedleLead,
  stopTheNeedleLevel,
  stopTheNeedleOffset,
  stopTheNeedleOffsetMs,
  stopTheNeedleOutcome,
  stopTheNeedleRounds,
  stopTheNeedleScore,
} from '../src';

/** A clockwise dial at 100°/s from the top, its zone's middle 180° on: reached at 1800 ms. */
const dial = (over: Partial<StopTheNeedleDial> = {}): StopTheNeedleDial => ({
  speed: 100,
  dir: 1,
  start: 0,
  zone: 180,
  width: 50,
  pressMs: 1800,
  ...over,
});
const single = (over: Partial<StopTheNeedleDial> = {}) => ({ dials: [dial(over)] });
const problems = (r: StopTheNeedleResult, mode = 'single', elapsedMs = 120_000) =>
  stopTheNeedle.check?.(r, mode, elapsedMs) ?? [];
const ok = (result: unknown) => stopTheNeedle.result.safeParse(result).success;

describe('stop the needle', () => {
  it('turns the needle at a steady speed, either way', () => {
    expect(stopTheNeedleAngle(dial(), 0)).toBe(0);
    expect(stopTheNeedleAngle(dial(), 1800)).toBe(180);
    expect(stopTheNeedleAngle(dial(), 4500)).toBe(90);
    expect(stopTheNeedleAngle(dial({ dir: -1, start: 10 }), 500)).toBe(320);
    expect(stopTheNeedleLead(dial())).toBe(180);
    expect(stopTheNeedleLead(dial({ dir: -1, start: 10, zone: 300 }))).toBe(70);
  });

  it('measures stops against the zone in the direction of travel', () => {
    expect(stopTheNeedleOffset(dial(), 170)).toBe(-10);
    expect(stopTheNeedleOffset(dial(), 195)).toBe(15);
    // Anticlockwise, early is a larger angle.
    expect(stopTheNeedleOffset(dial({ dir: -1 }), 190)).toBe(-10);
    expect(stopTheNeedleOffset(dial({ zone: 350 }), 5)).toBe(15);
    expect(stopTheNeedleOffsetMs(dial(), 170)).toBe(-100);
    expect(stopTheNeedleOffsetMs(dial({ speed: 200 }), 195)).toBe(75);
  });

  it('credits 100 at the middle down to 50 at the edge, and takes 25 outside or for a miss', () => {
    expect(stopTheNeedleCredit(dial(), 1800)).toBe(100);
    // 25° is the edge of a 50° zone: 250 ms either side at 100°/s.
    expect(stopTheNeedleCredit(dial(), 1550)).toBe(50);
    expect(stopTheNeedleCredit(dial(), 2050)).toBe(50);
    expect(stopTheNeedleCredit(dial(), 1925)).toBe(75);
    expect(stopTheNeedleCredit(dial(), 2060)).toBe(-STOP_THE_NEEDLE_LOSS);
    expect(stopTheNeedleCredit(dial(), null)).toBe(-STOP_THE_NEEDLE_LOSS);
    // The second time round counts the same.
    expect(stopTheNeedleCredit(dial(), 5400)).toBe(100);
    expect(stopTheNeedleOutcome(dial(), 1800)).toBe('hit');
    expect(stopTheNeedleOutcome(dial(), 1000)).toBe('outside');
    expect(stopTheNeedleOutcome(dial(), null)).toBe('miss');
  });

  it('does not pay for pressing at random', () => {
    // The expected credit of a press at a uniformly random angle, on the widest zone.
    const d = dial({ width: 60 });
    let total = 0;
    for (let ms = 0; ms < 3600; ms++) total += stopTheNeedleCredit(d, ms);
    expect(total / 3600).toBeLessThan(-5);
  });

  it('scores the sum of the dials', () => {
    const r = {
      rounds: [single(), single({ pressMs: 1550 }), single({ pressMs: null })],
    };
    expect(stopTheNeedleScore(r)).toBe(125);
    expect(stopTheNeedle.score(r, 'single')).toBe(125);
    expect(minigameScore('stop-the-needle', 'single', { rounds: [single()] })).toBe(100);
  });

  it('bounds what a result may hold', () => {
    expect(ok({ rounds: [single()] })).toBe(true);
    expect(ok({ rounds: [single({ pressMs: null })] })).toBe(true);
    expect(ok({ rounds: [] })).toBe(false);
    expect(ok({ rounds: [{ dials: [] }] })).toBe(false);
    expect(ok({ rounds: [{ dials: [dial(), dial(), dial(), dial()] }] })).toBe(false);
    expect(ok({ rounds: [single({ speed: 69 })] })).toBe(false);
    expect(ok({ rounds: [single({ speed: 271 })] })).toBe(false);
    expect(ok({ rounds: [single({ speed: 100.5 })] })).toBe(false);
    expect(ok({ rounds: [single({ dir: 0 as 1 })] })).toBe(false);
    expect(ok({ rounds: [single({ start: 360 })] })).toBe(false);
    expect(ok({ rounds: [single({ width: 23 })] })).toBe(false);
    expect(ok({ rounds: [single({ pressMs: -1 })] })).toBe(false);
    expect(ok({ rounds: [single({ pressMs: 1800.5 })] })).toBe(false);
    expect(ok({ rounds: [single({ pressMs: 99_999 })] })).toBe(false);
    expect(ok({ rounds: [{ dials: [{ ...dial(), pressMs: undefined }] }] })).toBe(false);
    expect(ok({ rounds: Array.from({ length: 20 }, () => single()) })).toBe(true);
    expect(ok({ rounds: Array.from({ length: 21 }, () => single()) })).toBe(false);
  });

  it('has levels from generous to tight', () => {
    expect(stopTheNeedleRounds('single')).toBe(20);
    expect(stopTheNeedleRounds('multi')).toBe(10);
    expect(stopTheNeedleLevel('single', 0).speed[0]).toBeLessThan(
      stopTheNeedleLevel('single', 19).speed[0],
    );
    expect(stopTheNeedleLevel('single', 0).width[0]).toBeGreaterThan(
      stopTheNeedleLevel('single', 19).width[1],
    );
    expect([0, 4, 5, 9].map((i) => stopTheNeedleLevel('multi', i).size)).toEqual([2, 2, 3, 3]);
    // Every dial of single is in the zone for at least 85 ms a pass.
    for (let i = 0; i < 20; i++) {
      const l = stopTheNeedleLevel('single', i);
      expect((l.width[0] / l.speed[1]) * 1000).toBeGreaterThan(85);
    }
    expect(stopTheNeedleDialMs(90, 'single')).toBe(8000);
    expect(stopTheNeedleDialMs(120, 'multi')).toBe(9000);
    // A few minutes at most.
    expect(stopTheNeedle.maxElapsedMs('single')).toBeLessThan(180_000);
    expect(stopTheNeedle.maxElapsedMs('multi')).toBeLessThan(180_000);
  });

  it('accepts what a run can produce', () => {
    expect(
      problems({ rounds: [single(), single({ pressMs: null, dir: -1, start: 359, zone: 179 })] }),
    ).toEqual([]);
    const two = {
      dials: [
        dial({ speed: 80 }),
        dial({ speed: 150, dir: -1, start: 200, zone: 20, pressMs: null }),
      ],
    };
    const narrow = two.dials.map((d) => ({ ...d, width: 40 }));
    const three = { dials: [...narrow, dial({ speed: 190, width: 46 })] };
    expect(problems({ rounds: [two, two, two, two, two, three] }, 'multi')).toEqual([]);
  });

  it('refuses rounds no run could produce', () => {
    expect(problems({ rounds: [single({ speed: 200 })] })).toEqual([
      'round 1 sweeps at a speed this round does not use',
    ]);
    expect(problems({ rounds: [single({ width: 30 })] })).toEqual([
      'round 1 has a zone width this round does not use',
    ]);
    // The zone's near edge only 80° ahead of the start.
    expect(problems({ rounds: [single({ zone: 105 })] })).toEqual([
      'round 1 starts too near its zone',
    ]);
    // The start inside the zone, seen from the far side.
    expect(problems({ rounds: [single({ zone: 345 })] })).toEqual([
      'round 1 starts too near its zone',
    ]);
    expect(problems({ rounds: [single({ pressMs: 7200 })] })).toEqual([
      'round 1 was stopped after its time ran out',
    ]);
    expect(problems({ rounds: [single({ pressMs: 7199 })] })).toEqual([]);
    expect(problems({ rounds: [single()] }, 'multi')).toEqual(['round 1 has 1 dials, not 2']);
    expect(
      problems({ rounds: [{ dials: [dial({ speed: 100 }), dial({ speed: 120 })] }] }, 'multi'),
    ).toEqual(['round 1 has two dials at nearly the same speed']);
    expect(
      problems(
        { rounds: Array.from({ length: 11 }, () => ({ dials: [dial(), dial({ speed: 150 })] })) },
        'multi',
      )[0],
    ).toMatch(/more than the 10/);
  });

  it('refuses rounds that take longer than the time played', () => {
    // 20 dials of each stage's slowest speed, never stopped.
    const rounds = Array.from({ length: 20 }, (_, i) => {
      const l = stopTheNeedleLevel('single', i);
      return single({ speed: l.speed[0], width: l.width[0], pressMs: null });
    });
    const needs =
      rounds.reduce(
        (s, r) =>
          s + STOP_THE_NEEDLE_READY_MS + stopTheNeedleDialMs(r.dials[0]?.speed ?? 0, 'single'),
        0,
      ) +
      19 * STOP_THE_NEEDLE_RESULT_MS;
    expect(problems({ rounds }, 'single', needs - 4000)).toEqual([]);
    expect(problems({ rounds }, 'single', needs - 6000)).toEqual([
      `the rounds take longer than the ${needs - 6000} ms played`,
    ]);
    // The longest run fits the longest time allowed.
    expect(problems({ rounds }, 'single', stopTheNeedle.maxElapsedMs('single'))).toEqual([]);
  });
});
