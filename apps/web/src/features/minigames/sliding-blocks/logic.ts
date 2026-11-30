/**
 * Sliding blocks, in the browser: the puzzles of a run (from its seed), the run as a pure
 * reducer driven by the clock and the board, and what the review shows. The rules (a slide, its
 * legality, solved, the fewest moves, the points) are the contract's, so what this plays is what
 * the API replays.
 *
 * A puzzle is dealt by working backwards from the exit: blocks are scattered at random, every
 * position they can reach is found by search, and the positions at the run's depth from a solved
 * one (by a second search, outwards from the solved positions) are the starts on offer. One
 * scatter gives starts at every depth up to its farthest, so few scatters are needed even for
 * the expert puzzles, and the fewest moves are exact by construction.
 */
import {
  SLIDING_BLOCKS_EXIT_ROW,
  SLIDING_BLOCKS_FEEDBACK_MS,
  SLIDING_BLOCKS_KEY,
  SLIDING_BLOCKS_PUZZLES,
  SLIDING_BLOCKS_SIZE,
  type SlidingBlocksBlock,
  type SlidingBlocksEnding,
  type SlidingBlocksMove,
  type SlidingBlocksPuzzle,
  type SlidingBlocksResult,
  slidingBlocksApply,
  slidingBlocksBlocks,
  slidingBlocksCanonical,
  slidingBlocksCap,
  slidingBlocksClockMs,
  slidingBlocksDepthAt,
  slidingBlocksDraw,
  slidingBlocksModeOf,
  slidingBlocksPoints,
  slidingBlocksRange,
  slidingBlocksScore,
  slidingBlocksSolved,
} from '@ipp/contracts';
import { COUNTDOWN_MS, countdownDigit } from '../shell/logic';
import { Rng } from '../shell/rng';

export const FEEDBACK_MS = SLIDING_BLOCKS_FEEDBACK_MS;
/** How long the note of a refused slide stays. */
export const NOTE_MS = 1200;
export const SIZE = SLIDING_BLOCKS_SIZE;
export const EXIT_ROW = SLIDING_BLOCKS_EXIT_ROW;
export const KEY = SLIDING_BLOCKS_KEY;

// ---------------------------------------------------------------- dealing a puzzle

/** A block for the dealer: its axis, length, fixed line and position (no letter yet). */
interface Piece {
  vertical: boolean;
  length: number;
  line: number;
  at: number;
}

/** How many blocks besides the key a first scatter places, by mode. */
const SCATTER: Record<'standard' | 'expert', readonly [number, number]> = {
  standard: [8, 11],
  expert: [10, 12],
};
/** Blocks besides the key, at most: thirteen in all keep a position's code in 32 bits. */
const MAX_OTHERS = 12;
/** The share of blocks three cells long. */
const LONG_SHARE = 0.3;
/** The share of changes to a layout that add a block (the rest take one away or move one). */
const ADD_SHARE = 0.5;
/**
 * A layout whose positions outnumber this is not used. It keeps a deal quick, and being below
 * the contract's search bound it guarantees that the API's search of any start dealt from it
 * ends inside that bound.
 */
const COMPONENT_STATES = 2500;
/** Changes tried on a layout without getting deeper before starting again from a new scatter. */
const CLIMB_STEPS = 40;
/** Layouts explored for one puzzle at most (a few hundred are ever needed; the tests say so). */
const MAX_STEPS = 5000;

const cellOf = (p: Piece, k: number) =>
  p.vertical ? (p.at + k) * SIZE + p.line : p.line * SIZE + p.at + k;

function occupancy(pieces: readonly Piece[]): Uint8Array {
  const taken = new Uint8Array(SIZE * SIZE);
  for (const p of pieces) for (let k = 0; k < p.length; k++) taken[cellOf(p, k)] = 1;
  return taken;
}

/** A block of random shape at a random free place, or null when the draw does not fit. */
function randomPiece(rng: Rng, taken: Uint8Array): Piece | null {
  const vertical = rng.chance(0.5);
  const length = rng.chance(LONG_SHARE) ? 3 : 2;
  const line = rng.int(0, SIZE - 1);
  // A block across the exit row could only ever sit in the key's way, or uselessly behind it.
  if (!vertical && line === EXIT_ROW) return null;
  const p = { vertical, length, line, at: rng.int(0, SIZE - length) };
  for (let k = 0; k < length; k++) if (taken[cellOf(p, k)]) return null;
  return p;
}

/** Blocks at random: the key somewhere on the exit row (always first), the rest wherever they fit. */
function scatter(rng: Rng, mode: string): Piece[] {
  const [lo, hi] = SCATTER[slidingBlocksModeOf(mode)];
  const want = rng.int(lo, hi);
  const pieces: Piece[] = [
    { vertical: false, length: 2, line: EXIT_ROW, at: rng.int(0, SIZE - 2) },
  ];
  for (let tries = 0; pieces.length <= want && tries < 300; tries++) {
    const p = randomPiece(rng, occupancy(pieces));
    if (p) pieces.push(p);
  }
  return pieces;
}

/** One small change to a layout: a block added, taken away, or put somewhere else. */
function mutate(rng: Rng, pieces: readonly Piece[]): Piece[] {
  const out = [...pieces];
  const r = rng.float();
  if ((r < ADD_SHARE || out.length < 4) && out.length <= MAX_OTHERS) {
    for (let tries = 0; tries < 30; tries++) {
      const p = randomPiece(rng, occupancy(out));
      if (p) return [...out, p];
    }
    return out;
  }
  const i = rng.int(1, out.length - 1);
  out.splice(i, 1);
  if (r < ADD_SHARE + (1 - ADD_SHARE) / 2) return out;
  for (let tries = 0; tries < 30; tries++) {
    const p = randomPiece(rng, occupancy(out));
    if (p) return [...out, p];
  }
  return out;
}

interface Component {
  n: number;
  count: number;
  /** Every position reachable from the layout, flat: one byte per block, the key's first. */
  pos: Uint8Array;
  /** The fewest moves from each position to one with the key at the exit; -1 where there is none. */
  toExit: Int16Array;
  /** The largest of `toExit`. */
  deepest: number;
}

const POW5 = Array.from({ length: MAX_OTHERS + 1 }, (_, i) => 5 ** i);
const TABLE_BITS = 14;
const TABLE_MASK = (1 << TABLE_BITS) - 1;

/**
 * Every position a layout can reach, by breadth-first search, then how far each is from the
 * exit, by a second search outwards from every position with the key there (a slide can be
 * slid back, so the distance either way is the same). Null when there are more than the bound.
 * Positions are coded in base 5 and kept in an open hash table: this runs a few hundred times
 * per deal, so it is written for speed rather than shared with the contract's search.
 */
function explore(pieces: readonly Piece[]): Component | null {
  const n = pieces.length;
  const room = COMPONENT_STATES + 64;
  const len = pieces.map((p) => p.length);
  const stride = pieces.map((p) => (p.vertical ? SIZE : 1));
  const base = pieces.map((p) => (p.vertical ? p.line : p.line * SIZE));
  const pos = new Uint8Array(room * n);
  const codes = new Int32Array(room);
  const table = new Int32Array(1 << TABLE_BITS).fill(-1);
  const offsets = new Int32Array(room + 1);
  let edges = new Int32Array(room * 12);
  let edgeCount = 0;
  let count = 0;
  const taken = new Uint8Array(SIZE * SIZE);

  const add = (from: number, block: number, to: number, code: number) => {
    let h = Math.imul(code, 0x9e3779b1) >>> (32 - TABLE_BITS);
    let at = table[h] as number;
    while (at !== -1 && codes[at] !== code) {
      h = (h + 1) & TABLE_MASK;
      at = table[h] as number;
    }
    if (at === -1) {
      at = count++;
      table[h] = at;
      codes[at] = code;
      if (from >= 0) {
        pos.copyWithin(at * n, from * n, from * n + n);
        pos[at * n + block] = to;
      }
    }
    if (from >= 0) {
      if (edgeCount === edges.length) {
        const grown = new Int32Array(edges.length * 2);
        grown.set(edges);
        edges = grown;
      }
      edges[edgeCount++] = at;
    }
  };

  let startCode = 0;
  for (let i = 0; i < n; i++) {
    pos[i] = (pieces[i] as Piece).at;
    startCode += (pieces[i] as Piece).at * (POW5[i] as number);
  }
  add(-1, 0, 0, startCode);
  for (let q = 0; q < count; q++) {
    taken.fill(0);
    const row = q * n;
    for (let i = 0; i < n; i++) {
      const p = pos[row + i] as number;
      for (let k = 0; k < (len[i] as number); k++)
        taken[(base[i] as number) + (p + k) * (stride[i] as number)] = 1;
    }
    offsets[q] = edgeCount;
    const code = codes[q] as number;
    for (let i = 0; i < n; i++) {
      const p = pos[row + i] as number;
      const b = base[i] as number;
      const st = stride[i] as number;
      const l = len[i] as number;
      const w = POW5[i] as number;
      for (let to = p - 1; to >= 0 && !taken[b + to * st]; to--)
        add(q, i, to, (code + (to - p) * w) | 0);
      for (let end = p + l; end < SIZE && !taken[b + end * st]; end++)
        add(q, i, end - l + 1, (code + (end - l + 1 - p) * w) | 0);
    }
    if (count > COMPONENT_STATES) return null;
  }
  offsets[count] = edgeCount;

  const exitAt = SIZE - 2;
  const toExit = new Int16Array(count).fill(-1);
  const queue = new Int32Array(count);
  let tail = 0;
  for (let s = 0; s < count; s++)
    if (pos[s * n] === exitAt) {
      toExit[s] = 0;
      queue[tail++] = s;
    }
  let deepest = tail > 0 ? 0 : -1;
  for (let head = 0; head < tail; head++) {
    const x = queue[head] as number;
    const d = (toExit[x] as number) + 1;
    for (let e = offsets[x] as number; e < (offsets[x + 1] as number); e++) {
      const y = edges[e] as number;
      if (toExit[y] === -1) {
        toExit[y] = d;
        deepest = d;
        queue[tail++] = y;
      }
    }
  }
  return { n, count, pos, toExit, deepest };
}

/** The layout of a position of a component. */
const layoutAt = (pieces: readonly Piece[], c: Component, s: number): Piece[] =>
  pieces.map((p, i) => ({ ...p, at: c.pos[s * c.n + i] as number }));

/** The board of a layout, lettered the one way. */
const boardOf = (pieces: readonly Piece[]) =>
  slidingBlocksCanonical(
    slidingBlocksDraw(pieces.map((p, i) => ({ ...p, letter: 'ABCDEFGHIJKLM'[i] as string }))),
  );

export interface PuzzleSpec {
  start: string;
  optimum: number;
}

/**
 * The `index`-th puzzle of a run, the run's depth from the exit at the fewest, and none of
 * `earlier` (the run's puzzles before it). A function of the mode, seed, index and those alone.
 *
 * Random layouts deep enough for the expert puzzles are rare, so a layout is improved by a
 * climb: one block added, taken away or moved, kept when the layout's farthest position from
 * the exit is no nearer, until that is at least the depth wanted. Then a position exactly that
 * far is dealt.
 */
export function puzzleAt(
  mode: string,
  seed: number,
  index: number,
  earlier: readonly string[] = [],
): PuzzleSpec {
  const key = `${slidingBlocksModeOf(mode)}:${seed}:${index}:${earlier.join(',')}`;
  const cached = dealt.get(key);
  if (cached) return cached;
  const p = deal(mode, seed, index, earlier);
  if (dealt.size >= 32) dealt.clear();
  dealt.set(key, p);
  return p;
}

/**
 * Puzzles already dealt. A deal of an expert puzzle takes a few tens of milliseconds, so the
 * play screen deals the next one while the last one's mark shows, and the run finds it here.
 */
const dealt = new Map<string, PuzzleSpec>();

function deal(mode: string, seed: number, index: number, earlier: readonly string[]): PuzzleSpec {
  const depth = slidingBlocksDepthAt(mode, index);
  const rng = new Rng((seed ^ Math.imul(index + 1, 0x9e3779b1)) >>> 0);
  const avoid = new Set(earlier);
  let pieces: Piece[] = [];
  let best: Component | null = null;
  let since = 0;
  for (let step = 0; step < MAX_STEPS; step++) {
    if (best && best.deepest >= depth) {
      const at: number[] = [];
      for (let s = 0; s < best.count; s++) if (best.toExit[s] === depth) at.push(s);
      const start = boardOf(layoutAt(pieces, best, rng.pick(at)));
      if (!avoid.has(start)) return { start, optimum: depth };
      best = null;
    }
    if (!best || best.deepest < 0 || since >= CLIMB_STEPS) {
      // A new scatter; one that is too free or never reaches the exit is not climbed from.
      pieces = scatter(rng, mode);
      best = explore(pieces);
      since = 0;
      continue;
    }
    const next = mutate(rng, pieces);
    const c = explore(next);
    since++;
    if (c && c.deepest >= best.deepest) {
      if (c.deepest > best.deepest) since = 0;
      // Go on from the farthest position: the puzzle this layout would deal.
      let far = 0;
      for (let s = 0; s < c.count; s++) if (c.toExit[s] === c.deepest) far = s;
      pieces = layoutAt(next, c, far);
      best = c;
    }
  }
  throw new Error(`no puzzle ${depth} moves deep`);
}

/** The first `count` puzzles of a run, each dealt knowing the ones before it, as the run deals them. */
export function runPuzzles(mode: string, seed: number, count = SLIDING_BLOCKS_PUZZLES) {
  const out: PuzzleSpec[] = [];
  for (let i = 0; i < count; i++)
    out.push(
      puzzleAt(
        mode,
        seed,
        i,
        out.map((p) => p.start),
      ),
    );
  return out;
}

/** The most positions a dealt puzzle's layout has: below the contract's search bound. */
export const DEAL_STATES = COMPONENT_STATES;

// ---------------------------------------------------------------- the board, for the screen

export interface Block extends SlidingBlocksBlock {
  /** The block's top row and left column. */
  row: number;
  col: number;
}

/** The blocks of a board with their places on it, the key first. */
export function blocksOf(board: string): Block[] {
  const blocks = slidingBlocksBlocks(board) ?? [];
  return blocks.map((b) => ({
    ...b,
    row: b.vertical ? b.at : b.line,
    col: b.vertical ? b.line : b.at,
  }));
}

/** The cells a block can slide to cover, with the slide that gets it there. */
export function destinations(board: string, letter: string): { cell: number; by: number }[] {
  const b = blocksOf(board).find((x) => x.letter === letter);
  const range = slidingBlocksRange(board, letter);
  if (!b || !range) return [];
  const out: { cell: number; by: number }[] = [];
  const cellAt = (along: number) => (b.vertical ? along * SIZE + b.line : b.line * SIZE + along);
  for (let by = range[0]; by < 0; by++) out.push({ cell: cellAt(b.at + by), by });
  for (let by = 1; by <= range[1]; by++) out.push({ cell: cellAt(b.at + b.length - 1 + by), by });
  return out;
}

/** "B ↓2": a move in a line of moves. */
export function moveText(board: string, [letter, by]: SlidingBlocksMove): string {
  const b = blocksOf(board).find((x) => x.letter === letter);
  const arrow = b?.vertical ? (by < 0 ? '↑' : '↓') : by < 0 ? '←' : '→';
  // A no-break space: a line of moves wraps between moves, never inside one.
  return `${letter}\u00a0${arrow}${Math.abs(by)}`;
}

/** A line of moves from a start, each named on the board it is made on. */
export function movesText(start: string, moves: readonly SlidingBlocksMove[]): string[] {
  let board = start;
  return moves.map((m) => {
    const text = moveText(board, m);
    board = slidingBlocksApply(board, m);
    return text;
  });
}

// ---------------------------------------------------------------- the run

export type Phase = 'countdown' | 'puzzle' | 'feedback' | 'over';

export interface RunState {
  mode: string;
  seed: number;
  phase: Phase;
  /** When the phase began (`performance.now()`). */
  phaseAt: number;
  /** The countdown's digit, or the seconds left on the puzzle's clock. */
  frame: number;
  /** The puzzle being played (the last one, between puzzles and at the end). */
  index: number;
  puzzle: PuzzleSpec;
  board: string;
  /** The block picked to slide. */
  selected: string | null;
  moves: SlidingBlocksMove[];
  /** When the first block of the puzzle was slid. */
  firstSlideAt: number | null;
  /** A refused slide: what to say, and until when. */
  note: { text: string; until: number } | null;
  /** Every puzzle finished, in order. */
  puzzles: SlidingBlocksPuzzle[];
}

export type Direction = 'left' | 'right' | 'up' | 'down';

export type RunAction =
  | { type: 'tick'; now: number }
  /** Pick a block to slide (again to put it down), or none. */
  | { type: 'select'; block: string | null; now: number }
  /** Slide a block this far along its axis. */
  | { type: 'slide'; block: string; by: number; now: number }
  /** The picked block one cell this way (an arrow key). */
  | { type: 'nudge'; dir: Direction; now: number }
  | { type: 'skip'; now: number }
  | { type: 'stop' };

export function initRun(mode: string, seed: number, now: number): RunState {
  const puzzle = puzzleAt(mode, seed, 0);
  return {
    mode,
    seed,
    phase: 'countdown',
    phaseAt: now,
    frame: 3,
    index: 0,
    puzzle,
    board: puzzle.start,
    selected: null,
    moves: [],
    firstSlideAt: null,
    note: null,
    puzzles: [],
  };
}

const secondsLeft = (mode: string, elapsed: number) =>
  Math.ceil((slidingBlocksClockMs(mode) - elapsed) / 1000);

function begin(s: RunState, index: number, at: number): RunState {
  const puzzle = puzzleAt(
    s.mode,
    s.seed,
    index,
    s.puzzles.map((p) => p.start),
  );
  return {
    ...s,
    phase: 'puzzle',
    phaseAt: at,
    frame: secondsLeft(s.mode, 0),
    index,
    puzzle,
    board: puzzle.start,
    selected: null,
    moves: [],
    firstSlideAt: null,
    note: null,
  };
}

function finish(s: RunState, end: SlidingBlocksEnding, at: number): RunState {
  const clock = slidingBlocksClockMs(s.mode);
  const totalMs = Math.min(clock, Math.max(0, Math.round(at - s.phaseAt)));
  const planMs =
    s.firstSlideAt === null ? null : Math.min(totalMs, Math.round(s.firstSlideAt - s.phaseAt));
  const done: SlidingBlocksPuzzle = {
    start: s.puzzle.start,
    optimum: s.puzzle.optimum,
    moves: s.moves,
    planMs,
    totalMs,
    end,
  };
  return {
    ...s,
    phase: 'feedback',
    phaseAt: s.phaseAt + totalMs,
    selected: null,
    note: null,
    puzzles: [...s.puzzles, done],
  };
}

function tick(s: RunState, now: number): RunState {
  const t = now - s.phaseAt;
  if (s.phase === 'countdown') {
    const digit = countdownDigit(t);
    if (digit === null) return begin(s, 0, s.phaseAt + COUNTDOWN_MS);
    return digit === s.frame ? s : { ...s, frame: digit };
  }
  if (s.phase === 'puzzle') {
    const clock = slidingBlocksClockMs(s.mode);
    if (t >= clock) return finish(s, 'out-of-time', s.phaseAt + clock);
    const frame = secondsLeft(s.mode, t);
    const note = s.note && now >= s.note.until ? null : s.note;
    return frame === s.frame && note === s.note ? s : { ...s, frame, note };
  }
  if (s.phase === 'feedback' && t >= FEEDBACK_MS) {
    const next = s.index + 1;
    return next >= SLIDING_BLOCKS_PUZZLES
      ? { ...s, phase: 'over', phaseAt: now }
      : begin(s, next, s.phaseAt + FEEDBACK_MS);
  }
  return s;
}

const noted = (s: RunState, text: string, now: number): RunState => ({
  ...s,
  note: { text, until: now + NOTE_MS },
});

/**
 * Slide a block. Sliding the block slid last is the same move made longer (or undone, when it
 * comes back to where it was): arrow keys move one cell at a time, and a slide in steps counts
 * once.
 */
function slide(s: RunState, block: string, by: number, now: number): RunState {
  const range = slidingBlocksRange(s.board, block);
  if (!range || by === 0) return s;
  if (by < range[0] || by > range[1]) return noted(s, `${block} is blocked that way`, now);
  const board = slidingBlocksApply(s.board, [block, by]);
  const last = s.moves.at(-1);
  let moves: SlidingBlocksMove[];
  if (last && last[0] === block) {
    const total = last[1] + by;
    moves = total === 0 ? s.moves.slice(0, -1) : [...s.moves.slice(0, -1), [block, total]];
  } else moves = [...s.moves, [block, by]];
  const next: RunState = {
    ...s,
    board,
    moves,
    selected: block,
    note: null,
    firstSlideAt: s.firstSlideAt ?? now,
  };
  if (slidingBlocksSolved(board)) return finish(next, 'solved', now);
  if (moves.length >= slidingBlocksCap(s.puzzle.optimum)) return finish(next, 'out-of-moves', now);
  return next;
}

function nudge(s: RunState, dir: Direction, now: number): RunState {
  if (s.selected === null) return noted(s, 'Pick a block first', now);
  const b = blocksOf(s.board).find((x) => x.letter === s.selected);
  if (!b) return s;
  const across = dir === 'left' || dir === 'right';
  if (across === b.vertical)
    return noted(s, `${b.letter} slides ${b.vertical ? 'up and down' : 'left and right'}`, now);
  return slide(s, b.letter, dir === 'left' || dir === 'up' ? -1 : 1, now);
}

function select(s: RunState, block: string | null): RunState {
  if (block !== null && !blocksOf(s.board).some((b) => b.letter === block)) return s;
  return { ...s, selected: block === s.selected ? null : block, note: null };
}

export function runReducer(s: RunState, a: RunAction): RunState {
  if (s.phase === 'over') return s;
  if (a.type === 'stop')
    // The puzzle being played is dropped: only finished ones are reported.
    return { ...s, phase: 'over' };
  // The clock first: a slide after it ran out is too late.
  const t = tick(s, a.now);
  if (a.type === 'tick' || t.phase !== 'puzzle') return t;
  switch (a.type) {
    case 'select':
      return select(t, a.block);
    case 'slide':
      return slide(t, a.block, a.by, a.now);
    case 'nudge':
      return nudge(t, a.dir, a.now);
    case 'skip':
      return finish(t, 'skipped', a.now);
  }
}

/**
 * Deal the puzzle the run will move to next, so that it is ready when the run gets there: the
 * play screen calls it in the pauses (the countdown, a mark), when a few tens of milliseconds
 * go unseen. It deals what `begin` will ask for, with the same puzzles before it.
 */
export function dealNext(s: RunState): void {
  if (s.phase === 'countdown' && SLIDING_BLOCKS_PUZZLES > 1)
    puzzleAt(s.mode, s.seed, 1, [s.puzzle.start]);
  else if (s.phase === 'feedback' && s.index + 1 < SLIDING_BLOCKS_PUZZLES)
    puzzleAt(
      s.mode,
      s.seed,
      s.index + 1,
      s.puzzles.map((p) => p.start),
    );
}

/** What the run reports: null when it was stopped before a puzzle was finished. */
export const resultOf = (s: RunState): SlidingBlocksResult | null =>
  s.puzzles.length > 0 ? { puzzles: s.puzzles } : null;

/** The running score, the spec's own. */
export const scoreOf = (s: RunState) =>
  s.puzzles.length > 0 ? slidingBlocksScore({ puzzles: s.puzzles }) : 0;

/** What the puzzle's clock shows, to the second: what was left when the last one ended, between puzzles. */
export function clockMs(s: RunState): number {
  const clock = slidingBlocksClockMs(s.mode);
  return s.phase === 'puzzle'
    ? s.frame * 1000
    : s.phase === 'countdown'
      ? clock
      : clock - (s.puzzles.at(-1)?.totalMs ?? 0);
}

// ---------------------------------------------------------------- marks and the review

/** The short mark after a puzzle: "Solved in 6, the fewest". */
export function markOf(p: SlidingBlocksPuzzle): string {
  const n = p.moves.length;
  if (p.end === 'solved') {
    const extra = n - p.optimum;
    return extra <= 0
      ? `Solved in ${n}, the fewest`
      : `Solved in ${n}, ${extra} more than the fewest`;
  }
  if (p.end === 'out-of-moves') return 'Out of moves';
  if (p.end === 'out-of-time') return 'Out of time';
  return 'Skipped';
}

export interface PuzzleReview extends SlidingBlocksPuzzle {
  points: number;
  extra: number | null;
}

export interface SlidingBlocksSummary {
  score: number;
  puzzles: PuzzleReview[];
  solved: number;
  fewest: number;
  /** Moves past the fewest, over the puzzles solved. */
  extraMoves: number;
  /** Average time to the first slide, over puzzles where a block was slid. */
  avgPlanMs: number | null;
  outOfTime: number;
  outOfMoves: number;
  skipped: number;
  advice: string[];
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export function summarize(r: SlidingBlocksResult, mode: string): SlidingBlocksSummary {
  const puzzles = r.puzzles.map((p) => ({
    ...p,
    points: slidingBlocksPoints(p),
    extra: p.end === 'solved' ? Math.max(0, p.moves.length - p.optimum) : null,
  }));
  const solved = puzzles.filter((p) => p.end === 'solved');
  const planned = puzzles.filter((p) => p.planMs !== null);
  const avgPlanMs = mean(planned.map((p) => p.planMs as number));
  const count = (end: SlidingBlocksEnding) => puzzles.filter((p) => p.end === end).length;
  const s: SlidingBlocksSummary = {
    score: slidingBlocksScore(r),
    puzzles,
    solved: solved.length,
    fewest: solved.filter((p) => p.extra === 0).length,
    extraMoves: solved.reduce((sum, p) => sum + (p.extra ?? 0), 0),
    avgPlanMs: avgPlanMs === null ? null : Math.round(avgPlanMs),
    outOfTime: count('out-of-time'),
    outOfMoves: count('out-of-moves'),
    skipped: count('skipped'),
    advice: [],
  };
  s.advice = adviceFor(s, mode);
  return s;
}

function adviceFor(s: SlidingBlocksSummary, mode: string): string[] {
  const out: string[] = [];
  const hasty = s.avgPlanMs !== null && s.avgPlanMs < 3000 && s.extraMoves >= 4;
  if (s.fewest === s.puzzles.length && s.puzzles.length === SLIDING_BLOCKS_PUZZLES)
    out.push(
      slidingBlocksModeOf(mode) === 'expert'
        ? 'Every puzzle in the fewest moves. Next, make the plan faster: aim to see the whole sequence before the first slide.'
        : 'Every puzzle in the fewest moves. Try the expert mode: the same idea, twice as deep.',
    );
  else if (hasty)
    out.push(
      'Your first slides came fast and cost extra moves later. Work backwards before touching a block: which blocks stand in the key block’s row, where must each go to clear it, and what is in their way?',
    );
  else if (s.extraMoves > 0)
    out.push(
      'Extra moves usually come from sliding a block only part of the way and coming back to it. When a block has to move, slide it as far as the plan needs in one go, and compare your moves with the shortest solution under each puzzle.',
    );
  if (s.outOfTime > 0)
    out.push(
      `You ran out of time on ${s.outOfTime === 1 ? 'one puzzle' : `${s.outOfTime} puzzles`}. Find the chain first: the blocks in the key block’s row, then the blocks that stop those from moving, and so on until a block is free to go.`,
    );
  if (s.outOfMoves > 0)
    out.push(
      `${s.outOfMoves === 1 ? 'One puzzle' : `${s.outOfMoves} puzzles`} ran out of moves (the cap is three times the fewest). When you lose the thread, stop and plan again from where the blocks are rather than sliding to see what happens.`,
    );
  if (s.skipped > 0 && out.length < 3)
    out.push(
      'A skipped puzzle scores nothing, while a solve in any number of moves scores at least one point: finish it if there is time.',
    );
  return out.slice(0, 3);
}

export const formatSeconds = (ms: number | null) =>
  ms === null ? '–' : `${(ms / 1000).toFixed(1)} s`;
