import { describe, expect, it } from 'vitest';
import { bestsOfGame, minigameBests } from '../src/minigame/bests';

const at = (s: number) => new Date(Date.UTC(2026, 0, 1, 0, 0, s));

describe('assessment game bests', () => {
  it('keeps the highest score per game and mode, the earliest on a tie, in the game’s mode order', () => {
    const bests = minigameBests([
      { game: 'digit-span', mode: 'sorted', score: 4, finishedAt: at(1) },
      { game: 'digit-span', mode: 'forward', score: 7, finishedAt: at(2) },
      { game: 'digit-span', mode: 'forward', score: 9, finishedAt: at(5) },
      { game: 'digit-span', mode: 'forward', score: 9, finishedAt: at(3) },
      { game: 'digit-span', mode: 'forward', score: 9, finishedAt: at(4) },
      { game: 'digit-span', mode: 'reverse', score: 0, finishedAt: at(6) },
      // A mode the game no longer has, and a game that is not one: neither is a best.
      { game: 'digit-span', mode: 'sideways', score: 50, finishedAt: at(7) },
      { game: 'chess', mode: 'forward', score: 50, finishedAt: at(8) },
    ]);
    expect(bests).toEqual([
      { game: 'digit-span', mode: 'forward', score: 9, finishedAt: at(3).toISOString() },
      { game: 'digit-span', mode: 'reverse', score: 0, finishedAt: at(6).toISOString() },
      { game: 'digit-span', mode: 'sorted', score: 4, finishedAt: at(1).toISOString() },
    ]);
    expect(bestsOfGame(bests, 'digit-span')).toEqual(bests);
    expect(bestsOfGame(bests, 'tower')).toEqual([]);
    expect(minigameBests([])).toEqual([]);
  });

  it('keeps a negative score as a best when it is all there is', () => {
    expect(
      minigameBests([
        { game: 'digit-span', mode: 'forward', score: -3, finishedAt: at(1) },
        { game: 'digit-span', mode: 'forward', score: -1, finishedAt: at(2) },
      ]).map((b) => b.score),
    ).toEqual([-1]);
  });
});
