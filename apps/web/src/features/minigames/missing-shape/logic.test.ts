import {
  MISSING_SHAPE_GAP_MS,
  MISSING_SHAPE_MAX_ITEMS,
  MISSING_SHAPE_MODES,
  type MissingShapeResult,
  missingShape,
  missingShapeAnswer,
  missingShapeCells,
  missingShapeGivens,
  missingShapeIsValid,
  missingShapeOptions,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import { Rng } from '../shell/rng';
import {
  explain,
  gridAt,
  gridKey,
  initRun,
  lastMark,
  latinSquare,
  levelAt,
  type RunAction,
  type RunState,
  remainingMs,
  resultOf,
  reviewRun,
  runReducer,
  scoreOf,
} from './logic';

const MODES = Object.keys(MISSING_SHAPE_MODES) as (keyof typeof MISSING_SHAPE_MODES)[];
const tick = (now: number): RunAction => ({ type: 'tick', now });
const pick = (shape: number, now: number): RunAction => ({ type: 'pick', shape, now });
const started = (mode: string, seed: number) =>
  runReducer(initRun(mode, seed, 0), tick(COUNTDOWN_MS));

/** A grid from rows of digits and dots. */
const cellsOf = (rows: string[]) => missingShapeCells(rows.join(''), rows.length);

describe('the deduction', () => {
  it('finds a cell direct from its row and column', () => {
    // The marked cell (row 1, column 1) sees 1 and 2 in its row and 3 in its column: it is 0.
    const cells = cellsOf(['.12.', '....', '3...', '....']);
    const e = explain(cells, 4, 0);
    expect(e?.answer).toBe(0);
    expect(e?.steps).toEqual([]);
    expect(e?.target.ruledOut).toEqual([
      { shape: 1, by: 1, given: true },
      { shape: 2, by: 2, given: true },
      { shape: 3, by: 8, given: true },
    ]);
  });

  it('works out another cell first when the row and column leave two', () => {
    // The marked cell (0) sees 1 and 2: 0 or 3. Cell 3 of its row sees 1, 2 and, in its
    // column, 0: it is 3, which leaves 0 for the marked cell.
    const cells = cellsOf(['.12.', '...0', '....', '....']);
    expect(missingShapeOptions(missingShapeGivens(cells), 4, 0)).toEqual([0]);
    const e = explain(cells, 4, 0);
    expect(e?.answer).toBe(0);
    expect(e?.steps.map((s) => [s.cell, s.value])).toEqual([[3, 3]]);
    expect(e?.target.ruledOut.find((r) => r.shape === 3)).toEqual({
      shape: 3,
      by: 3,
      given: false,
    });
    // Not forced at all: no explanation.
    expect(explain(cellsOf(['.1..', '....', '....', '....']), 4, 0)).toBeNull();
    // A given cell has none either.
    expect(explain(cells, 4, 1)).toBeNull();
  });
});

describe('the grids', () => {
  it('fills complete grids with no shape twice in a row or column', () => {
    const problems: string[] = [];
    for (const side of [4, 5])
      for (let seed = 0; seed < 200; seed++) {
        const g = latinSquare(new Rng(seed), side);
        if (g.includes(-1) || !missingShapeIsValid(missingShapeGivens(g), side))
          problems.push(`${side} ${seed}`);
      }
    expect(problems).toEqual([]);
  });

  it('forces the marked cell at the planned difficulty, in every mode over many seeds', () => {
    const problems: string[] = [];
    const fail = (what: string) => problems.length < 10 && problems.push(what);
    const answers = new Map<string, number[]>();
    const givens: Record<number, number[]> = { 4: [], 5: [] };
    for (const mode of MODES) {
      const side = MISSING_SHAPE_MODES[mode].side;
      const counts = new Array<number>(side).fill(0);
      for (let seed = 0; seed < 60; seed++)
        for (const index of [0, 3, 4, 9, 12, 20, 39]) {
          const g = gridAt(seed, mode, index);
          const at = `${mode} ${seed} #${index}`;
          if (g.cells[g.target] !== -1) fail(`${at}: the marked cell is given`);
          if (!missingShapeIsValid(g.givens, side)) fail(`${at}: not a valid grid`);
          // Uniqueness by solving, not by the deduction.
          const options = missingShapeOptions(g.givens, side, g.target);
          if (options.length !== 1 || options[0] !== g.answer)
            fail(`${at}: the marked cell may hold ${options.join(',')}`);
          const e = explain(g.cells, side, g.target);
          if (!e || e.answer !== g.answer) fail(`${at}: the deduction misses`);
          if (e?.steps.length !== levelAt(index) || g.level !== levelAt(index))
            fail(`${at}: difficulty ${e?.steps.length}, not ${levelAt(index)}`);
          // A direct grid's row and column rule out every other shape; a harder one's leave two
          // or more open.
          const open = e?.target.ruledOut.filter((r) => !r.given).length ?? 0;
          if ((levelAt(index) === 0) !== (open === 0)) fail(`${at}: ${open} left by the givens`);
          counts[g.answer] = (counts[g.answer] ?? 0) + 1;
          givens[side]?.push(g.cells.filter((v) => v >= 0).length);
        }
      answers.set(mode, counts);
    }
    expect(problems).toEqual([]);
    // Every shape is the answer about as often as another.
    for (const [mode, counts] of answers) {
      const total = counts.reduce((a, b) => a + b, 0);
      for (const c of counts) expect(c, mode).toBeGreaterThan(total / counts.length / 2);
    }
    // Enough givens that the filled cells do not point at the answer.
    const meanOf = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(meanOf(givens[4] ?? [])).toBeGreaterThan(5.5);
    expect(meanOf(givens[5] ?? [])).toBeGreaterThan(8);
  });

  it('is a function of the seed, the mode and the index, never repeating in a run', () => {
    expect(gridAt(7, 'grid-5', 13)).toEqual(gridAt(7, 'grid-5', 13));
    expect(gridKey(gridAt(7, 'grid-5', 13))).not.toBe(gridKey(gridAt(8, 'grid-5', 13)));
    const first = gridAt(7, 'grid-4', 2);
    const other = gridAt(7, 'grid-4', 2, new Set([gridKey(first)]));
    expect(gridKey(other)).not.toBe(gridKey(first));
  });

  it('is fast enough to draw at Start', () => {
    const t0 = performance.now();
    for (let i = 0; i < MISSING_SHAPE_MAX_ITEMS; i++) gridAt(99, 'grid-5', i);
    // A whole run's grids, though a run draws them one at a time.
    expect(performance.now() - t0).toBeLessThan(500);
  });
});

/** Answer the grid showing: right, wrong (the next shape round) or a skip. */
function answer(s: RunState, how: 'right' | 'wrong' | 'skip', now: number): RunState {
  const g = s.grid;
  if (!g) throw new Error('no grid');
  if (how === 'skip') return runReducer(s, { type: 'skip', now });
  return runReducer(s, pick(how === 'right' ? g.answer : (g.answer + 1) % g.side, now));
}

describe('the run', () => {
  it('counts down, then shows the first grid with the clock full', () => {
    let s = initRun('grid-4', 3, 0);
    expect([s.phase, s.frame]).toEqual(['countdown', 3]);
    expect(runReducer(s, pick(0, 100))).toBe(s);
    s = runReducer(s, tick(1500));
    expect(s.frame).toBe(2);
    s = runReducer(s, tick(COUNTDOWN_MS + 10));
    expect([s.phase, s.phaseAt, s.index, remainingMs(s)]).toEqual([
      'item',
      COUNTDOWN_MS,
      0,
      3 * 60_000,
    ]);
    expect(s.grid).toEqual(gridAt(3, 'grid-4', 0));
    expect(runReducer(s, tick(COUNTDOWN_MS + 100))).toBe(s);
    expect(remainingMs(runReducer(s, tick(COUNTDOWN_MS + 1000)))).toBe(3 * 60_000 - 1000);
  });

  it('marks, pauses on the answer, then moves on; keys in the pause do nothing', () => {
    let s = started('grid-5', 11);
    const g0 = s.grid;
    s = answer(s, 'right', COUNTDOWN_MS + 2400);
    expect([s.phase, scoreOf(s), lastMark(s)]).toEqual([
      'gap',
      1,
      { mark: 'right', answer: g0?.answer },
    ]);
    expect(s.items[0]).toEqual({
      givens: g0?.givens,
      cell: g0?.target,
      given: g0?.answer,
      ms: 2400,
    });
    expect(runReducer(s, pick(0, COUNTDOWN_MS + 2500))).toBe(s);
    s = runReducer(s, tick(COUNTDOWN_MS + 2400 + MISSING_SHAPE_GAP_MS));
    expect([s.phase, s.index]).toEqual(['item', 1]);
    s = answer(s, 'wrong', s.phaseAt + 1000);
    expect([scoreOf(s), lastMark(s)?.mark]).toEqual([0, 'wrong']);
    s = runReducer(s, tick(s.phaseAt + MISSING_SHAPE_GAP_MS));
    s = answer(s, 'skip', s.phaseAt + 500);
    expect([scoreOf(s), lastMark(s)?.mark, s.items[2]?.given]).toEqual([0, 'skipped', null]);
    expect(runReducer(s, { type: 'pick', shape: 5, now: 0 })).toBe(s);
  });

  it('plays whole runs to the clock in every mode, the result accepted and scored alike', () => {
    const problems: string[] = [];
    const fail = (what: string) => problems.length < 10 && problems.push(what);
    for (const mode of MODES)
      for (let seed = 0; seed < 12; seed++) {
        const at = `${mode} ${seed}`;
        let s = started(mode, seed);
        let now = COUNTDOWN_MS;
        let i = 0;
        while (s.phase !== 'over') {
          if (s.phase === 'item') {
            now += 3000 + ((seed * 7 + i) % 5) * 1000;
            s = answer(s, i % 6 === 5 ? 'wrong' : i % 9 === 8 ? 'skip' : 'right', now);
            i++;
          } else {
            now += 100;
            s = runReducer(s, tick(now));
          }
        }
        const result = resultOf(s) as MissingShapeResult;
        if (!missingShape.result.safeParse(result).success) fail(`${at}: refused by the schema`);
        const checked = missingShape.check?.(result, mode, now) ?? [];
        if (checked.length) fail(`${at}: ${checked.join('; ')}`);
        if (result.ended !== 'time') fail(`${at}: ended by ${result.ended}`);
        if (missingShape.score(result, mode) !== scoreOf(s)) fail(`${at}: score`);
        const keys = new Set(result.items.map((it) => `${it.givens}:${it.cell}`));
        if (keys.size !== result.items.length) fail(`${at}: a grid twice`);
        const review = reviewRun(result, mode);
        if (review.score !== scoreOf(s)) fail(`${at}: review score`);
        if (review.items.some((r) => r.level !== levelAt(r.index))) fail(`${at}: review levels`);
      }
    expect(problems).toEqual([]);
  });

  it('ends after the last grid, with every grid answered fast', () => {
    let s = started('grid-4', 5);
    let now = COUNTDOWN_MS;
    while (s.phase !== 'over') {
      now += s.phase === 'item' ? 1000 : MISSING_SHAPE_GAP_MS;
      s = s.phase === 'item' ? answer(s, 'right', now) : runReducer(s, tick(now));
    }
    const result = resultOf(s) as MissingShapeResult;
    expect([result.ended, result.items.length, scoreOf(s)]).toEqual([
      'done',
      MISSING_SHAPE_MAX_ITEMS,
      MISSING_SHAPE_MAX_ITEMS,
    ]);
    expect(missingShape.check?.(result, 'grid-4', now)).toEqual([]);
  });

  it('ends on the clock, an answer after it ignored, and keeps nothing before an answer', () => {
    const s = started('grid-4', 9);
    expect(resultOf(runReducer(s, { type: 'stop' }))).toBeNull();
    const end = COUNTDOWN_MS + 3 * 60_000;
    const late = runReducer(s, pick(s.grid?.answer ?? 0, end + 5));
    expect([late.phase, late.ended, late.items]).toEqual(['over', 'time', []]);
    const one = answer(s, 'right', COUNTDOWN_MS + 4000);
    const stopped = runReducer(one, { type: 'stop' });
    expect(resultOf(stopped)).toEqual({ items: one.items, ended: 'stopped' });
    expect(runReducer(stopped, tick(1e9))).toBe(stopped);
  });
});

describe('the review', () => {
  it('explains the missed grids and counts each difficulty', () => {
    let s = started('grid-5', 21);
    let now = COUNTDOWN_MS;
    const plan = ['right', 'wrong', 'right', 'right', 'wrong', 'skip', 'right', 'wrong'] as const;
    for (const how of plan) {
      now += 2000;
      s = answer(s, how, now);
      now += MISSING_SHAPE_GAP_MS;
      s = runReducer(s, tick(now));
    }
    s = runReducer(s, { type: 'stop' });
    const r = reviewRun(resultOf(s) as MissingShapeResult, 'grid-5');
    expect([r.right, r.wrong, r.skipped, r.score, r.meanMs]).toEqual([4, 3, 1, 1, 2000]);
    expect(r.missed.map((m) => m.index)).toEqual([1, 4, 5, 7]);
    expect(r.byLevel.map((l) => [l.played, l.right])).toEqual([
      [4, 3],
      [4, 1],
      [0, 0],
    ]);
    for (const m of r.missed) {
      expect(m.explanation?.answer).toBe(m.answer);
      expect(m.answer).toBe(missingShapeAnswer(m.item, 5));
      expect(m.explanation?.steps).toHaveLength(m.level);
    }
    expect(r.advice.length).toBeGreaterThan(0);
  });
});
