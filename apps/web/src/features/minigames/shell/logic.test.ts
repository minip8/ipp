import {
  digitSpan,
  type MinigameBest,
  type MinigameHistory,
  type MinigameRun,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import {
  bestFor,
  COUNTDOWN_MS,
  countdownDigit,
  holdsBest,
  rememberedMode,
  seedFor,
  topBest,
  withMode,
  withoutRun,
} from './logic';

const at = '2026-01-01T10:00:00.000Z';
const run = (over: Partial<MinigameRun> = {}): MinigameRun => ({
  id: '11111111-1111-4111-8111-111111111111',
  game: 'digit-span',
  mode: 'forward',
  score: 6,
  result: {},
  elapsedMs: 60_000,
  finishedAt: at,
  ...over,
});
const best = (over: Partial<MinigameBest> = {}): MinigameBest => ({
  game: 'digit-span',
  mode: 'forward',
  score: 6,
  finishedAt: at,
  ...over,
});

describe('modes', () => {
  it('remembers a mode per game, falling back to the first for anything else', () => {
    expect(rememberedMode(digitSpan, { 'digit-span': 'reverse' })).toBe('reverse');
    expect(rememberedMode(digitSpan, { 'digit-span': 'sideways' })).toBe('forward');
    expect(rememberedMode(digitSpan, { tower: 'reverse' })).toBe('forward');
    for (const junk of [null, 'x', 3, []]) expect(rememberedMode(digitSpan, junk)).toBe('forward');
  });

  it('sets one game and keeps the others', () => {
    expect(withMode({ tower: 'tall', junk: 3 }, 'digit-span', 'sorted')).toEqual({
      tower: 'tall',
      'digit-span': 'sorted',
    });
    expect(withMode(null, 'digit-span', 'sorted')).toEqual({ 'digit-span': 'sorted' });
  });
});

describe('seeds and the countdown', () => {
  it('counts up from a seed in the URL and draws one otherwise', () => {
    expect(seedFor(7, 0, () => 99)).toBe(7);
    expect(seedFor(7, 2, () => 99)).toBe(9);
    expect(seedFor(0xffffffff, 1, () => 99)).toBe(0);
    expect(seedFor(null, 3, () => 99)).toBe(99);
  });

  it('shows 3, 2, 1 and then nothing', () => {
    expect(countdownDigit(-5)).toBe(3);
    expect(countdownDigit(0)).toBe(3);
    expect(countdownDigit(999)).toBe(3);
    expect(countdownDigit(1000)).toBe(2);
    expect(countdownDigit(2999)).toBe(1);
    expect(countdownDigit(COUNTDOWN_MS)).toBeNull();
  });
});

describe('bests', () => {
  const bests = [best(), best({ mode: 'reverse', score: 8 }), best({ game: 'tower', score: 30 })];

  it('finds the best of a mode and the top best of a game', () => {
    expect(bestFor(bests, 'digit-span', 'reverse')?.score).toBe(8);
    expect(bestFor(bests, 'digit-span', 'sorted')).toBeNull();
    expect(topBest(bests, 'digit-span')?.mode).toBe('reverse');
    expect(topBest(bests, 'balloon')).toBeNull();
  });

  it('knows the run a best points at', () => {
    expect(holdsBest(run(), bests)).toBe(true);
    expect(holdsBest(run({ score: 5 }), bests)).toBe(false);
    expect(holdsBest(run({ finishedAt: '2026-01-02T10:00:00.000Z' }), bests)).toBe(false);
    expect(holdsBest(run({ mode: 'sorted' }), bests)).toBe(false);
  });

  it('drops a run from a history that has it', () => {
    const h: MinigameHistory = { game: 'digit-span', runs: [run()], bests, totalRuns: 4 };
    expect(withoutRun(h, run().id)).toEqual({ ...h, runs: [], totalRuns: 3 });
    expect(withoutRun(h, 'other')).toBe(h);
    expect(withoutRun(undefined, 'x')).toBeUndefined();
  });
});
