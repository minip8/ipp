import { describe, expect, it } from 'vitest';
import {
  SLIDING_BLOCKS_CLOCK_MS,
  SLIDING_BLOCKS_PUZZLES,
  type SlidingBlocksMove,
  type SlidingBlocksPuzzle,
  slidingBlocks,
  slidingBlocksApply,
  slidingBlocksBlocks,
  slidingBlocksCanonical,
  slidingBlocksCap,
  slidingBlocksDepthAt,
  slidingBlocksIsStart,
  slidingBlocksMoveLegal,
  slidingBlocksOptimal,
  slidingBlocksPoints,
  slidingBlocksPuzzleSolved,
  slidingBlocksRange,
  slidingBlocksScore,
  slidingBlocksSolution,
  slidingBlocksSolved,
} from '../src';

const board = (...rows: string[]) => rows.join('');

/**
 * Three moves: B above and D below pin C, which stands in the key's way. D slides out of C's
 * column, C slides down, and A runs to the exit.
 */
const PINNED = board(
  '...B..', //
  '...B..',
  'AA.C..',
  '...C..',
  '...DD.',
  '......',
);

/**
 * Puzzles the browser's dealer gave for seed 2024, a run of each mode: the fewest moves of each
 * is the run's depth at its place, which this test's own search confirms below.
 */
const RUNS: Record<'standard' | 'expert', string[]> = {
  standard: [
    'BCD..EBCD.FEGHAAFIGHJJJI.K..LL.KMMM.',
    '.BBBCDEEF.CD..FAAG..H..G.IHJJG.IKKLL',
    'B.C...B.C.DDBAAEFGH.IEFGHJIEFK.JI..K',
    'BCC.DDB.EE..BFAAGH.F..GH.IIIJJKKLLMM',
    'BC.DDEBC.FFEBAA.GHIIJ.GH.KJ.LL.KJ.MM',
    'BCCCDDB....EBAAF.EGH.FIIGHJJ........',
    'BCCC..BDDDEE.AA.FGH.IIFGH.JJJGHKKLLL',
    'B.CCC.B..D..EAAD..E.FFFGHHHIIGJJKKLL',
  ],
  expert: [
    'BBBCDD.EECFFAA...GHIIIJGHKKKJLMMM.JL',
    '.BCDDD.BCEFGHAAEFGHI.EJJHI..KK......',
    'B.CCDDBEEEFFAA.G.H...G.H.IIGJJ...KKK',
    'BCCD..BEEDFFAA.D..GHIII.GHJ..KLLJ..K',
    'B..CCDB.EFGDAAEFGH.IJKKH.IJ..H..JLL.',
    'B..CDDBEECFFAA.CGHIJKKGHIJ..LH....L.',
    'BCC...B.DEEEAAD.FGHIJJFGHI.KFGHLLKMM',
    '.BB.CC.DDDE.AAFGE.HHFGIIJ.FKKLJMMM.L',
  ],
};

/** The fewest moves by this test's own search: over board strings, with the rules' slides. */
function ownOptimal(start: string, limit = 20): number | null {
  const letters = [...new Set(start.replace(/\./g, ''))];
  const seen = new Set([start]);
  let layer = [start];
  for (let d = 0; layer.length > 0 && d <= limit; d++) {
    if (layer.some(slidingBlocksSolved)) return d;
    const next: string[] = [];
    for (const b of layer)
      for (const l of letters) {
        const [lo, hi] = slidingBlocksRange(b, l) ?? [0, 0];
        for (let by = lo; by <= hi; by++) {
          if (by === 0) continue;
          const c = slidingBlocksApply(b, [l, by]);
          if (!seen.has(c)) {
            seen.add(c);
            next.push(c);
          }
        }
      }
    layer = next;
  }
  return null;
}

/** The `index`-th puzzle of the mode's run above, solved along a shortest path. */
function puzzleAt(
  mode: 'standard' | 'expert',
  index: number,
  over: Partial<SlidingBlocksPuzzle> = {},
): SlidingBlocksPuzzle {
  const start = RUNS[mode][index] as string;
  return {
    start,
    optimum: slidingBlocksDepthAt(mode, index),
    moves: slidingBlocksSolution(start) ?? [],
    planMs: 4000,
    totalMs: 20_000,
    end: 'solved',
    ...over,
  };
}

const problems = (puzzles: SlidingBlocksPuzzle[], mode = 'standard', elapsed = 3_600_000) =>
  slidingBlocks.check?.({ puzzles }, mode, elapsed) ?? [];

/**
 * `n` moves that wander without reaching the exit: two blocks of the same axis on different
 * lines (so neither ever stands in the other's way), each slid one cell out and back in turn.
 */
function wander(start: string, n: number): SlidingBlocksMove[] {
  const blocks = (slidingBlocksBlocks(start) ?? []).filter((b) => b.letter !== 'A');
  const free = blocks
    .map((b) => ({ b, r: slidingBlocksRange(start, b.letter) as [number, number] }))
    .filter(({ r }) => r[0] < 0 || r[1] > 0);
  const pair = free.flatMap((x) =>
    free
      .filter((y) => y.b.vertical === x.b.vertical && y.b.line !== x.b.line)
      .map((y) => [x, y] as const),
  )[0];
  if (!pair) throw new Error('no two free blocks');
  const [x, y] = pair;
  const step = (r: [number, number]) => (r[1] > 0 ? 1 : -1);
  const out: SlidingBlocksMove[] = [];
  for (let i = 0; out.length < n; i++) {
    const sign = Math.floor(i / 2) % 2 === 0 ? 1 : -1;
    const z = i % 2 === 0 ? x : y;
    out.push([z.b.letter, sign * step(z.r)]);
  }
  return out;
}

describe('sliding blocks rules', () => {
  it('reads a board into blocks, and refuses what is not one', () => {
    expect(slidingBlocksBlocks(PINNED)).toEqual([
      { letter: 'A', vertical: false, length: 2, line: 2, at: 0 },
      { letter: 'B', vertical: true, length: 2, line: 3, at: 0 },
      { letter: 'C', vertical: true, length: 2, line: 3, at: 2 },
      { letter: 'D', vertical: false, length: 2, line: 4, at: 3 },
    ]);
    // A block cut in two, bent, too long, or wrapping round a row's end.
    expect(
      slidingBlocksBlocks(board('AA.A..', '......', '......', '......', '......', '......')),
    ).toBeNull();
    expect(
      slidingBlocksBlocks(board('AA....', 'A.....', '......', '......', '......', '......')),
    ).toBeNull();
    expect(
      slidingBlocksBlocks(board('AAAA..', '......', '......', '......', '......', '......')),
    ).toBeNull();
    expect(
      slidingBlocksBlocks(board('.....A', 'A.....', '......', '......', '......', '......')),
    ).toBeNull();
    expect(slidingBlocksBlocks(`${PINNED}.`)).toBeNull();
  });

  it('knows a start: the key across the exit row, lettered the one way, not solved', () => {
    expect(slidingBlocksIsStart(PINNED)).toBe(true);
    for (const b of [...RUNS.standard, ...RUNS.expert]) expect(slidingBlocksIsStart(b)).toBe(true);
    // Lettered another way: the same board, but not its one spelling.
    const relettered = PINNED.replace(/B/g, 'x').replace(/C/g, 'B').replace(/x/g, 'C');
    expect(slidingBlocksIsStart(relettered)).toBe(false);
    expect(slidingBlocksCanonical(relettered)).toBe(PINNED);
    // The key down, on another row, three long, missing; already solved.
    expect(
      slidingBlocksIsStart(board('......', '......', 'A.....', 'A.....', '......', '......')),
    ).toBe(false);
    expect(
      slidingBlocksIsStart(board('......', 'AA....', '......', '......', '......', '......')),
    ).toBe(false);
    expect(
      slidingBlocksIsStart(board('......', '......', 'AAA...', '......', '......', '......')),
    ).toBe(false);
    expect(
      slidingBlocksIsStart(board('......', '......', 'BB....', '......', '......', '......')),
    ).toBe(false);
    expect(
      slidingBlocksIsStart(board('......', '......', '....AA', '......', '......', '......')),
    ).toBe(false);
  });

  it('slides a block along its axis through free cells, and nothing else', () => {
    expect(slidingBlocksRange(PINNED, 'A')).toEqual([0, 1]);
    expect(slidingBlocksRange(PINNED, 'B')).toEqual([0, 0]);
    expect(slidingBlocksRange(PINNED, 'C')).toEqual([0, 0]);
    expect(slidingBlocksRange(PINNED, 'D')).toEqual([-3, 1]);
    expect(slidingBlocksRange(PINNED, 'E')).toBeNull();
    expect(slidingBlocksMoveLegal(PINNED, ['D', -3])).toBe(true);
    expect(slidingBlocksMoveLegal(PINNED, ['D', 2])).toBe(false); // off the board
    expect(slidingBlocksMoveLegal(PINNED, ['C', 1])).toBe(false); // D is below
    expect(slidingBlocksMoveLegal(PINNED, ['A', 2])).toBe(false); // C is in the way
    expect(slidingBlocksMoveLegal(PINNED, ['A', 0])).toBe(false);
    const after = slidingBlocksApply(PINNED, ['D', 1]);
    expect(after).toBe(board('...B..', '...B..', 'AA.C..', '...C..', '....DD', '......'));
    expect(slidingBlocksRange(after, 'C')).toEqual([0, 2]);
    const solved = slidingBlocksApply(slidingBlocksApply(after, ['C', 2]), ['A', 4]);
    expect(solved).toBe(board('...B..', '...B..', '....AA', '......', '...CDD', '...C..'));
    expect(slidingBlocksSolved(solved)).toBe(true);
    expect(slidingBlocksSolved(PINNED)).toBe(false);
  });

  it('finds the fewest moves by search: known cases by hand', () => {
    expect(slidingBlocksOptimal(PINNED)).toBe(3);
    expect(slidingBlocksSolution(PINNED)).toHaveLength(3);
    const open = board('......', '......', 'AA....', '......', '......', '......');
    expect(slidingBlocksSolution(open)).toEqual([['A', 4]]);
    // One block in the way, free to go up.
    expect(
      slidingBlocksOptimal(board('......', '...B..', 'AA.B..', '......', '......', '......')),
    ).toBe(2);
    // Walled in for good: B, C and D fill the column in the key's way.
    const walled = board('...B..', '...B..', 'AA.C..', '...C..', '...D..', '...D..');
    expect(slidingBlocksOptimal(walled)).toBeNull();
    // Beyond the depth asked for, or the positions allowed, the search gives up.
    expect(slidingBlocksOptimal(PINNED, 2)).toBeNull();
    expect(slidingBlocksOptimal(PINNED, 3)).toBe(3);
    expect(slidingBlocksOptimal(PINNED, 13, 3)).toBeNull();
  });

  it('agrees with a search of its own on the dealt runs, each at its place’s depth', () => {
    const wrong: string[] = [];
    for (const mode of ['standard', 'expert'] as const)
      for (const [i, start] of RUNS[mode].entries()) {
        const depth = slidingBlocksDepthAt(mode, i);
        const own = ownOptimal(start);
        const solution = slidingBlocksSolution(start, depth) ?? [];
        if (own !== depth || slidingBlocksOptimal(start) !== depth)
          wrong.push(`${mode} ${i + 1}: ${own}`);
        if (!slidingBlocksPuzzleSolved({ start, moves: solution }) || solution.length !== depth)
          wrong.push(`${mode} ${i + 1}: the solution does not solve it`);
      }
    expect(wrong).toEqual([]);
  });

  it('rises through a run from the first depth to the last', () => {
    const depths = (mode: string) =>
      Array.from({ length: SLIDING_BLOCKS_PUZZLES }, (_, i) => slidingBlocksDepthAt(mode, i));
    expect(depths('standard')).toEqual([4, 5, 5, 6, 6, 7, 7, 8]);
    expect(depths('expert')).toEqual([9, 10, 10, 11, 11, 12, 12, 13]);
  });

  it('scores 3 in the fewest, 2 within two more, 1 otherwise, 0 unsolved', () => {
    const p = puzzleAt('standard', 0);
    expect(slidingBlocksPuzzleSolved(p)).toBe(true);
    expect(slidingBlocksPoints(p)).toBe(3);
    const solve = (moves: SlidingBlocksMove[]): SlidingBlocksPuzzle => ({
      start: PINNED,
      optimum: 3,
      moves,
      planMs: 100,
      totalMs: 1000,
      end: 'solved',
    });
    const best: SlidingBlocksMove[] = [
      ['D', 1],
      ['C', 2],
      ['A', 4],
    ];
    expect(slidingBlocksPoints(solve(best))).toBe(3);
    // D the long way round: left, then right past C.
    expect(
      slidingBlocksPoints(
        solve([
          ['D', -3],
          ['A', 1],
          ['D', 4],
          ['C', 2],
          ['A', 3],
        ]),
      ),
    ).toBe(2);
    expect(
      slidingBlocksPoints(
        solve([
          ['D', -1],
          ['A', 1],
          ['D', -1],
          ['A', -1],
          ['D', 3],
          ['C', 2],
          ['A', 4],
        ]),
      ),
    ).toBe(1);
    expect(slidingBlocksPoints({ ...solve(best), end: 'skipped' })).toBe(0);
    // A puzzle that says it is solved but is not scores nothing.
    expect(slidingBlocksPoints(solve(best.slice(0, 2)))).toBe(0);
    const run = RUNS.expert.map((_, i) => puzzleAt('expert', i));
    expect(slidingBlocksScore({ puzzles: run })).toBe(24);
    expect(slidingBlocks.score({ puzzles: run.slice(0, 3) }, 'expert')).toBe(9);
  });
});

describe('sliding blocks results', () => {
  it('accepts whole runs played well and badly', () => {
    for (const mode of ['standard', 'expert'] as const) {
      const run = RUNS[mode].map((_, i) => puzzleAt(mode, i));
      expect(slidingBlocks.result.safeParse({ puzzles: run }).success).toBe(true);
      expect(problems(run, mode)).toEqual([]);
    }
    const p = puzzleAt('standard', 0);
    expect(problems([{ ...p, moves: [], planMs: null, end: 'skipped' }])).toEqual([]);
    expect(
      problems([
        {
          ...p,
          moves: [],
          planMs: null,
          totalMs: SLIDING_BLOCKS_CLOCK_MS.standard,
          end: 'out-of-time',
        },
      ]),
    ).toEqual([]);
    // Out of moves: back and forth until the cap (12 for a 4-move puzzle), never at the exit.
    expect(
      problems([{ ...p, moves: wander(p.start, slidingBlocksCap(4)), end: 'out-of-moves' }]),
    ).toEqual([]);
    // An expert puzzle may take its two minutes; a standard one may not.
    const e = puzzleAt('expert', 0, { totalMs: SLIDING_BLOCKS_CLOCK_MS.expert });
    expect(problems([e], 'expert')).toEqual([]);
  });

  it('refuses what a run could not produce', () => {
    const p = puzzleAt('standard', 0);
    const [first, second] = p.moves as [SlidingBlocksMove, SlidingBlocksMove];
    // An illegal move: the key slid off the board on the left.
    const keyCol = p.start.indexOf('A') % 6;
    expect(problems([{ ...p, moves: [['A', -(keyCol + 1)], ...p.moves] }])).toEqual([
      'puzzle 1: move 1 is not legal',
    ]);
    // The same block slid twice in a row: one move, which the run would have made one.
    const k = p.moves.findIndex(([, by]) => Math.abs(by) >= 2);
    expect(k).toBeGreaterThanOrEqual(0);
    const [letter, by] = p.moves[k] as SlidingBlocksMove;
    const split: SlidingBlocksMove[] = [
      [letter, Math.sign(by)],
      [letter, by - Math.sign(by)],
    ];
    expect(
      problems([{ ...p, moves: [...p.moves.slice(0, k), ...split, ...p.moves.slice(k + 1)] }]),
    ).toEqual([`puzzle 1: move ${k + 2} slides the same block again`]);
    // "Solved" when the moves do not reach the exit.
    expect(problems([{ ...p, moves: [first, second] }])).toEqual([
      'puzzle 1 is not solved by its moves',
    ]);
    // The exit reached but the puzzle not ended there.
    expect(problems([{ ...p, end: 'skipped' }])).toEqual([
      'puzzle 1 reached the exit but is not solved',
    ]);
    // Lying about the fewest, or a puzzle of the wrong depth for its place in the run.
    expect(problems([{ ...p, optimum: 5 }])).toEqual(["puzzle 1 is 5 moves deep, not the run's 4"]);
    expect(problems([{ ...puzzleAt('standard', 1), optimum: 4 }])).toEqual([
      'puzzle 1 is not solved in 4 moves at the fewest',
    ]);
    expect(problems([puzzleAt('standard', 0), { ...puzzleAt('standard', 0) }])).toEqual([
      'puzzle 2 repeats an earlier puzzle',
    ]);
    // Not a start: lettered another way, or no key.
    expect(problems([{ ...p, start: p.start.replace(/A/g, '.') }])).toEqual([
      'puzzle 1 does not start on a puzzle',
    ]);
    const relettered = slidingBlocksCanonical(p.start).replace(/B/g, 'x').replace(/C/g, 'B');
    expect(problems([{ ...p, start: relettered.replace(/x/g, 'C') }])).toEqual([
      'puzzle 1 does not start on a puzzle',
    ]);
    // More moves than the cap, out of moves early, out of time early.
    expect(
      problems([{ ...p, moves: wander(p.start, slidingBlocksCap(4) + 1), end: 'skipped' }]),
    ).toContain('puzzle 1 has more moves than its cap');
    expect(problems([{ ...p, moves: [], planMs: null, end: 'out-of-moves' }])).toEqual([
      'puzzle 1 ran out of moves before its cap',
    ]);
    expect(problems([{ ...p, moves: [], planMs: null, end: 'out-of-time' }])).toEqual([
      'puzzle 1 ran out of time before its clock',
    ]);
    expect(problems([{ ...p, totalMs: SLIDING_BLOCKS_CLOCK_MS.expert }])).toEqual([
      'puzzle 1 lasted longer than its clock',
    ]);
    expect(problems([{ ...p, planMs: null }])).toEqual(['puzzle 1 has moves but no first slide']);
    expect(problems([{ ...p, planMs: 30_000 }])).toEqual([
      'puzzle 1 planned for longer than it lasted',
    ]);
    // A standard puzzle in an expert run is at the wrong depth.
    expect(problems([p], 'expert')).toEqual(["puzzle 1 is 4 moves deep, not the run's 9"]);
    // Longer than the run.
    expect(problems([p], 'standard', 1000)).toEqual(['the puzzles took longer than the run']);
  });

  it('bounds what a result may hold', () => {
    const ok = (result: unknown) => slidingBlocks.result.safeParse(result).success;
    const p = puzzleAt('standard', 0);
    expect(ok({ puzzles: [p] })).toBe(true);
    expect(ok({ puzzles: [] })).toBe(false);
    expect(ok({ puzzles: Array(SLIDING_BLOCKS_PUZZLES + 1).fill(p) })).toBe(false);
    expect(ok({ puzzles: [{ ...p, start: `${p.start}.` }] })).toBe(false);
    expect(ok({ puzzles: [{ ...p, start: p.start.replace('B', 'Z') }] })).toBe(false);
    expect(ok({ puzzles: [{ ...p, moves: [['B', 0]] }] })).toBe(false);
    expect(ok({ puzzles: [{ ...p, moves: [['B', 5]] }] })).toBe(false);
    expect(ok({ puzzles: [{ ...p, moves: [['Z', 1]] }] })).toBe(false);
    expect(ok({ puzzles: [{ ...p, moves: Array(40).fill(['B', 1]) }] })).toBe(false);
    expect(ok({ puzzles: [{ ...p, optimum: 0 }] })).toBe(false);
    expect(ok({ puzzles: [{ ...p, optimum: 14 }] })).toBe(false);
    expect(ok({ puzzles: [{ ...p, totalMs: SLIDING_BLOCKS_CLOCK_MS.expert + 1 }] })).toBe(false);
    expect(ok({ puzzles: [{ ...p, planMs: -1 }] })).toBe(false);
    expect(ok({ puzzles: [{ ...p, end: 'won' }] })).toBe(false);
    expect(
      JSON.stringify({ puzzles: Array(8).fill({ ...p, moves: Array(39).fill(['B', -4]) }) }).length,
    ).toBeLessThan(10_000);
  });

  it('checks a whole run quickly', () => {
    const run = RUNS.expert.map((_, i) => puzzleAt('expert', i));
    const t = performance.now();
    expect(problems(run, 'expert')).toEqual([]);
    expect(performance.now() - t).toBeLessThan(500);
  });
});
