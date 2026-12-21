import { balloon, balloonRanges } from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  BANK_MS,
  BURST_MS,
  balloonKinds,
  bankedOf,
  burstPointAt,
  initRun,
  type RunAction,
  rangeOf,
  resultOf,
  runReducer,
} from './logic';

const tick = (now: number): RunAction => ({ type: 'tick', now });

const started = (mode: string, seed: number) =>
  runReducer(initRun(mode, seed, 0), tick(COUNTDOWN_MS));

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

describe('the run', () => {
  it('plays whole runs whose results the contract accepts and scores as shown', () => {
    for (const mode of ['classic', 'colours']) {
      for (let seed = 0; seed < 200; seed++) {
        const { s, shown } = runThrough(mode, seed, (n, i) => (i % 3 === 0 ? n : n / 2));
        expect(s.phase).toBe('over');
        const result = resultOf(s);
        expect(result?.balloons).toHaveLength(mode === 'classic' ? 20 : 24);
        expect(result?.balloons.map((b) => b.kind)).toEqual(balloonKinds(mode, seed));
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
});
