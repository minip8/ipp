/**
 * Sliding blocks: a six by six board of blocks two or three cells long, each sliding only along
 * its own axis, and one key block that must reach the exit on the right edge of its row. A move
 * is one block slid any number of free cells. Each puzzle has a clock and a cap on moves; points
 * go to solving it in the fewest moves or close to them, as in tower planning.
 *
 * A board is written as 36 characters, row by row: `.` an empty cell, a letter the block that
 * covers it. `A` is the key block, two cells across on the exit row; the other blocks are
 * lettered B, C, … in the order their first cells come in reading order, so a board has one
 * spelling and two puzzles are the same exactly when their strings are.
 *
 * The rules live here as pure functions (a slide, its legality, solved, the fewest moves by a
 * breadth-first search over the blocks' positions), so the browser plays what the API replays:
 * `check` walks every move of every puzzle and searches each start again, within a bound on the
 * states it visits that every generated puzzle is checked to fit, and `score` is computed from
 * that replay, never reported.
 */
import { z } from 'zod';
import { defineMinigame, MINIGAME_GRACE_MS } from './spec';

export const SLIDING_BLOCKS_MODES = ['standard', 'expert'] as const;
export type SlidingBlocksMode = (typeof SLIDING_BLOCKS_MODES)[number];

/** The board's side, in cells. */
export const SLIDING_BLOCKS_SIZE = 6;
/** The row of the key block and the exit (the third from the top), whose right edge is open. */
export const SLIDING_BLOCKS_EXIT_ROW = 2;
export const SLIDING_BLOCKS_KEY = 'A';
/** At most this many blocks on a board, the key included (A to M). */
export const SLIDING_BLOCKS_MAX_BLOCKS = 13;

/** Puzzles in a run. */
export const SLIDING_BLOCKS_PUZZLES = 8;
/** Each puzzle's clock, by mode: the deeper puzzles get twice as long. */
export const SLIDING_BLOCKS_CLOCK_MS: Record<SlidingBlocksMode, number> = {
  standard: 60_000,
  expert: 120_000,
};
/** A puzzle's moves are capped at this many times its fewest. */
export const SLIDING_BLOCKS_CAP_FACTOR = 3;
/** The pause between puzzles, while the last one's mark shows. */
export const SLIDING_BLOCKS_FEEDBACK_MS = 1200;
/** The countdown every run opens with (the shell's). */
const COUNTDOWN_MS = 3000;

/** The fewest moves of the first and last puzzles of a run, rising evenly between. */
export const SLIDING_BLOCKS_DEPTHS: Record<SlidingBlocksMode, readonly [number, number]> = {
  standard: [4, 8],
  expert: [9, 13],
};
const SLIDING_BLOCKS_MAX_DEPTH = 13;

/**
 * The most positions a search may reach before it gives up. A puzzle's start is only dealt when
 * its search to the fewest moves stays inside this (the generator asks the same function the
 * API does), so checking a run costs at most eight searches of this size.
 */
export const SLIDING_BLOCKS_SEARCH_STATES = 5000;

export const slidingBlocksModeOf = (mode: string): SlidingBlocksMode =>
  mode === 'expert' ? 'expert' : 'standard';

const CELLS = SLIDING_BLOCKS_SIZE * SLIDING_BLOCKS_SIZE;
const LETTERS = 'ABCDEFGHIJKLM';

/** A board: 36 cells row by row, `.` empty or the letter of the block on it. */
export const SlidingBlocksBoard = z.string().regex(/^[.A-M]{36}$/);
export type SlidingBlocksBoard = z.infer<typeof SlidingBlocksBoard>;

/**
 * A move: a block, by letter, slid this many cells along its axis (positive is right or down).
 * Sliding the same block again straight after is the same move, so a run never reports one
 * block twice in a row.
 */
export const SlidingBlocksMove = z.tuple([
  z.string().regex(/^[A-M]$/),
  z
    .int()
    .min(-(SLIDING_BLOCKS_SIZE - 2))
    .max(SLIDING_BLOCKS_SIZE - 2)
    .refine((n) => n !== 0, 'a move slides at least one cell'),
]);
export type SlidingBlocksMove = z.infer<typeof SlidingBlocksMove>;

export const SLIDING_BLOCKS_ENDINGS = ['solved', 'out-of-moves', 'out-of-time', 'skipped'] as const;
export const SlidingBlocksEnding = z.enum(SLIDING_BLOCKS_ENDINGS);
export type SlidingBlocksEnding = z.infer<typeof SlidingBlocksEnding>;

const LONGEST_CLOCK = Math.max(...Object.values(SLIDING_BLOCKS_CLOCK_MS));

export const SlidingBlocksPuzzle = z.object({
  start: SlidingBlocksBoard,
  /** The fewest moves from start to solved (the API checks it by search). */
  optimum: z.int().min(1).max(SLIDING_BLOCKS_MAX_DEPTH),
  moves: z.array(SlidingBlocksMove).max(SLIDING_BLOCKS_CAP_FACTOR * SLIDING_BLOCKS_MAX_DEPTH),
  /** From the puzzle appearing to its first slide; null when nothing was slid. */
  planMs: z.int().min(0).max(LONGEST_CLOCK).nullable(),
  /** From the puzzle appearing to its end. */
  totalMs: z.int().min(0).max(LONGEST_CLOCK),
  end: SlidingBlocksEnding,
});
export type SlidingBlocksPuzzle = z.infer<typeof SlidingBlocksPuzzle>;

export const SlidingBlocksResult = z.object({
  puzzles: z.array(SlidingBlocksPuzzle).min(1).max(SLIDING_BLOCKS_PUZZLES),
});
export type SlidingBlocksResult = z.infer<typeof SlidingBlocksResult>;

// ---------------------------------------------------------------- the board

export interface SlidingBlocksBlock {
  letter: string;
  vertical: boolean;
  length: number;
  /** The row of a block across, or the column of a block down: it never changes. */
  line: number;
  /** The column of a block across's left cell, or the row of a block down's top cell. */
  at: number;
}

/** The cell index of the `k`-th cell of a block on `line` whose first cell is at `at`. */
const cellOf = (vertical: boolean, line: number, at: number, k: number) =>
  vertical ? (at + k) * SLIDING_BLOCKS_SIZE + line : line * SLIDING_BLOCKS_SIZE + at + k;

/**
 * The blocks of a board, by letter in alphabetical order; null when the string is not 36 cells
 * or a letter's cells are not one straight run of two or three.
 */
export function slidingBlocksBlocks(board: string): SlidingBlocksBlock[] | null {
  if (board.length !== CELLS) return null;
  const cells = new Map<string, number[]>();
  for (let i = 0; i < CELLS; i++) {
    const ch = board[i] as string;
    if (ch === '.') continue;
    if (!LETTERS.includes(ch)) return null;
    const list = cells.get(ch);
    if (list) list.push(i);
    else cells.set(ch, [i]);
  }
  const out: SlidingBlocksBlock[] = [];
  for (const letter of [...cells.keys()].sort()) {
    const c = cells.get(letter) as number[];
    if (c.length < 2 || c.length > 3) return null;
    const first = c[0] as number;
    const row = Math.floor(first / SLIDING_BLOCKS_SIZE);
    const col = first % SLIDING_BLOCKS_SIZE;
    const vertical = c[1] === first + SLIDING_BLOCKS_SIZE;
    for (let k = 0; k < c.length; k++)
      if (c[k] !== (vertical ? first + k * SLIDING_BLOCKS_SIZE : first + k)) return null;
    if (!vertical && col + c.length > SLIDING_BLOCKS_SIZE) return null;
    out.push(
      vertical
        ? { letter, vertical, length: c.length, line: col, at: row }
        : { letter, vertical, length: c.length, line: row, at: col },
    );
  }
  return out;
}

/** The board the blocks make. */
export function slidingBlocksDraw(blocks: readonly SlidingBlocksBlock[]): string {
  const out: string[] = Array(CELLS).fill('.');
  for (const b of blocks)
    for (let k = 0; k < b.length; k++) out[cellOf(b.vertical, b.line, b.at, k)] = b.letter;
  return out.join('');
}

/** The board lettered the one way: the key A, the others B, C, … by their first cells. */
export function slidingBlocksCanonical(board: string): string {
  const names = new Map<string, string>([[SLIDING_BLOCKS_KEY, SLIDING_BLOCKS_KEY]]);
  let out = '';
  for (const ch of board) {
    if (ch !== '.' && !names.has(ch)) names.set(ch, LETTERS[names.size] ?? '?');
    out += ch === '.' ? '.' : names.get(ch);
  }
  return out;
}

const keyOf = (blocks: readonly SlidingBlocksBlock[]) =>
  blocks.find((b) => b.letter === SLIDING_BLOCKS_KEY);

/** Whether the key block's right end is at the exit. */
export const slidingBlocksSolved = (board: string) =>
  board[SLIDING_BLOCKS_EXIT_ROW * SLIDING_BLOCKS_SIZE + SLIDING_BLOCKS_SIZE - 1] ===
  SLIDING_BLOCKS_KEY;

/**
 * Whether a board can start a puzzle: well formed, lettered the one way, at most thirteen
 * blocks, the key two cells across on the exit row, and not already solved.
 */
export function slidingBlocksIsStart(board: string): boolean {
  if (!SlidingBlocksBoard.safeParse(board).success) return false;
  const blocks = slidingBlocksBlocks(board);
  if (!blocks || blocks.length > SLIDING_BLOCKS_MAX_BLOCKS) return false;
  const key = keyOf(blocks);
  if (!key || key.vertical || key.length !== 2 || key.line !== SLIDING_BLOCKS_EXIT_ROW)
    return false;
  return slidingBlocksCanonical(board) === board && !slidingBlocksSolved(board);
}

/**
 * How far a block can slide back and forward from where it is: `[-3, 1]` means up to three
 * cells left (or up) and one right (or down). Null when the board has no such block.
 */
export function slidingBlocksRange(board: string, letter: string): [number, number] | null {
  const b = slidingBlocksBlocks(board)?.find((x) => x.letter === letter);
  if (!b) return null;
  let lo = 0;
  while (b.at + lo - 1 >= 0 && board[cellOf(b.vertical, b.line, b.at + lo - 1, 0)] === '.') lo--;
  let hi = 0;
  while (
    b.at + b.length + hi < SLIDING_BLOCKS_SIZE &&
    board[cellOf(b.vertical, b.line, b.at + b.length + hi, 0)] === '.'
  )
    hi++;
  return [lo, hi];
}

/** Whether the block can slide that far: it is on the board and every cell on the way is free. */
export function slidingBlocksMoveLegal(board: string, move: readonly [string, number]): boolean {
  const [letter, by] = move;
  const range = slidingBlocksRange(board, letter);
  return range !== null && by !== 0 && by >= range[0] && by <= range[1];
}

/** The board after the move (which must be legal). */
export function slidingBlocksApply(board: string, move: readonly [string, number]): string {
  const [letter, by] = move;
  const blocks = slidingBlocksBlocks(board) ?? [];
  return slidingBlocksDraw(blocks.map((b) => (b.letter === letter ? { ...b, at: b.at + by } : b)));
}

// ---------------------------------------------------------------- search

/**
 * A board taken apart for search: the blocks' fixed parts, and a position as one number per
 * block (`at`), coded as one number in base 5 (a block two long has five places).
 */
interface Frame {
  blocks: SlidingBlocksBlock[];
  /** The index of the key block in `blocks`. */
  key: number;
  /** Where every block starts. */
  start: number[];
}

function frameOf(board: string): Frame | null {
  const blocks = slidingBlocksBlocks(board);
  if (!blocks) return null;
  const key = blocks.findIndex((b) => b.letter === SLIDING_BLOCKS_KEY);
  if (key < 0) return null;
  return { blocks, key, start: blocks.map((b) => b.at) };
}

const codeOf = (pos: readonly number[]) => {
  let code = 0;
  for (let i = pos.length - 1; i >= 0; i--) code = code * 5 + (pos[i] as number);
  return code;
};

/** Whether the key block of a position is at the exit. */
const atExit = (frame: Frame, pos: readonly number[]) =>
  pos[frame.key] === SLIDING_BLOCKS_SIZE - (frame.blocks[frame.key]?.length ?? 2);

/**
 * Calls `visit(block, by)` for every slide from a position (by is the signed distance), with
 * `pos` changed to the position after it for the length of the call, then restored.
 */
function slides(frame: Frame, pos: number[], visit: (block: number, by: number) => void) {
  const occupied = new Uint8Array(CELLS);
  const { blocks } = frame;
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i] as SlidingBlocksBlock;
    const at = pos[i] as number;
    for (let k = 0; k < b.length; k++) occupied[cellOf(b.vertical, b.line, at, k)] = 1;
  }
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i] as SlidingBlocksBlock;
    const at = pos[i] as number;
    for (let to = at - 1; to >= 0 && !occupied[cellOf(b.vertical, b.line, to, 0)]; to--) {
      pos[i] = to;
      visit(i, to - at);
    }
    for (
      let end = at + b.length;
      end < SLIDING_BLOCKS_SIZE && !occupied[cellOf(b.vertical, b.line, end, 0)];
      end++
    ) {
      const to = end - b.length + 1;
      pos[i] = to;
      visit(i, to - at);
    }
    pos[i] = at;
  }
}

/**
 * A shortest solution of a board by breadth-first search over the blocks' positions: the moves,
 * `[]` for a solved board. Null when no solution is at most `maxDepth` moves long, or when the
 * search reaches more than `maxStates` positions before it finds one (it gives up rather than
 * run long).
 */
export function slidingBlocksSolution(
  board: string,
  maxDepth = SLIDING_BLOCKS_MAX_DEPTH,
  maxStates = SLIDING_BLOCKS_SEARCH_STATES,
): SlidingBlocksMove[] | null {
  const frame = frameOf(board);
  if (!frame) return null;
  if (atExit(frame, frame.start)) return [];
  const n = frame.blocks.length;
  const seen = new Set<number>([codeOf(frame.start)]);
  // Positions in the order found, flat; with each one's parent, move and depth.
  const flat: number[] = [...frame.start];
  const parent: number[] = [-1];
  const block: number[] = [-1];
  const by: number[] = [0];
  const depth: number[] = [0];
  const pos = new Array<number>(n);
  const path = (last: number): SlidingBlocksMove[] => {
    const out: SlidingBlocksMove[] = [];
    for (let at = last; at > 0; at = parent[at] as number)
      out.unshift([frame.blocks[block[at] as number]?.letter ?? '', by[at] as number]);
    return out;
  };
  for (let q = 0; q < depth.length; q++) {
    const d = depth[q] as number;
    if (d >= maxDepth) return null;
    for (let i = 0; i < n; i++) pos[i] = flat[q * n + i] as number;
    let found = -1;
    let over = false;
    slides(frame, pos, (b, step) => {
      if (found >= 0 || over) return;
      const code = codeOf(pos);
      if (seen.has(code)) return;
      seen.add(code);
      const at = depth.length;
      flat.push(...pos);
      parent.push(q);
      block.push(b);
      by.push(step);
      depth.push(d + 1);
      if (atExit(frame, pos)) found = at;
      else if (at >= maxStates) over = true;
    });
    if (found >= 0) return path(found);
    if (over) return null;
  }
  return null;
}

/** The fewest moves that solve a board, within the search's bounds (see `slidingBlocksSolution`). */
export const slidingBlocksOptimal = (
  board: string,
  maxDepth = SLIDING_BLOCKS_MAX_DEPTH,
  maxStates = SLIDING_BLOCKS_SEARCH_STATES,
) => slidingBlocksSolution(board, maxDepth, maxStates)?.length ?? null;

// ---------------------------------------------------------------- a run

/** The fewest moves of the `index`-th puzzle of a run: rising evenly from the first to the last. */
export function slidingBlocksDepthAt(mode: string, index: number): number {
  const [lo, hi] = SLIDING_BLOCKS_DEPTHS[slidingBlocksModeOf(mode)];
  const i = Math.max(0, Math.min(SLIDING_BLOCKS_PUZZLES - 1, index));
  return lo + Math.round((i * (hi - lo)) / (SLIDING_BLOCKS_PUZZLES - 1));
}

export const slidingBlocksClockMs = (mode: string) =>
  SLIDING_BLOCKS_CLOCK_MS[slidingBlocksModeOf(mode)];

export const slidingBlocksCap = (optimum: number) => SLIDING_BLOCKS_CAP_FACTOR * optimum;

/** Points for a puzzle solved in `moves` whose fewest is `optimum`. */
export const slidingBlocksPointsFor = (moves: number, optimum: number) =>
  moves <= optimum ? 3 : moves <= optimum + 2 ? 2 : 1;

export interface SlidingBlocksReplay {
  /** The first move that is not legal where it is made (its index), or null. */
  illegalAt: number | null;
  /** The first move that slides the block the move before it slid (its index), or null. */
  repeatAt: number | null;
  /** The index of the first move after which the board is solved, or null. */
  solvedAt: number | null;
  /** Where the moves lead (up to the first illegal one). */
  final: string;
}

/** Walk a puzzle's moves from its start. */
export function slidingBlocksReplay(
  p: Pick<SlidingBlocksPuzzle, 'start' | 'moves'>,
): SlidingBlocksReplay {
  let board = p.start;
  let solvedAt: number | null = null;
  let repeatAt: number | null = null;
  for (const [i, m] of p.moves.entries()) {
    if (!slidingBlocksMoveLegal(board, m))
      return { illegalAt: i, repeatAt, solvedAt, final: board };
    if (repeatAt === null && i > 0 && p.moves[i - 1]?.[0] === m[0]) repeatAt = i;
    board = slidingBlocksApply(board, m);
    if (solvedAt === null && slidingBlocksSolved(board)) solvedAt = i;
  }
  return { illegalAt: null, repeatAt, solvedAt, final: board };
}

/** Whether the puzzle's moves solve it (legally, ending as the key reaches the exit). */
export function slidingBlocksPuzzleSolved(p: Pick<SlidingBlocksPuzzle, 'start' | 'moves'>) {
  const r = slidingBlocksReplay(p);
  return r.illegalAt === null && r.solvedAt !== null && r.solvedAt === p.moves.length - 1;
}

/**
 * A puzzle's points, from its replay: 3 in the fewest moves, 2 within two more, 1 otherwise. The
 * fewest is the stated one, which `check` has confirmed by search before a score is taken.
 */
export function slidingBlocksPoints(p: SlidingBlocksPuzzle): number {
  if (p.end !== 'solved' || !slidingBlocksPuzzleSolved(p)) return 0;
  return slidingBlocksPointsFor(p.moves.length, p.optimum);
}

export const slidingBlocksScore = (r: SlidingBlocksResult) =>
  r.puzzles.reduce((s, p) => s + slidingBlocksPoints(p), 0);

/** What is wrong with one puzzle of a result, the `index`-th of its run. */
function puzzleProblems(
  p: SlidingBlocksPuzzle,
  index: number,
  mode: string,
  earlier: ReadonlySet<string>,
): string[] {
  const n = `puzzle ${index + 1}`;
  if (!slidingBlocksIsStart(p.start)) return [`${n} does not start on a puzzle`];
  if (earlier.has(p.start)) return [`${n} repeats an earlier puzzle`];
  const depth = slidingBlocksDepthAt(mode, index);
  if (p.optimum !== depth) return [`${n} is ${p.optimum} moves deep, not the run's ${depth}`];
  // The search goes no deeper than the stated fewest: a shorter solution is found on the way.
  const optimum = slidingBlocksOptimal(p.start, p.optimum);
  if (optimum !== p.optimum) return [`${n} is not solved in ${p.optimum} moves at the fewest`];
  const out: string[] = [];
  if (p.moves.length > slidingBlocksCap(optimum)) out.push(`${n} has more moves than its cap`);
  const r = slidingBlocksReplay(p);
  if (r.illegalAt !== null) out.push(`${n}: move ${r.illegalAt + 1} is not legal`);
  else if (r.repeatAt !== null)
    out.push(`${n}: move ${r.repeatAt + 1} slides the same block again`);
  else if (p.end === 'solved') {
    if (r.solvedAt !== p.moves.length - 1) out.push(`${n} is not solved by its moves`);
  } else if (r.solvedAt !== null) out.push(`${n} reached the exit but is not solved`);
  if (p.end === 'out-of-moves' && p.moves.length !== slidingBlocksCap(optimum))
    out.push(`${n} ran out of moves before its cap`);
  if (p.end === 'out-of-time' && p.totalMs < slidingBlocksClockMs(mode))
    out.push(`${n} ran out of time before its clock`);
  if (p.totalMs > slidingBlocksClockMs(mode)) out.push(`${n} lasted longer than its clock`);
  if (p.planMs !== null && p.planMs > p.totalMs) out.push(`${n} planned for longer than it lasted`);
  if (p.planMs === null && p.moves.length > 0) out.push(`${n} has moves but no first slide`);
  return out;
}

export const slidingBlocks = defineMinigame<SlidingBlocksResult>({
  id: 'sliding-blocks',
  title: 'Sliding blocks',
  blurb:
    'Slide blocks along their tracks to clear the key block a path to the exit, in the fewest moves.',
  group: 'planning',
  modes: [
    {
      id: 'standard',
      label: 'Standard',
      hint: 'Four to eight moves at the fewest; a minute a puzzle.',
    },
    {
      id: 'expert',
      label: 'Expert',
      hint: 'Nine to thirteen moves at the fewest; two minutes a puzzle.',
    },
  ],
  result: SlidingBlocksResult,
  check(result, mode, elapsedMs) {
    const problems: string[] = [];
    const earlier = new Set<string>();
    for (const [i, p] of result.puzzles.entries()) {
      problems.push(...puzzleProblems(p, i, mode, earlier));
      earlier.add(p.start);
      // A bad run is refused on its first problems, without searching the rest.
      if (problems.length >= 3) break;
    }
    const played = result.puzzles.reduce((s, p) => s + p.totalMs, 0);
    if (played > elapsedMs + MINIGAME_GRACE_MS)
      problems.push('the puzzles took longer than the run');
    return problems.slice(0, 3);
  },
  score: (r) => slidingBlocksScore(r),
  scoreUnit: 'points',
  maxElapsedMs: (mode) =>
    COUNTDOWN_MS +
    SLIDING_BLOCKS_PUZZLES * (slidingBlocksClockMs(mode) + SLIDING_BLOCKS_FEEDBACK_MS),
});
