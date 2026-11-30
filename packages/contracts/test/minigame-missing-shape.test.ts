import { describe, expect, it } from 'vitest';
import {
  MINIGAME_GRACE_MS,
  MISSING_SHAPE_GAP_MS,
  MISSING_SHAPE_MAX_ITEMS,
  type MissingShapeItem,
  type MissingShapeResult,
  missingShape,
  missingShapeAnswer,
  missingShapeIsValid,
  missingShapeMark,
  missingShapeOptions,
  RecordMinigameRunRequest,
} from '../src';

/**
 * A 4 × 4 grid whose marked cell (0) sees 1 and 2 in its row and 3 in its column: it must be 0.
 * The rest of the grid is far from settled, which does not matter.
 */
const DIRECT = '.12.....3.......';
/** The marked cell (0) sees 1 and 2, so 0 or 3; cell 3 sees 1, 2 and a 0 below it, so is 3. */
const ONE_STEP = '.12....0........';
/** Too little given: the marked cell (0) could be 0, 2 or 3. */
const OPEN = '.1..............';

const item = (givens: string, given: number | null, ms = 3000, cell = 0): MissingShapeItem => ({
  givens,
  cell,
  given,
  ms,
});
const run = (items: MissingShapeItem[], ended: MissingShapeResult['ended'] = 'time') => ({
  items,
  ended,
});
const problems = (r: MissingShapeResult, mode = 'grid-4', elapsedMs = 200_000) =>
  missingShape.check?.(r, mode, elapsedMs) ?? [];

/** A 5 × 5 grid with a forced marked cell: row 0 is 0 1 2 3 and the cell at its end. */
const FIVE = `0123.${'.'.repeat(20)}`;

describe('missing shape', () => {
  it('solves for every shape the marked cell could hold', () => {
    expect(missingShapeOptions(DIRECT, 4, 0)).toEqual([0]);
    expect(missingShapeOptions(ONE_STEP, 4, 0)).toEqual([0]);
    expect(missingShapeOptions(OPEN, 4, 0)).toEqual([0, 2, 3]);
    expect(missingShapeOptions(FIVE, 5, 4)).toEqual([4]);
    // A given cell, or a grid that repeats a shape, has none.
    expect(missingShapeOptions(DIRECT, 4, 1)).toEqual([]);
    expect(missingShapeOptions('11..............', 4, 2)).toEqual([]);
    // Row 0 leaves 0 or 3 in cell 0, but each is in column 0 already: no completion at all.
    expect(missingShapeOptions('.12.0...3.......', 4, 0)).toEqual([]);
    // The givens allow 0 and 3 in cell 0 by its lines alone, yet only 0 completes: cell 3 has to
    // be 3 (its column holds the 0), so the solver sees past the row and column.
    expect(missingShapeAnswer({ givens: ONE_STEP, cell: 0 }, 4)).toBe(0);
    expect(missingShapeAnswer({ givens: OPEN, cell: 0 }, 4)).toBeNull();
  });

  it('checks a grid for repeats', () => {
    expect(missingShapeIsValid(DIRECT, 4)).toBe(true);
    expect(missingShapeIsValid('1...1...........', 4)).toBe(false);
    expect(missingShapeIsValid('4...............', 4)).toBe(false);
    expect(missingShapeIsValid(DIRECT, 5)).toBe(false);
  });

  it('marks against the solved answer and scores right less wrong', () => {
    expect(missingShapeMark(item(DIRECT, 0), 4)).toBe('right');
    expect(missingShapeMark(item(DIRECT, 3), 4)).toBe('wrong');
    expect(missingShapeMark(item(DIRECT, null), 4)).toBe('skipped');
    const r = run([
      item(DIRECT, 0),
      item(ONE_STEP, 0),
      item(DIRECT, 2, 3000, 0),
      item(DIRECT, null),
    ]);
    expect(missingShape.score(r, 'grid-4')).toBe(1);
    expect(missingShape.score(run([item(DIRECT, 1), item(ONE_STEP, 3)]), 'grid-4')).toBe(-2);
    expect(missingShape.score(run([item(FIVE, 4, 1000, 4)]), 'grid-5')).toBe(1);
  });

  it('accepts runs the game produces', () => {
    expect(problems(run([item(DIRECT, 0), item(ONE_STEP, 3)]))).toEqual([]);
    expect(problems(run([item(FIVE, null, 1000, 4)], 'stopped'), 'grid-5')).toEqual([]);
  });

  it('refuses grids that do not force their cell, the wrong size, repeats and too much time', () => {
    expect(problems(run([item(OPEN, 0)]))).toEqual([
      'grid 1 does not force one shape in its marked cell',
    ]);
    expect(problems(run([item(DIRECT, 0, 3000, 1)]))).toEqual([
      'grid 1 does not force one shape in its marked cell',
    ]);
    expect(problems(run([item('11..............', 0, 3000, 2)]))).toEqual([
      'grid 1 repeats a shape in a row or column',
    ]);
    expect(problems(run([item(FIVE, 4, 1000, 4)]))).toEqual(['grid 1 is not 4 × 4']);
    expect(problems(run([item(DIRECT, 0)]), 'grid-5')).toEqual(['grid 1 is not 5 × 5']);
    expect(problems(run([item(DIRECT, 0), item(DIRECT, 0)]))).toEqual([
      'grid 2 is an earlier grid again',
    ]);
    expect(problems(run([item(DIRECT, 0, 180_000), item(ONE_STEP, 0, 6_000)]))).toEqual([
      'more time spent than the clock',
    ]);
    expect(problems(run([item(DIRECT, 0, 20_000)]), 'grid-4', 10_000)).toEqual([
      'the grids take longer than the run lasted',
    ]);
    expect(problems(run([item(DIRECT, 0)], 'done'))).toEqual([
      'the run ended on its last grid after 1',
    ]);
    expect(problems(run([item(DIRECT, 0)]), 'grid-9')).toEqual(['no mode grid-9']);
    // The pause after each answer counts: at the clock's edge, one more grid is too many.
    const clock = 3 * 60_000;
    const ms = Math.floor((clock + MINIGAME_GRACE_MS - MISSING_SHAPE_GAP_MS) / 2);
    expect(problems(run([item(DIRECT, 0, ms), item(ONE_STEP, 0, ms)]), 'grid-4', 1e9)).toEqual([]);
    expect(
      problems(run([item(DIRECT, 0, ms), item(ONE_STEP, 0, ms + 1)]), 'grid-4', 1e9),
    ).not.toEqual([]);
  });

  it('bounds what a result may hold', () => {
    const ok = (result: unknown) => missingShape.result.safeParse(result).success;
    expect(ok(run([item(DIRECT, 0)]))).toBe(true);
    expect(ok(run([]))).toBe(false);
    expect(ok(run([item('.12', 0)]))).toBe(false);
    expect(ok(run([item(`${DIRECT}.`, 0)]))).toBe(false);
    expect(ok(run([item(DIRECT.replace('1', 'x'), 0)]))).toBe(false);
    expect(ok(run([item(DIRECT, 5)]))).toBe(false);
    expect(ok(run([item(DIRECT, 0.5)]))).toBe(false);
    expect(ok(run([item(DIRECT, 0, -1)]))).toBe(false);
    expect(ok(run([item(DIRECT, 0, 3000, 25)]))).toBe(false);
    expect(ok({ items: [item(DIRECT, 0)], ended: 'later' })).toBe(false);
    const many = Array.from({ length: MISSING_SHAPE_MAX_ITEMS + 1 }, () => item(DIRECT, 0));
    expect(ok(run(many))).toBe(false);
  });

  it('is recorded through the run request', () => {
    const parsed = RecordMinigameRunRequest.safeParse({
      game: 'missing-shape',
      mode: 'grid-4',
      result: run([item(DIRECT, 0), item(ONE_STEP, 1)]),
      elapsedMs: 60_000,
    });
    expect(parsed.success).toBe(true);
    const refused = RecordMinigameRunRequest.safeParse({
      game: 'missing-shape',
      mode: 'grid-4',
      result: run([item(OPEN, 0)]),
      elapsedMs: 60_000,
    });
    expect(refused.success).toBe(false);
  });
});
