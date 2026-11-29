import { describe, expect, it } from 'vitest';
import {
  BALLOON_COUNTS,
  type BalloonEntry,
  balloon,
  balloonBestExpected,
  balloonBestStop,
  balloonExpected,
  balloonRanges,
} from '../src';

const banked = (pumps: number, kind = 0): BalloonEntry => ({ kind, pumps, burst: false });
const burst = (pumps: number, kind = 0): BalloonEntry => ({ kind, pumps, burst: true });
const problems = (balloons: BalloonEntry[], mode = 'classic') =>
  balloon.check?.({ balloons }, mode, 0) ?? [];

describe('balloon risk', () => {
  it('has the ranges and counts of each mode', () => {
    expect(balloonRanges('classic')).toEqual([32]);
    expect(balloonRanges('colours')).toEqual([8, 16, 32]);
    expect(BALLOON_COUNTS).toEqual({ classic: 20, colours: 24 });
    expect(balloon.modes.map((m) => [m.id, m.label])).toEqual([
      ['classic', 'One kind'],
      ['colours', 'Three kinds'],
    ]);
  });

  it('expects k(N − k)/N points of a plan to stop at k, most at N/2', () => {
    expect(balloonExpected(32, 16)).toBe(8);
    expect(balloonExpected(32, 9)).toBeCloseTo(6.47, 2);
    expect(balloonExpected(32, 0)).toBe(0);
    expect(balloonExpected(32, 32)).toBe(0);
    for (const n of [8, 16, 32]) {
      const ks = Array.from({ length: n + 1 }, (_, k) => k);
      const best = ks.reduce((a, k) => (balloonExpected(n, k) > balloonExpected(n, a) ? k : a));
      expect(best).toBe(balloonBestStop(n));
      expect(balloonExpected(n, best)).toBe(balloonBestExpected(n));
    }
  });

  it('scores the points of the balloons banked', () => {
    expect(balloon.score({ balloons: [banked(7), burst(12), banked(16)] }, 'classic')).toBe(23);
    expect(balloon.score({ balloons: [burst(1)] }, 'classic')).toBe(0);
    expect(
      balloon.score(
        { balloons: [banked(3, 0), banked(7, 1), burst(9, 2), banked(20, 2)] },
        'colours',
      ),
    ).toBe(30);
  });

  it('accepts what a run can produce and refuses what it cannot', () => {
    expect(problems([banked(7), burst(1), burst(32), banked(31)])).toEqual([]);
    expect(problems([banked(7, 0), burst(8, 0), banked(15, 1), burst(16, 1)], 'colours')).toEqual(
      [],
    );
    expect(problems([banked(0)])).toEqual(['balloon 1 has no pumps']);
    expect(problems([burst(0)])).toEqual(['balloon 1 has no pumps']);
    expect(problems([banked(32)])).toEqual([
      'balloon 1 survived 32 pumps, which none of its kind can',
    ]);
    expect(problems([banked(5, 1)])).toEqual(['balloon 1 is of a kind this mode does not have']);
    // In three kinds, the kind is the range's index: an 8-range balloon cannot survive 8 pumps.
    expect(problems([banked(8, 0)], 'colours')).toHaveLength(1);
    expect(problems([burst(9, 0)], 'colours')).toHaveLength(1);
    expect(problems(Array.from({ length: 21 }, () => banked(3)))).toEqual([
      '21 balloons, more than the 20 a run has',
    ]);
    expect(
      problems(
        Array.from({ length: 9 }, () => banked(3, 1)),
        'colours',
      ),
    ).toEqual(['more than 8 balloons of one kind']);
    expect(
      problems(
        Array.from({ length: 24 }, (_, i) => banked(3, i % 3)),
        'colours',
      ),
    ).toEqual([]);
  });

  it('bounds what a result may hold', () => {
    const ok = (result: unknown) => balloon.result.safeParse(result).success;
    expect(ok({ balloons: [banked(4)] })).toBe(true);
    expect(ok({ balloons: [] })).toBe(false);
    expect(ok({ balloons: [{ kind: 3, pumps: 1, burst: false }] })).toBe(false);
    expect(ok({ balloons: [{ kind: 0, pumps: 33, burst: true }] })).toBe(false);
    expect(ok({ balloons: [{ kind: 0, pumps: 1.5, burst: false }] })).toBe(false);
    expect(ok({ balloons: [{ kind: 0, pumps: 1 }] })).toBe(false);
    expect(ok({ balloons: Array.from({ length: 25 }, () => banked(1)) })).toBe(false);
  });
});
