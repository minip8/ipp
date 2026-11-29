/**
 * Tower planning: coloured discs on three pegs, moved one top disc at a time until the pegs match
 * a target arrangement, in as few moves as possible. The discs are all the same size (any disc
 * may sit on any other); what limits a move is how many discs a peg holds. Each puzzle has a
 * clock and a cap on moves; points go to solving it in the fewest moves or close to them.
 *
 * The rules live here as pure functions (a move, its legality, the fewest moves between two
 * arrangements by breadth-first search over a state space of a few hundred arrangements at
 * most), so the browser plays what the API replays: `check` walks every move of every puzzle,
 * and `score` is computed from that replay, never reported.
 */
import { z } from 'zod';
import { defineMinigame, MINIGAME_GRACE_MS } from './spec';

export const TOWER_MODES = ['classic', 'tall'] as const;
export type TowerMode = (typeof TOWER_MODES)[number];

/** Puzzles in a run. */
export const TOWER_PUZZLES = 10;
/** Each puzzle's clock. */
export const TOWER_CLOCK_MS = 60_000;
/** A puzzle's moves are capped at this many times its fewest. */
export const TOWER_CAP_FACTOR = 3;
/** The pause between puzzles, while the last one's mark shows. */
export const TOWER_FEEDBACK_MS = 1200;
/** The countdown every run opens with (the shell's). */
const COUNTDOWN_MS = 3000;

/** The pegs' capacities in each mode, left to right. */
export const TOWER_CAPACITY: Record<TowerMode, readonly [number, number, number]> = {
  classic: [3, 2, 1],
  tall: [4, 4, 4],
};
/** The discs of each mode, by letter. */
export const TOWER_DISCS: Record<TowerMode, string> = { classic: 'ABC', tall: 'ABCD' };
/**
 * The fewest moves of the first and last puzzles of a run. Classic's 8 is the most its
 * arrangements allow (the farthest two are 8 moves apart; the search in the tests says so);
 * four discs on tall pegs reach 10, but 8 is plenty for a minute.
 */
export const TOWER_DEPTHS: Record<TowerMode, readonly [number, number]> = {
  classic: [2, 8],
  tall: [3, 8],
};

const towerModeOf = (mode: string): TowerMode => (mode === 'tall' ? 'tall' : 'classic');

/** One peg, its discs bottom to top. */
const TowerPeg = z.string().regex(/^[A-D]{0,4}$/);
/** Three pegs, each a string of disc letters from the bottom up: `['AB', 'C', '']`. */
export const TowerArrangement = z.tuple([TowerPeg, TowerPeg, TowerPeg]);
export type TowerArrangement = z.infer<typeof TowerArrangement>;

const TowerPegIndex = z.int().min(0).max(2);
/** A move: the top disc of the first peg onto the second. */
export const TowerMove = z.tuple([TowerPegIndex, TowerPegIndex]);
export type TowerMove = z.infer<typeof TowerMove>;

export const TOWER_ENDINGS = ['solved', 'out-of-moves', 'out-of-time', 'skipped'] as const;
export const TowerEnding = z.enum(TOWER_ENDINGS);
export type TowerEnding = z.infer<typeof TowerEnding>;

const TOWER_MAX_DEPTH = 10;

export const TowerPuzzle = z.object({
  start: TowerArrangement,
  target: TowerArrangement,
  /** The fewest moves from start to target (the API checks it by search). */
  optimum: z.int().min(1).max(TOWER_MAX_DEPTH),
  moves: z.array(TowerMove).max(TOWER_CAP_FACTOR * TOWER_MAX_DEPTH),
  /** From the puzzle appearing to the first pick-up; null when nothing was picked up. */
  planMs: z.int().min(0).max(TOWER_CLOCK_MS).nullable(),
  /** From the puzzle appearing to its end. */
  totalMs: z.int().min(0).max(TOWER_CLOCK_MS),
  end: TowerEnding,
});
export type TowerPuzzle = z.infer<typeof TowerPuzzle>;

export const TowerResult = z.object({
  puzzles: z.array(TowerPuzzle).min(1).max(TOWER_PUZZLES),
});
export type TowerResult = z.infer<typeof TowerResult>;

// ---------------------------------------------------------------- the rules

export const towerKey = (a: readonly string[]) => a.join('|');
export const towerSame = (a: readonly string[], b: readonly string[]) =>
  towerKey(a) === towerKey(b);

/** Whether `a` holds each of the mode's discs once and no peg holds more than it can. */
export function towerIsArrangement(a: readonly string[], mode: string): boolean {
  const m = towerModeOf(mode);
  const caps = TOWER_CAPACITY[m];
  if (a.length !== 3 || a.some((p, i) => p.length > (caps[i] ?? 0))) return false;
  return [...a.join('')].sort().join('') === TOWER_DISCS[m];
}

/** Whether the top disc of `from` may go onto `to`: there is one, and `to` has room. */
export function towerMoveLegal(a: readonly string[], move: readonly number[], mode: string) {
  const [from, to] = move as [number, number];
  const caps = TOWER_CAPACITY[towerModeOf(mode)];
  if (from === to || from < 0 || from > 2 || to < 0 || to > 2) return false;
  return (a[from]?.length ?? 0) > 0 && (a[to]?.length ?? 0) < (caps[to] ?? 0);
}

/** `a` after the move (which must be legal). */
export function towerApply(a: readonly string[], move: readonly number[]): TowerArrangement {
  const [from, to] = move as [number, number];
  const out = [...a] as TowerArrangement;
  const disc = out[from]?.slice(-1) ?? '';
  out[from] = out[from]?.slice(0, -1) ?? '';
  out[to] = (out[to] ?? '') + disc;
  return out;
}

const TOWER_ALL_MOVES: TowerMove[] = [
  [0, 1],
  [0, 2],
  [1, 0],
  [1, 2],
  [2, 0],
  [2, 1],
];

/** Every arrangement one move away. */
export const towerNeighbours = (a: readonly string[], mode: string) =>
  TOWER_ALL_MOVES.filter((m) => towerMoveLegal(a, m, mode)).map((m) => towerApply(a, m));

/** Every arrangement of a mode, and the fewest moves between any two (`dist[i * n + j]`). */
export interface TowerSpace {
  states: TowerArrangement[];
  /** An arrangement's key (`towerKey`) to its place in `states`. */
  index: Map<string, number>;
  dist: Uint8Array;
}

const towerSpaces = new Map<TowerMode, TowerSpace>();

/**
 * The mode's state space (36 or 360 arrangements), found by search from one arrangement, with
 * one breadth-first search per arrangement for the distances. Built on first use and kept.
 */
export function towerSpace(mode: string): TowerSpace {
  const m = towerModeOf(mode);
  const cached = towerSpaces.get(m);
  if (cached) return cached;
  const first: TowerArrangement = [TOWER_DISCS[m], '', ''];
  const index = new Map([[towerKey(first), 0]]);
  const states = [first];
  for (let i = 0; i < states.length; i++)
    for (const b of towerNeighbours(states[i] as TowerArrangement, m))
      if (!index.has(towerKey(b))) {
        index.set(towerKey(b), states.length);
        states.push(b);
      }
  const n = states.length;
  const adj = states.map((a) => towerNeighbours(a, m).map((b) => index.get(towerKey(b)) as number));
  const dist = new Uint8Array(n * n).fill(255);
  const queue = new Int32Array(n);
  for (let s = 0; s < n; s++) {
    const row = s * n;
    dist[row + s] = 0;
    queue[0] = s;
    for (let head = 0, tail = 1; head < tail; head++) {
      const x = queue[head] as number;
      const d = (dist[row + x] as number) + 1;
      for (const y of adj[x] as number[])
        if (dist[row + y] === 255) {
          dist[row + y] = d;
          queue[tail++] = y;
        }
    }
  }
  const space = { states, index, dist };
  towerSpaces.set(m, space);
  return space;
}

/**
 * The fewest moves from `start` to `target` in the mode, by breadth-first search (looked up in
 * the mode's table); null when either is not an arrangement of the mode.
 */
export function towerOptimal(
  start: readonly string[],
  target: readonly string[],
  mode: string,
): number | null {
  if (!towerIsArrangement(start, mode) || !towerIsArrangement(target, mode)) return null;
  const { index, dist, states } = towerSpace(mode);
  const i = index.get(towerKey(start));
  const j = index.get(towerKey(target));
  if (i === undefined || j === undefined) return null;
  const d = dist[i * states.length + j] as number;
  return d === 255 ? null : d;
}

/** The fewest moves of the `index`-th puzzle of a run: rising evenly from the first to the last. */
export function towerDepthAt(mode: string, index: number): number {
  const [lo, hi] = TOWER_DEPTHS[towerModeOf(mode)];
  const i = Math.max(0, Math.min(TOWER_PUZZLES - 1, index));
  return lo + Math.round((i * (hi - lo)) / (TOWER_PUZZLES - 1));
}

export const towerCap = (optimum: number) => TOWER_CAP_FACTOR * optimum;

/** Points for a puzzle solved in `moves` whose fewest is `optimum`. */
export const towerPointsFor = (moves: number, optimum: number) =>
  moves <= optimum ? 3 : moves <= optimum + 2 ? 2 : 1;

export interface TowerReplay {
  /** The first move that is not legal where it is made (its index), or null. */
  illegalAt: number | null;
  /** The index of the first move after which the pegs match the target, or null. */
  reachedAt: number | null;
  /** Where the moves lead (up to the first illegal one). */
  final: TowerArrangement;
}

/** Walk a puzzle's moves from its start. */
export function towerReplay(
  p: Pick<TowerPuzzle, 'start' | 'target' | 'moves'>,
  mode: string,
): TowerReplay {
  let a = [...p.start] as TowerArrangement;
  let reachedAt: number | null = null;
  for (const [i, m] of p.moves.entries()) {
    if (!towerMoveLegal(a, m, mode)) return { illegalAt: i, reachedAt, final: a };
    a = towerApply(a, m);
    if (reachedAt === null && towerSame(a, p.target)) reachedAt = i;
  }
  return { illegalAt: null, reachedAt, final: a };
}

/** Whether the puzzle's moves solve it (legally, ending on the target). */
export function towerSolved(p: Pick<TowerPuzzle, 'start' | 'target' | 'moves'>, mode: string) {
  const r = towerReplay(p, mode);
  return r.illegalAt === null && r.reachedAt !== null && r.reachedAt === p.moves.length - 1;
}

/** A puzzle's points, from its replay: 3 in the fewest moves, 2 within two more, 1 otherwise. */
export function towerPoints(p: TowerPuzzle, mode: string): number {
  if (!towerSolved(p, mode)) return 0;
  const optimum = towerOptimal(p.start, p.target, mode) ?? p.optimum;
  return towerPointsFor(p.moves.length, optimum);
}

export const towerScore = (r: TowerResult, mode: string) =>
  r.puzzles.reduce((s, p) => s + towerPoints(p, mode), 0);

/** What is wrong with one puzzle of a result, the `index`-th of its run. */
function puzzleProblems(p: TowerPuzzle, index: number, mode: string): string[] {
  const n = `puzzle ${index + 1}`;
  if (!towerIsArrangement(p.start, mode)) return [`${n} does not start on an arrangement`];
  if (!towerIsArrangement(p.target, mode)) return [`${n} has no target arrangement`];
  const optimum = towerOptimal(p.start, p.target, mode);
  if (optimum !== p.optimum) return [`${n} is ${optimum} moves deep, not ${p.optimum}`];
  if (optimum !== towerDepthAt(mode, index))
    return [`${n} is ${optimum} moves deep, not the run's ${towerDepthAt(mode, index)}`];
  const out: string[] = [];
  if (p.moves.length > towerCap(optimum)) out.push(`${n} has more moves than its cap`);
  const r = towerReplay(p, mode);
  if (r.illegalAt !== null) out.push(`${n}: move ${r.illegalAt + 1} is not legal`);
  else if (p.end === 'solved') {
    if (r.reachedAt !== p.moves.length - 1) out.push(`${n} is not solved by its moves`);
    else if (p.moves.length < optimum) out.push(`${n} is solved in fewer moves than the fewest`);
  } else if (r.reachedAt !== null) out.push(`${n} reached its target but is not solved`);
  if (p.end === 'out-of-moves' && p.moves.length !== towerCap(optimum))
    out.push(`${n} ran out of moves before its cap`);
  if (p.end === 'out-of-time' && p.totalMs < TOWER_CLOCK_MS)
    out.push(`${n} ran out of time before its clock`);
  if (p.planMs !== null && p.planMs > p.totalMs) out.push(`${n} planned for longer than it lasted`);
  if (p.planMs === null && p.moves.length > 0) out.push(`${n} has moves but no first pick-up`);
  return out;
}

export const tower = defineMinigame<TowerResult>({
  id: 'tower',
  title: 'Tower planning',
  blurb: 'Move coloured discs between pegs to match a target, in as few moves as you can.',
  group: 'planning',
  modes: [
    {
      id: 'classic',
      label: 'Three discs',
      hint: 'Three discs; the pegs hold three, two and one.',
    },
    { id: 'tall', label: 'Four discs', hint: 'Four discs; every peg holds four.' },
  ],
  result: TowerResult,
  check(result, mode, elapsedMs) {
    const problems = result.puzzles.flatMap((p, i) => puzzleProblems(p, i, mode));
    const played = result.puzzles.reduce((s, p) => s + p.totalMs, 0);
    if (played > elapsedMs + MINIGAME_GRACE_MS)
      problems.push('the puzzles took longer than the run');
    return problems.slice(0, 3);
  },
  score: towerScore,
  scoreUnit: 'points',
  maxElapsedMs: () => COUNTDOWN_MS + TOWER_PUZZLES * (TOWER_CLOCK_MS + TOWER_FEEDBACK_MS),
});
