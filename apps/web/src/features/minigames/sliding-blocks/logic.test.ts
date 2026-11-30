import {
  SLIDING_BLOCKS_CLOCK_MS,
  SLIDING_BLOCKS_DEPTHS,
  SLIDING_BLOCKS_PUZZLES,
  SLIDING_BLOCKS_SEARCH_STATES,
  type SlidingBlocksMove,
  type SlidingBlocksResult,
  slidingBlocks,
  slidingBlocksApply,
  slidingBlocksCap,
  slidingBlocksDepthAt,
  slidingBlocksIsStart,
  slidingBlocksOptimal,
  slidingBlocksRange,
  slidingBlocksSolution,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  blocksOf,
  clockMs,
  DEAL_STATES,
  type Direction,
  destinations,
  FEEDBACK_MS,
  initRun,
  markOf,
  movesText,
  NOTE_MS,
  puzzleAt,
  type RunAction,
  type RunState,
  resultOf,
  runPuzzles,
  runReducer,
  scoreOf,
  summarize,
} from './logic';

const MODES = ['standard', 'expert'] as const;
const play = (s: RunState, ...actions: RunAction[]) => actions.reduce(runReducer, s);
const tick = (now: number): RunAction => ({ type: 'tick', now });
const slide = ([block, by]: SlidingBlocksMove, now: number): RunAction => ({
  type: 'slide',
  block,
  by,
  now,
});
const clock = (mode: string) => SLIDING_BLOCKS_CLOCK_MS[mode === 'expert' ? 'expert' : 'standard'];

/** Every result must be one the API takes, scored as the screen showed it. */
function accepted(s: RunState, elapsed: number) {
  const result = resultOf(s) as SlidingBlocksResult;
  expect(slidingBlocks.result.safeParse(result).success).toBe(true);
  expect(slidingBlocks.check?.(result, s.mode, elapsed)).toEqual([]);
  expect(slidingBlocks.score(result, s.mode)).toBe(scoreOf(s));
  return result;
}

/** A started run (countdown over at `COUNTDOWN_MS`). */
const started = (mode: string, seed: number) =>
  runReducer(initRun(mode, seed, 0), tick(COUNTDOWN_MS));

const shortest = (s: RunState) =>
  slidingBlocksSolution(s.puzzle.start, s.puzzle.optimum) as SlidingBlocksMove[];

/**
 * Plays each puzzle with `solve(state)`, returning the actions for it (taken `thinkMs` after it
 * appears), then waits out the mark, until the run is over.
 */
function runThrough(
  mode: string,
  seed: number,
  solve: (s: RunState, at: number, i: number) => RunAction[],
  thinkMs = (i: number) => 2000 + i * 1000,
) {
  let s = started(mode, seed);
  let now = COUNTDOWN_MS;
  for (let i = 0; s.phase !== 'over' && i < 20; i++) {
    expect(s.phase).toBe('puzzle');
    expect(s.index).toBe(i);
    now += thinkMs(i);
    s = play(s, ...solve(s, now, i));
    if (s.phase === 'puzzle') {
      // Unfinished: wait out the clock.
      now = s.phaseAt + clock(mode);
      s = runReducer(s, tick(now));
    }
    expect(s.phase).toBe('feedback');
    now = s.phaseAt + FEEDBACK_MS;
    s = runReducer(s, tick(now));
  }
  return { s, elapsed: now };
}

const perfect = (s: RunState, at: number) => shortest(s).map((m) => slide(m, at));

/**
 * `n` moves that never reach the exit: two blocks of the same axis on different lines (so
 * neither is ever in the other's way), each slid one cell out and back in turn. After a
 * multiple of four the board is as it was. `next` is the block of the move to come after, which
 * the last of these must not be (two slides of one block in a row are one move).
 */
function wander(board: string, n: number, next?: string): SlidingBlocksMove[] {
  const free = blocksOf(board)
    .filter((b) => b.letter !== 'A')
    .map((b) => ({ b, r: slidingBlocksRange(board, b.letter) as [number, number] }))
    .filter(({ r }) => r[0] < 0 || r[1] > 0);
  const pair = free.flatMap((x) =>
    free.filter((y) => y.b.vertical === x.b.vertical && y.b.line !== x.b.line).map((y) => [x, y]),
  )[0];
  if (!pair) throw new Error('no two free blocks');
  if (pair[1]?.b.letter === next) pair.reverse();
  const out: SlidingBlocksMove[] = [];
  for (let i = 0; out.length < n; i++) {
    const z = pair[i % 2] as (typeof free)[number];
    const sign = Math.floor(i / 2) % 2 === 0 ? 1 : -1;
    out.push([z.b.letter, sign * (z.r[1] > 0 ? 1 : -1)]);
  }
  return out;
}

describe('the deal', () => {
  it.each(MODES)('is sound over many seeds (%s): the depth stated, distinct, rising', (mode) => {
    const problems: string[] = [];
    const fail = (what: string) => {
      if (problems.length < 10) problems.push(what);
    };
    for (let seed = 0; seed < (mode === 'standard' ? 10 : 4); seed++) {
      const run = runPuzzles(mode, seed * 7919 + 13);
      const seen = new Set<string>();
      for (const [i, p] of run.entries()) {
        const at = `${mode} seed ${seed} puzzle ${i + 1}`;
        if (!slidingBlocksIsStart(p.start)) fail(`${at}: not a start`);
        if (p.optimum !== slidingBlocksDepthAt(mode, i)) fail(`${at}: ${p.optimum} deep`);
        // The API's own check: the fewest by its search, inside its bound on positions.
        if (slidingBlocksOptimal(p.start, p.optimum) !== p.optimum) fail(`${at}: wrong optimum`);
        if (seen.has(p.start)) fail(`${at}: dealt twice`);
        seen.add(p.start);
      }
      if (run.at(-1)?.optimum !== SLIDING_BLOCKS_DEPTHS[mode][1]) fail(`${mode} seed ${seed}`);
    }
    expect(problems).toEqual([]);
    expect(DEAL_STATES).toBeLessThan(SLIDING_BLOCKS_SEARCH_STATES);
  });

  it('is a function of the seed and the puzzles before', () => {
    expect(puzzleAt('standard', 5, 3, ['x'])).toEqual(puzzleAt('standard', 5, 3, ['x']));
    expect(runPuzzles('standard', 9, 3)).toEqual(runPuzzles('standard', 9, 3));
    const draws = new Set(Array.from({ length: 12 }, (_, s) => puzzleAt('standard', s, 0).start));
    expect(draws.size).toBe(12);
    // A puzzle already dealt in the run is dealt again differently.
    const first = puzzleAt('standard', 1, 2);
    expect(puzzleAt('standard', 1, 2, [first.start]).start).not.toBe(first.start);
    expect(initRun('expert', 8, 0)).toEqual(initRun('expert', 8, 0));
  });

  it('names the blocks, their destinations and moves for the screen', () => {
    const p = puzzleAt('standard', 2, 0);
    const blocks = blocksOf(p.start);
    expect(blocks[0]).toMatchObject({ letter: 'A', vertical: false, length: 2, row: 2 });
    for (const b of blocks) {
      const [lo, hi] = slidingBlocksRange(p.start, b.letter) as [number, number];
      const ds = destinations(p.start, b.letter);
      expect(ds.map((d) => d.by)).toEqual(
        [...Array(hi - lo + 1).keys()].map((k) => k + lo).filter((by) => by !== 0),
      );
      // Each destination is a free cell the block covers after its slide.
      for (const d of ds) {
        expect(p.start[d.cell]).toBe('.');
        expect(slidingBlocksApply(p.start, [b.letter, d.by])[d.cell]).toBe(b.letter);
      }
    }
    const open = `${'.'.repeat(12)}AA.B..${'...B..'}${'.'.repeat(12)}`;
    expect(
      movesText(open, [
        ['B', 1],
        ['A', 4],
      ]),
    ).toEqual(['B\u00a0↓1', 'A\u00a0→4']);
    expect(movesText(open, [['B', -2]])).toEqual(['B\u00a0↑2']);
  });
});

describe('the run', () => {
  it('counts down, then starts the first puzzle on time', () => {
    let s = initRun('standard', 5, 100);
    expect([s.phase, s.frame]).toEqual(['countdown', 3]);
    s = runReducer(s, tick(1700));
    expect(s.frame).toBe(2);
    expect(runReducer(s, tick(1800))).toBe(s);
    s = runReducer(s, tick(COUNTDOWN_MS + 180));
    expect([s.phase, s.phaseAt, s.frame, s.index]).toEqual(['puzzle', COUNTDOWN_MS + 100, 60, 0]);
    expect(s.board).toBe(puzzleAt('standard', 5, 0).start);
    expect(clockMs(s)).toBe(60_000);
    expect(runReducer(s, tick(COUNTDOWN_MS + 500))).toBe(s);
    expect(runReducer(s, tick(COUNTDOWN_MS + 1200)).frame).toBe(59);
    expect(started('expert', 5).frame).toBe(120);
  });

  it.each(MODES)('a perfect run of %s scores 24, every puzzle at the fewest', (mode) => {
    const { s, elapsed } = runThrough(mode, 42, perfect);
    expect(s.phase).toBe('over');
    const result = accepted(s, elapsed);
    expect(result.puzzles).toHaveLength(SLIDING_BLOCKS_PUZZLES);
    expect(scoreOf(s)).toBe(24);
    expect(result.puzzles.map((p) => p.optimum)).toEqual(
      Array.from({ length: SLIDING_BLOCKS_PUZZLES }, (_, i) => slidingBlocksDepthAt(mode, i)),
    );
    expect(result.puzzles.every((p) => p.end === 'solved')).toBe(true);
    expect(result.puzzles.map((p) => p.planMs)).toEqual(
      Array.from({ length: SLIDING_BLOCKS_PUZZLES }, (_, i) => 2000 + i * 1000),
    );
    const sum = summarize(result, mode);
    expect([sum.score, sum.fewest, sum.extraMoves]).toEqual([24, 8, 0]);
    expect(markOf(result.puzzles[0] as never)).toBe(
      `Solved in ${slidingBlocksDepthAt(mode, 0)}, the fewest`,
    );
  });

  it('a slide in steps is one move, and one slid back is none: the arrow keys play perfectly', () => {
    const { s, elapsed } = runThrough('standard', 3, (st, at) =>
      shortest(st).flatMap(([block, by]): RunAction[] => {
        const b = blocksOf(st.puzzle.start).find((x) => x.letter === block);
        const dir: Direction = b?.vertical ? (by < 0 ? 'up' : 'down') : by < 0 ? 'left' : 'right';
        const back: Direction = { up: 'down', down: 'up', left: 'right', right: 'left' }[
          dir
        ] as Direction;
        return [
          { type: 'select', block, now: at },
          // One step out and back first: no move at all.
          ...(block !== 'A'
            ? [
                { type: 'nudge', dir, now: at } as RunAction,
                { type: 'nudge', dir: back, now: at } as RunAction,
              ]
            : []),
          ...Array.from(
            { length: Math.abs(by) },
            (): RunAction => ({ type: 'nudge', dir, now: at }),
          ),
        ];
      }),
    );
    const result = accepted(s, elapsed);
    expect(scoreOf(s)).toBe(24);
    expect(result.puzzles.every((p) => p.moves.length === p.optimum)).toBe(true);
  });

  it('wasted moves cost points; the cap ends a puzzle', () => {
    const { s, elapsed } = runThrough('standard', 7, (st, at, i) => {
      if (i >= 3) return []; // the rest run out of time
      if (i === 1) return perfect(st, at);
      if (i === 2)
        return wander(st.board, slidingBlocksCap(st.puzzle.optimum)).map((m) => slide(m, at));
      // Two blocks out and back: four moves that leave the board as it was, then the shortest.
      return [...wander(st.board, 4, shortest(st)[0]?.[0]), ...shortest(st)].map((m) =>
        slide(m, at),
      );
    });
    const result = accepted(s, elapsed);
    expect(result.puzzles.map((p) => p.end)).toEqual([
      'solved',
      'solved',
      'out-of-moves',
      ...Array(5).fill('out-of-time'),
    ]);
    expect(result.puzzles[2]?.moves).toHaveLength(
      slidingBlocksCap(result.puzzles[2]?.optimum ?? 0),
    );
    expect(result.puzzles.slice(3).every((p) => p.totalMs === 60_000)).toBe(true);
    expect(result.puzzles.slice(3).every((p) => p.planMs === null)).toBe(true);
    expect(scoreOf(s)).toBe(1 + 3);
    const sum = summarize(result, 'standard');
    expect([sum.solved, sum.fewest, sum.extraMoves, sum.outOfTime, sum.outOfMoves]).toEqual([
      2, 1, 4, 5, 1,
    ]);
    expect(markOf(result.puzzles[0] as never)).toMatch(/^Solved in \d+, 4 more than the fewest$/);
    expect(markOf(result.puzzles[2] as never)).toBe('Out of moves');
    expect(sum.advice.join(' ')).toMatch(/ran out of time on 5 puzzles/);
  });

  it('a slide after the clock ran out is too late', () => {
    let s = started('expert', 3);
    const [m, n] = shortest(s) as [SlidingBlocksMove, SlidingBlocksMove];
    s = play(s, slide(m, COUNTDOWN_MS + 5000));
    s = runReducer(s, slide(n, COUNTDOWN_MS + 120_000 + 20));
    expect(s.phase).toBe('feedback');
    expect(s.puzzles[0]).toMatchObject({
      end: 'out-of-time',
      moves: [m],
      planMs: 5000,
      totalMs: 120_000,
    });
    expect(clockMs(s)).toBe(0);
  });

  it('selects, refuses a blocked slide or the wrong axis, and the note goes', () => {
    let s = started('standard', 11);
    const now = COUNTDOWN_MS + 1000;
    expect(runReducer(s, { type: 'nudge', dir: 'left', now }).note?.text).toBe(
      'Pick a block first',
    );
    s = runReducer(s, { type: 'select', block: 'A', now });
    expect(s.selected).toBe('A');
    const up = runReducer(s, { type: 'nudge', dir: 'up', now });
    expect([up.note?.text, up.moves]).toEqual(['A slides left and right', []]);
    expect(runReducer(up, tick(now + NOTE_MS)).note).toBeNull();
    const [lo] = slidingBlocksRange(s.board, 'A') as [number, number];
    const blocked = runReducer(s, slide(['A', lo - 1], now));
    expect([blocked.note?.text, blocked.moves, blocked.firstSlideAt]).toEqual([
      'A is blocked that way',
      [],
      null,
    ]);
    // Selecting again puts it down; selecting no block or a block not on the board does nothing.
    expect(runReducer(s, { type: 'select', block: 'A', now }).selected).toBeNull();
    expect(runReducer(s, { type: 'select', block: null, now }).selected).toBeNull();
    expect(runReducer(s, { type: 'select', block: 'Z', now })).toBe(s);
  });

  it('skip gives the puzzle up, and stop ends the run keeping only finished puzzles', () => {
    let s = started('standard', 2);
    const path = shortest(s);
    s = play(s, slide(path[0] as SlidingBlocksMove, COUNTDOWN_MS + 3000), {
      type: 'skip',
      now: COUNTDOWN_MS + 4000,
    });
    expect(s.phase).toBe('feedback');
    expect(s.puzzles[0]).toMatchObject({ end: 'skipped', totalMs: 4000, planMs: 3000 });
    expect(markOf(s.puzzles[0] as never)).toBe('Skipped');
    s = runReducer(s, tick(s.phaseAt + FEEDBACK_MS));
    expect([s.phase, s.index]).toEqual(['puzzle', 1]);
    s = play(s, slide(shortest(s)[0] as SlidingBlocksMove, s.phaseAt + 100), { type: 'stop' });
    expect(s.phase).toBe('over');
    const result = accepted(s, 60_000);
    expect(result.puzzles).toHaveLength(1);
    expect(scoreOf(s)).toBe(0);
    expect(runReducer(s, tick(999_999))).toBe(s);

    const early = runReducer(initRun('standard', 1, 0), { type: 'stop' });
    expect([early.phase, resultOf(early)]).toEqual(['over', null]);
    expect(resultOf(runReducer(started('standard', 1), { type: 'stop' }))).toBeNull();
  });

  it('every reducer result over a few seeds passes the spec', () => {
    for (const mode of MODES)
      for (let seed = 0; seed < 3; seed++) {
        const { s, elapsed } = runThrough(
          mode,
          seed + 100,
          (st, at, i) => {
            if (i % 4 === 3) return [{ type: 'skip', now: at }];
            return shortest(st)
              .slice(0, i % 3 === 2 ? 1 : undefined)
              .map((m) => slide(m, at));
          },
          (i) => 500 + ((seed * 31 + i * 17) % 9000),
        );
        accepted(s, elapsed);
      }
  });
});

describe('the review', () => {
  it('advises planning when first slides are fast and extra moves many', () => {
    const { s } = runThrough(
      'standard',
      4,
      (st, at) =>
        [...wander(st.board, 4, shortest(st)[0]?.[0]), ...shortest(st)].map((m) => slide(m, at)),
      () => 800,
    );
    const sum = summarize(resultOf(s) as SlidingBlocksResult, 'standard');
    expect(sum.avgPlanMs).toBe(800);
    expect(sum.extraMoves).toBe(32);
    expect(sum.advice[0]).toMatch(/Work backwards before touching a block/);
  });
});
