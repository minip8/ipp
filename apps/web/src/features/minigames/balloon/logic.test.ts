import { balloon, balloonRanges } from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  adviceOf,
  BANK_MS,
  BURST_MS,
  balloonKinds,
  balloonLooks,
  bankedOf,
  burstPointAt,
  initRun,
  type KindReview,
  kindSentence,
  type RunAction,
  type RunState,
  rangeOf,
  resultOf,
  reviewOf,
  runReducer,
} from './logic';

const play = (s: RunState, ...actions: RunAction[]) => actions.reduce(runReducer, s);
const tick = (now: number): RunAction => ({ type: 'tick', now });
const pumps = (k: number, now = 0): RunAction[] =>
  Array.from({ length: k }, () => ({ type: 'pump', now }));

const started = (mode: string, seed: number) =>
  runReducer(initRun(mode, seed, 0), tick(COUNTDOWN_MS));

/** Play a whole run, aiming to stop each balloon at `target(n, index)` pumps. */
function runThrough(mode: string, seed: number, target: (n: number, i: number) => number) {
  let s = started(mode, seed);
  let now = COUNTDOWN_MS;
  const shown: number[] = [];
  for (let i = 0; s.phase !== 'over' && i < 100; i++) {
    expect(s.phase).toBe('pumping');
    expect(s.index).toBe(i);
    const goal = target(rangeOf(s), i);
    while (s.phase === 'pumping' && s.pumps < goal) s = runReducer(s, { type: 'pump', now });
    if (s.phase === 'pumping') {
      s = runReducer(s, { type: 'bank', now });
      expect(s.phase).toBe('banked');
      now += BANK_MS;
    } else {
      expect(s.phase).toBe('burst');
      now += BURST_MS;
    }
    shown.push(bankedOf(s));
    s = runReducer(s, tick(now));
  }
  return { s, shown };
}

describe('balloons', () => {
  it('burst at a point in 1..N, from the seed and index, roughly uniform', () => {
    for (const n of [8, 16, 32]) {
      const counts = new Array(n + 1).fill(0);
      for (let seed = 0; seed < 400; seed++)
        for (let i = 0; i < 24; i++) {
          const p = burstPointAt(seed, i, n);
          expect(p).toBeGreaterThanOrEqual(1);
          expect(p).toBeLessThanOrEqual(n);
          expect(burstPointAt(seed, i, n)).toBe(p);
          counts[p]++;
        }
      const expected = (400 * 24) / n;
      for (let p = 1; p <= n; p++) {
        expect(counts[p]).toBeGreaterThan(expected * 0.75);
        expect(counts[p]).toBeLessThan(expected * 1.25);
      }
    }
  });

  it('are eight of each kind in three kinds, one kind in one kind, and looks are a permutation', () => {
    for (let seed = 0; seed < 300; seed++) {
      const kinds = balloonKinds('colours', seed);
      expect(kinds).toHaveLength(24);
      for (const k of [0, 1, 2]) expect(kinds.filter((x) => x === k)).toHaveLength(8);
      expect(balloonKinds('colours', seed)).toEqual(kinds);
      expect([...balloonLooks('colours', seed)].sort()).toEqual([0, 1, 2]);
      expect(balloonKinds('classic', seed)).toEqual(new Array(20).fill(0));
    }
    expect(balloonKinds('colours', 1)).not.toEqual(balloonKinds('colours', 2));
    const looks = new Set(Array.from({ length: 50 }, (_, s) => balloonLooks('colours', s).join()));
    expect(looks.size).toBe(6);
  });
});

describe('the run', () => {
  it('counts down and starts the first balloon at the end of the countdown', () => {
    let s = initRun('classic', 4, 0);
    expect(play(s, ...pumps(3))).toBe(s);
    s = runReducer(s, tick(1500));
    expect(s.frame).toBe(2);
    expect(runReducer(s, tick(1600))).toBe(s);
    s = runReducer(s, tick(COUNTDOWN_MS + 70));
    expect([s.phase, s.phaseAt, s.index, s.pumps]).toEqual(['pumping', COUNTDOWN_MS, 0, 0]);
    expect(runReducer(s, tick(99_999))).toBe(s);
  });

  it('banks after k pumps, and Bank does nothing before the first pump', () => {
    const seed = Array.from({ length: 100 }, (_, i) => i).find(
      (x) => burstPointAt(x, 0, 32) > 5,
    ) as number;
    let s = started('classic', seed);
    expect(runReducer(s, { type: 'bank', now: 1 })).toBe(s);
    s = play(s, ...pumps(5), { type: 'bank', now: 5000 });
    expect(s.phase).toBe('banked');
    expect(s.balloons).toEqual([{ kind: 0, pumps: 5, burst: false }]);
    expect(bankedOf(s)).toBe(5);
    // Pumps and banks during the pause are ignored.
    expect(play(s, ...pumps(3), { type: 'bank', now: 5100 })).toBe(s);
    expect(runReducer(s, tick(5000 + BANK_MS - 1))).toBe(s);
    s = runReducer(s, tick(5000 + BANK_MS + 40));
    expect([s.phase, s.index, s.pumps, s.phaseAt]).toEqual(['pumping', 1, 0, 5000 + BANK_MS]);
  });

  it('bursts on the pump that reaches the burst point and loses the balloon', () => {
    const seed = 11;
    const point = burstPointAt(seed, 0, 32);
    let s = started('classic', seed);
    s = play(s, ...pumps(point - 1));
    expect([s.phase, s.pumps]).toEqual(['pumping', point - 1]);
    s = runReducer(s, { type: 'pump', now: 7000 });
    expect(s.phase).toBe('burst');
    expect(s.balloons).toEqual([{ kind: 0, pumps: point, burst: true }]);
    expect(bankedOf(s)).toBe(0);
    expect(play(s, ...pumps(2), { type: 'bank', now: 7001 })).toBe(s);
    expect(runReducer(s, tick(7000 + BURST_MS - 1))).toBe(s);
    s = runReducer(s, tick(7000 + BURST_MS));
    expect([s.phase, s.index]).toEqual(['pumping', 1]);
  });

  it('plays whole runs whose results the contract accepts and scores as shown', () => {
    for (const mode of ['classic', 'colours']) {
      for (let seed = 0; seed < 200; seed++) {
        const { s, shown } = runThrough(mode, seed, (n, i) => (i % 3 === 0 ? n : n / 2));
        expect(s.phase).toBe('over');
        const result = resultOf(s);
        expect(result?.balloons).toHaveLength(mode === 'classic' ? 20 : 24);
        expect(result?.balloons.map((b) => b.kind)).toEqual(balloonKinds(mode, seed));
        // Every third aimed at the whole range, so it burst.
        result?.balloons.forEach((b, i) => {
          if (i % 3 === 0) expect(b.burst).toBe(true);
          const n = balloonRanges(mode)[b.kind] as number;
          expect(b.burst).toBe(burstPointAt(seed, i, n) <= (i % 3 === 0 ? n : n / 2));
        });
        expect(balloon.result.safeParse(result).success).toBe(true);
        expect(balloon.check?.(result as never, mode, 0)).toEqual([]);
        expect(balloon.score(result as never, mode)).toBe(shown.at(-1));
      }
    }
  });

  it('reports nothing when stopped before a balloon is finished, and drops the unfinished one', () => {
    let s = play(started('classic', 3), { type: 'pump', now: 0 }, { type: 'stop' });
    expect([s.phase, resultOf(s)]).toEqual(['over', null]);
    expect(runReducer(s, tick(99_999))).toBe(s);
    expect(resultOf(runReducer(initRun('classic', 3, 0), { type: 'stop' }))).toBeNull();

    const seed = Array.from({ length: 100 }, (_, i) => i).find(
      (x) => burstPointAt(x, 0, 32) > 2 && burstPointAt(x, 1, 32) > 4,
    ) as number;
    s = play(started('classic', seed), ...pumps(2), { type: 'bank', now: 0 }, tick(BANK_MS));
    s = play(s, ...pumps(4), { type: 'stop' });
    const result = resultOf(s);
    expect(result).toEqual({ balloons: [{ kind: 0, pumps: 2, burst: false }] });
    expect(balloon.check?.(result as never, 'classic', 0)).toEqual([]);
  });
});

describe('the review', () => {
  it('works out the numbers of a worked example', () => {
    // Classic: banked 8, 10, burst at 5, then banked 6 after it, burst 20, banked 12 after it.
    const result = {
      balloons: [
        { kind: 0, pumps: 8, burst: false },
        { kind: 0, pumps: 10, burst: false },
        { kind: 0, pumps: 5, burst: true },
        { kind: 0, pumps: 6, burst: false },
        { kind: 0, pumps: 20, burst: true },
        { kind: 0, pumps: 4, burst: false },
      ],
    };
    const rv = reviewOf(result, 'classic');
    expect(rv.points).toBe(28);
    expect(rv.burst).toBe(2);
    expect(rv.average).toBe(7);
    expect(rv.bestExpected).toBe(48);
    expect(rv.share).toBeCloseTo(28 / 48);
    expect(rv.kinds).toHaveLength(1);
    expect(rv.kinds[0]).toMatchObject({ n: 32, best: 16, bestExpected: 8, banked: 4, burst: 2 });
    expect(rv.kinds[0]?.averageExpected).toBeCloseTo((7 * 25) / 32);
    // After a burst: 6 and 4 (of 16); after a bank: 10 (one only, so not enough).
    expect(rv.afterBurst).toBeCloseTo(5 / 16);
    expect(rv.afterBank).toBeNull();
    expect(kindSentence({ ...(rv.kinds[0] as KindReview), average: 9, averageExpected: 0 })).toBe(
      'You banked at about 9 pumps on average. Stopping at 16 earns 8 points a balloon on average; stopping at 9 earns about 6.5.',
    );
    const advice = adviceOf(rv, 'classic');
    expect(advice[0]).toMatch(/well short of half/);
    expect(advice.at(-1)).toMatch(/noisy/);
  });

  it('notices pumping less after a burst, pumping past half, and kinds told apart', () => {
    const b = (kind: number, pumps: number, burst = false) => ({ kind, pumps, burst });
    const rv = reviewOf(
      {
        balloons: [
          b(2, 26),
          b(2, 26),
          b(2, 26),
          b(2, 30, true),
          b(2, 13),
          b(2, 30, true),
          b(2, 13),
        ],
      },
      'colours',
    );
    expect(rv.afterBank).toBeCloseTo(26 / 16);
    expect(rv.afterBurst).toBeCloseTo(13 / 16);
    const advice = adviceOf(rv, 'colours').join(' ');
    expect(advice).toMatch(/50% less/);
    expect(advice).toMatch(/past half/);
    expect(rv.toldApart).toBeNull();
    const apart = reviewOf({ balloons: [b(0, 4), b(1, 8), b(2, 16)] }, 'colours');
    expect(apart.toldApart).toBe(true);
    expect(apart.share).toBe(28 / 14);
    expect(adviceOf(apart, 'colours').join(' ')).toMatch(/told the three kinds apart/);
    const same = reviewOf({ balloons: [b(0, 6), b(1, 6), b(2, 6)] }, 'colours');
    expect(same.toldApart).toBe(false);
  });
});
