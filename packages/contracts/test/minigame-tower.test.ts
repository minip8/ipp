import { describe, expect, it } from 'vitest';
import {
  TOWER_CLOCK_MS,
  TOWER_DEPTHS,
  TOWER_DISCS,
  TOWER_PUZZLES,
  type TowerArrangement,
  type TowerMove,
  type TowerPuzzle,
  tower,
  towerApply,
  towerCap,
  towerDepthAt,
  towerIsArrangement,
  towerMoveLegal,
  towerNeighbours,
  towerOptimal,
  towerPoints,
  towerScore,
  towerSolved,
} from '../src';

const MOVES: TowerMove[] = [
  [0, 1],
  [0, 2],
  [1, 0],
  [1, 2],
  [2, 0],
  [2, 1],
];

/** A shortest path, one move at a time down the distance the search gives. */
function path(start: TowerArrangement, target: TowerArrangement, mode: string): TowerMove[] {
  const out: TowerMove[] = [];
  let a = start;
  let d = towerOptimal(a, target, mode) ?? 0;
  while (d > 0) {
    const m = MOVES.find(
      (m) => towerMoveLegal(a, m, mode) && towerOptimal(towerApply(a, m), target, mode) === d - 1,
    );
    if (!m) throw new Error('no step down');
    out.push(m);
    a = towerApply(a, m);
    d--;
  }
  return out;
}

/** Every arrangement of a mode, by search from one. */
function all(mode: string): TowerArrangement[] {
  const first: TowerArrangement =
    mode === 'tall' ? ['ABCD', '', ''] : (['ABC', '', ''] as TowerArrangement);
  const seen = new Map([[first.join('|'), first]]);
  const queue = [first];
  while (queue.length) {
    const a = queue.shift() as TowerArrangement;
    for (const b of towerNeighbours(a, mode))
      if (!seen.has(b.join('|'))) {
        seen.set(b.join('|'), b);
        queue.push(b);
      }
  }
  return [...seen.values()];
}

/** The `index`-th puzzle of a run: some pair at the depth the run asks for. */
function puzzleAt(mode: string, index: number, over: Partial<TowerPuzzle> = {}): TowerPuzzle {
  const depth = towerDepthAt(mode, index);
  const states = all(mode);
  for (const start of states)
    for (const target of states)
      if (towerOptimal(start, target, mode) === depth) {
        return {
          start,
          target,
          optimum: depth,
          moves: path(start, target, mode),
          planMs: 4000,
          totalMs: 9000,
          end: 'solved',
          ...over,
        };
      }
  throw new Error('no pair');
}

const problems = (puzzles: TowerPuzzle[], mode = 'classic', elapsed = 3_600_000) =>
  tower.check?.({ puzzles }, mode, elapsed) ?? [];

describe('tower rules', () => {
  it('knows an arrangement of each mode', () => {
    expect(towerIsArrangement(['ABC', '', ''], 'classic')).toBe(true);
    expect(towerIsArrangement(['A', 'BC', ''], 'classic')).toBe(true);
    expect(towerIsArrangement(['A', 'B', 'C'], 'classic')).toBe(true);
    expect(towerIsArrangement(['', 'ABC', ''], 'classic')).toBe(false); // the middle peg holds 2
    expect(towerIsArrangement(['AB', '', 'CD'], 'classic')).toBe(false);
    expect(towerIsArrangement(['AB', 'A', ''], 'classic')).toBe(false);
    expect(towerIsArrangement(['', '', 'ABCD'], 'tall')).toBe(true);
    expect(towerIsArrangement(['ABC', '', ''], 'tall')).toBe(false);
  });

  it('moves a top disc onto a peg with room, and nothing else', () => {
    const a: TowerArrangement = ['AB', 'C', ''];
    expect(towerApply(a, [0, 2])).toEqual(['A', 'C', 'B']);
    expect(towerApply(a, [1, 0])).toEqual(['ABC', '', '']);
    expect(towerMoveLegal(a, [0, 2], 'classic')).toBe(true);
    expect(towerMoveLegal(a, [2, 0], 'classic')).toBe(false); // nothing on peg 3
    expect(towerMoveLegal(a, [0, 0], 'classic')).toBe(false);
    expect(towerMoveLegal(['A', 'BC', ''], [0, 1], 'classic')).toBe(false); // peg 2 is full
    expect(towerMoveLegal(['', 'AB', 'C'], [1, 2], 'classic')).toBe(false); // peg 3 holds 1
    expect(towerMoveLegal(['', 'AB', 'C'], [1, 2], 'tall')).toBe(true);
  });

  it('finds the fewest moves by search: known cases by hand', () => {
    expect(towerOptimal(['ABC', '', ''], ['ABC', '', ''], 'classic')).toBe(0);
    expect(towerOptimal(['ABC', '', ''], ['AB', 'C', ''], 'classic')).toBe(1);
    expect(towerOptimal(['ABC', '', ''], ['A', 'C', 'B'], 'classic')).toBe(2);
    // Swap the top two: C off, B off, C back, B on top.
    expect(towerOptimal(['ABC', '', ''], ['ACB', '', ''], 'classic')).toBe(4);
    // Turn the stack on peg 1 upside down: the small pegs make it long.
    expect(towerOptimal(['ABC', '', ''], ['CBA', '', ''], 'classic')).toBe(7);
    expect(towerOptimal(['ABCD', '', ''], ['', '', 'DCBA'], 'tall')).toBe(4);
    expect(towerOptimal(['ABC', '', ''], ['ABCD', '', ''], 'classic')).toBeNull();
  });

  it('is symmetric, zero only on equal arrangements, and the depths are the search’s', () => {
    for (const mode of ['classic', 'tall']) {
      const states = all(mode);
      expect(states).toHaveLength(mode === 'classic' ? 36 : 360);
      const problems: string[] = [];
      const fail = (what: string) => {
        if (problems.length < 10) problems.push(what);
      };
      let max = 0;
      // Every pair, against a search of this test's own from each arrangement.
      for (const a of states) {
        const own = new Map([[a.join('|'), 0]]);
        const queue = [a];
        for (let q = 0; q < queue.length; q++) {
          const x = queue[q] as TowerArrangement;
          const d = (own.get(x.join('|')) as number) + 1;
          for (const y of towerNeighbours(x, mode))
            if (!own.has(y.join('|'))) {
              own.set(y.join('|'), d);
              queue.push(y);
            }
        }
        for (const b of states) {
          const d = towerOptimal(a, b, mode);
          const at = `${mode} ${a.join('|')} to ${b.join('|')}`;
          if (d !== own.get(b.join('|')))
            fail(`${at}: ${d}, the search says ${own.get(b.join('|'))}`);
          if (d !== towerOptimal(b, a, mode)) fail(`${at}: not symmetric`);
          if ((d === 0) !== (a === b)) fail(`${at}: ${d}`);
          max = Math.max(max, d ?? 0);
        }
      }
      expect(problems).toEqual([]);
      if (mode === 'classic') expect(max).toBe(TOWER_DEPTHS.classic[1]);
      else expect(max).toBeGreaterThanOrEqual(TOWER_DEPTHS.tall[1]);
      expect(TOWER_DISCS[mode as 'classic']).toHaveLength(mode === 'classic' ? 3 : 4);
    }
  });

  it('rises through a run from the first depth to the last', () => {
    expect(Array.from({ length: TOWER_PUZZLES }, (_, i) => towerDepthAt('classic', i))).toEqual([
      2, 3, 3, 4, 5, 5, 6, 7, 7, 8,
    ]);
    expect(Array.from({ length: TOWER_PUZZLES }, (_, i) => towerDepthAt('tall', i))).toEqual([
      3, 4, 4, 5, 5, 6, 6, 7, 7, 8,
    ]);
  });

  it('scores 3 in the fewest, 2 within two more, 1 otherwise, 0 unsolved', () => {
    const p = puzzleAt('classic', 3); // 4 deep
    expect(towerSolved(p, 'classic')).toBe(true);
    expect(towerPoints(p, 'classic')).toBe(3);
    // Wasted moves: the top disc to peg 3 and back.
    const waste = (n: number): TowerMove[] => {
      const out: TowerMove[] = [];
      for (let i = 0; i < n; i++) out.push(i % 2 === 0 ? [0, 2] : [2, 0]);
      return out;
    };
    const start: TowerArrangement = ['ABC', '', ''];
    const target: TowerArrangement = ['AB', 'C', ''];
    const solve = (moves: TowerMove[]): TowerPuzzle => ({
      start,
      target,
      optimum: 1,
      moves,
      planMs: 100,
      totalMs: 1000,
      end: 'solved',
    });
    expect(towerPoints(solve([[0, 1]]), 'classic')).toBe(3);
    expect(towerPoints(solve([...waste(2), [0, 1]]), 'classic')).toBe(2);
    // Three moves: C out to peg 3, back, then to peg 2.
    expect(
      towerPoints(
        solve([
          [0, 2],
          [2, 0],
          [0, 1],
        ]),
        'classic',
      ),
    ).toBe(2);
    expect(towerPoints(solve([...waste(4), [0, 1]]), 'classic')).toBe(1);
    expect(towerPoints({ ...solve([[0, 2]]), end: 'skipped' }, 'classic')).toBe(0);
    // A puzzle that says it is solved but is not scores nothing.
    expect(towerPoints(solve([[0, 2]]), 'classic')).toBe(0);
    const run = Array.from({ length: TOWER_PUZZLES }, (_, i) => puzzleAt('tall', i));
    expect(towerScore({ puzzles: run }, 'tall')).toBe(30);
    expect(tower.score({ puzzles: run.slice(0, 4) }, 'tall')).toBe(12);
  });
});

describe('tower results', () => {
  it('accepts whole runs played well and badly', () => {
    for (const mode of ['classic', 'tall']) {
      const run = Array.from({ length: TOWER_PUZZLES }, (_, i) => puzzleAt(mode, i));
      expect(tower.result.safeParse({ puzzles: run }).success).toBe(true);
      expect(problems(run, mode)).toEqual([]);
    }
    const p = puzzleAt('classic', 0);
    expect(problems([{ ...p, moves: [], planMs: null, end: 'skipped' }])).toEqual([]);
    expect(
      problems([{ ...p, moves: [], planMs: null, totalMs: TOWER_CLOCK_MS, end: 'out-of-time' }]),
    ).toEqual([]);
    // Out of moves: back and forth until the cap (6 for a 2-move puzzle), never on the target.
    const wander = (n: number): TowerMove[] => {
      const out: TowerMove[] = [];
      let a = p.start;
      while (out.length < n) {
        const m = MOVES.find((m) => {
          if (!towerMoveLegal(a, m, 'classic')) return false;
          const b = towerApply(a, m);
          return b.join('|') !== p.target.join('|');
        }) as TowerMove;
        out.push(m);
        a = towerApply(a, m);
      }
      return out;
    };
    expect(problems([{ ...p, moves: wander(towerCap(2)), end: 'out-of-moves' }])).toEqual([]);
  });

  it('refuses what a run could not produce', () => {
    const p = puzzleAt('classic', 0);
    const [first, second] = p.moves as [TowerMove, TowerMove];
    // An illegal move: from the empty peg 3 at the start.
    expect(problems([{ ...p, moves: [[2, 0], first, second] }])).toEqual([
      'puzzle 1: move 1 is not legal',
    ]);
    // "Solved" when the moves do not reach the target.
    expect(problems([{ ...p, moves: [first] }])).toEqual(['puzzle 1 is not solved by its moves']);
    // The target reached but the puzzle not ended there.
    expect(problems([{ ...p, end: 'skipped' }])).toEqual([
      'puzzle 1 reached its target but is not solved',
    ]);
    // Solved in fewer moves than the fewest: only by lying about the optimum.
    expect(problems([{ ...p, optimum: 3 }])).toEqual(['puzzle 1 is 2 moves deep, not 3']);
    // A puzzle at the wrong depth for its place in the run.
    expect(problems([puzzleAt('classic', 5)])).toEqual([
      "puzzle 1 is 5 moves deep, not the run's 2",
    ]);
    // A puzzle that starts solved.
    expect(
      tower.result.safeParse({ puzzles: [{ ...p, target: p.start, optimum: 0 }] }).success,
    ).toBe(false);
    // More moves than the cap, out of moves early, out of time early.
    expect(
      problems([{ ...p, moves: [...Array(6).fill([0, 1]), first], end: 'skipped' }]),
    ).toContain('puzzle 1 has more moves than its cap');
    expect(problems([{ ...p, moves: [], planMs: null, end: 'out-of-moves' }])).toEqual([
      'puzzle 1 ran out of moves before its cap',
    ]);
    expect(problems([{ ...p, moves: [], planMs: null, end: 'out-of-time' }])).toEqual([
      'puzzle 1 ran out of time before its clock',
    ]);
    expect(problems([{ ...p, planMs: null }])).toEqual(['puzzle 1 has moves but no first pick-up']);
    // Arrangements of the other mode.
    expect(problems([p], 'tall')).toEqual(['puzzle 1 does not start on an arrangement']);
    // Longer than the run.
    expect(problems([p], 'classic', 1000)).toEqual(['the puzzles took longer than the run']);
  });

  it('bounds what a result may hold', () => {
    const ok = (result: unknown) => tower.result.safeParse(result).success;
    const p = puzzleAt('classic', 0);
    expect(ok({ puzzles: [p] })).toBe(true);
    expect(ok({ puzzles: [] })).toBe(false);
    expect(ok({ puzzles: Array(TOWER_PUZZLES + 1).fill(p) })).toBe(false);
    expect(ok({ puzzles: [{ ...p, start: ['ABX', '', ''] }] })).toBe(false);
    expect(ok({ puzzles: [{ ...p, start: ['AB', ''] }] })).toBe(false);
    expect(ok({ puzzles: [{ ...p, moves: [[0, 3]] }] })).toBe(false);
    expect(ok({ puzzles: [{ ...p, moves: Array(31).fill([0, 1]) }] })).toBe(false);
    expect(ok({ puzzles: [{ ...p, totalMs: TOWER_CLOCK_MS + 1 }] })).toBe(false);
    expect(ok({ puzzles: [{ ...p, planMs: -1 }] })).toBe(false);
    expect(ok({ puzzles: [{ ...p, end: 'won' }] })).toBe(false);
    expect(
      JSON.stringify({ puzzles: Array(10).fill({ ...p, moves: Array(24).fill([0, 1]) }) }).length,
    ).toBeLessThan(10_000);
  });
});
