import { describe, expect, it } from 'vitest';
import {
  GRID_MEMORY_MAX,
  GRID_MEMORY_START,
  type GridMemoryRound,
  gridMemory,
  gridMemoryDecoyCount,
  gridMemoryNextSize,
  gridMemoryRecalled,
  gridMemorySide,
  gridMemorySpanOf,
  gridMemoryTapOk,
} from '../src';

/** A round of `size` cells on its right grid, targets 0..size-1 (in order). */
const round = (size: number, taps: 'hit' | 'miss' | number[] = 'hit', decoys: number[] = []) => {
  const targets = Array.from({ length: size }, (_, i) => i);
  const r: GridMemoryRound = {
    side: gridMemorySide(size),
    targets,
    decoys,
    taps: taps === 'hit' ? [...targets] : taps === 'miss' ? [] : taps,
  };
  return r;
};
const problems = (rounds: GridMemoryRound[], mode = 'pattern') =>
  gridMemory.check?.({ rounds }, mode, 0) ?? [];

describe('grid memory', () => {
  it('sizes the grid and the decoys by the number of cells', () => {
    expect([3, 5, 6, 9, 10, 16].map(gridMemorySide)).toEqual([4, 4, 5, 5, 6, 6]);
    expect([3, 4, 5, 8, 9, 16].map(gridMemoryDecoyCount)).toEqual([0, 0, 2, 2, 3, 4]);
  });

  it('marks a tap and a round: any order in pattern, the order shown in sequence', () => {
    const r = { targets: [5, 2, 9] };
    expect(gridMemoryTapOk(r, [], 9, 'pattern')).toBe(true);
    expect(gridMemoryTapOk(r, [9], 9, 'pattern')).toBe(false);
    expect(gridMemoryTapOk(r, [], 9, 'sequence')).toBe(false);
    expect(gridMemoryTapOk(r, [5], 2, 'sequence')).toBe(true);
    const shuffled: GridMemoryRound = { side: 4, targets: [5, 2, 9], decoys: [], taps: [9, 5, 2] };
    expect(gridMemoryRecalled(shuffled, 'pattern')).toBe(true);
    expect(gridMemoryRecalled(shuffled, 'sequence')).toBe(false);
    expect(gridMemoryRecalled({ ...shuffled, taps: [5, 2, 9] }, 'sequence')).toBe(true);
    expect(gridMemoryRecalled({ ...shuffled, taps: [5, 2] }, 'pattern')).toBe(false);
    expect(gridMemoryRecalled({ ...shuffled, taps: [5, 2, 1] }, 'pattern')).toBe(false);
  });

  it('walks the staircase: up on a recall, a second try on a miss, over on a second miss', () => {
    expect(gridMemoryNextSize([], 'pattern')).toBe(GRID_MEMORY_START);
    expect(gridMemoryNextSize([round(3)], 'pattern')).toBe(4);
    expect(gridMemoryNextSize([round(3), round(4, 'miss')], 'pattern')).toBe(4);
    expect(gridMemoryNextSize([round(3), round(4, 'miss'), round(4)], 'pattern')).toBe(5);
    expect(
      gridMemoryNextSize([round(3), round(4, 'miss'), round(4, [0, 9])], 'pattern'),
    ).toBeNull();
    expect(gridMemoryNextSize([round(GRID_MEMORY_MAX)], 'sequence')).toBeNull();
    // What counts as a recall depends on the mode.
    expect(gridMemoryNextSize([round(3, [2, 1, 0])], 'pattern')).toBe(4);
    expect(gridMemoryNextSize([round(3, [2, 1, 0])], 'sequence')).toBe(3);
  });

  it('scores the most cells recalled', () => {
    expect(gridMemorySpanOf({ rounds: [round(3, 'miss'), round(3, 'miss')] }, 'pattern')).toBe(0);
    expect(
      gridMemory.score(
        { rounds: [round(3), round(4), round(5, 'miss'), round(5, [0, 1])] },
        'sequence',
      ),
    ).toBe(4);
    expect(gridMemory.score({ rounds: [round(3, [1, 0, 2])] }, 'pattern')).toBe(3);
  });

  it('accepts only rounds the staircase leads to, on the right grid', () => {
    expect(problems([round(3), round(4, [0, 1]), round(4), round(5, [], [10, 11])])).toEqual([]);
    expect(problems([round(4)])).toEqual(['round 1 has 4 cells, not 3']);
    expect(problems([round(3), round(3)])).toEqual(['round 2 has 3 cells, not 4']);
    expect(problems([round(3, 'miss'), round(3, 'miss'), round(3)])).toEqual([
      'round 3 comes after the run ended',
    ]);
    expect(problems([{ ...round(3), side: 5 }])).toEqual(['round 1 is on a 5×5 grid']);
    expect(problems([round(3, [0, 16])])).toEqual(['round 1 has a cell off the grid']);
    expect(problems([{ ...round(3), targets: [1, 1, 2] }])[0]).toMatch(/repeats a target/);
  });

  it('refuses decoys in sequence, below five cells, on targets, or of the wrong count', () => {
    const upTo5 = [round(3), round(4)];
    expect(problems([...upTo5, round(5, 'hit', [9, 10])], 'pattern')).toEqual([]);
    expect(problems([...upTo5, round(5, 'hit', [9, 10])], 'sequence')).toEqual([
      'round 3 cannot have 2 decoys',
    ]);
    expect(problems([round(3, 'hit', [9])])).toEqual(['round 1 cannot have 1 decoys']);
    expect(problems([...upTo5, round(5, 'hit', [9])])).toEqual(['round 3 cannot have 1 decoys']);
    expect(problems([...upTo5, round(5, 'hit', [4, 10])])).toEqual([
      'round 3 has a decoy twice or on a target',
    ]);
  });

  it('refuses taps that could not happen: twice on a cell, after a wrong one, too many', () => {
    expect(problems([round(3, [0, 0])])).toEqual(['round 1 has a cell tapped twice']);
    expect(problems([round(3, [9, 0])])).toEqual(['round 1 goes on after a wrong tap']);
    expect(problems([round(3, [1, 0])], 'sequence')).toEqual(['round 1 goes on after a wrong tap']);
    expect(problems([round(3, [0, 1, 2, 3])])[0]).toMatch(/more taps than targets/);
  });

  it('bounds what a result may hold', () => {
    const ok = (result: unknown) => gridMemory.result.safeParse(result).success;
    expect(ok({ rounds: [round(3)] })).toBe(true);
    expect(ok({ rounds: [] })).toBe(false);
    expect(ok({ rounds: [round(2)] })).toBe(false);
    expect(ok({ rounds: [round(17)] })).toBe(false);
    expect(ok({ rounds: [{ ...round(3), side: 7 }] })).toBe(false);
    expect(ok({ rounds: [round(3, [36])] })).toBe(false);
    expect(ok({ rounds: [round(3, [1.5])] })).toBe(false);
    expect(ok({ rounds: [round(5, 'hit', [6, 7, 8, 9, 10])] })).toBe(false);
    expect(ok({ rounds: Array.from({ length: 29 }, () => round(3, 'miss')) })).toBe(false);
  });
});
