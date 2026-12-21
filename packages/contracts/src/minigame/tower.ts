/**
 * Tower planning: coloured discs on three pegs, moved one top disc at a time until the pegs match
 * a target arrangement, in as few moves as possible.
 */
import { z } from 'zod';
import { defineMinigame, MINIGAME_GRACE_MS } from './spec';

const TOWER_MODES = ['classic', 'tall'] as const;
export type TowerMode = (typeof TOWER_MODES)[number];

export const TOWER_PUZZLES = 10;
export const TOWER_CLOCK_MS = 60_000;
const TOWER_CAP_FACTOR = 3;
export const TOWER_FEEDBACK_MS = 1200;
const COUNTDOWN_MS = 3000;

export const TOWER_CAPACITY: Record<TowerMode, readonly [number, number, number]> = {
  classic: [3, 2, 1],
  tall: [4, 4, 4],
};
const TOWER_DISCS: Record<TowerMode, string> = { classic: 'ABC', tall: 'ABCD' };
export const TOWER_DEPTHS: Record<TowerMode, readonly [number, number]> = {
  classic: [2, 8],
  tall: [3, 8],
};

const towerModeOf = (mode: string): TowerMode => (mode === 'tall' ? 'tall' : 'classic');

const TowerPeg = z.string().regex(/^[A-D]{0,4}$/);
export const TowerArrangement = z.tuple([TowerPeg, TowerPeg, TowerPeg]);
export type TowerArrangement = z.infer<typeof TowerArrangement>;

const TowerPegIndex = z.int().min(0).max(2);
export const TowerMove = z.tuple([TowerPegIndex, TowerPegIndex]);
export type TowerMove = z.infer<typeof TowerMove>;

const TOWER_ENDINGS = ['solved', 'out-of-moves', 'out-of-time', 'skipped'] as const;
export const TowerEnding = z.enum(TOWER_ENDINGS);
export type TowerEnding = z.infer<typeof TowerEnding>;

const TOWER_MAX_DEPTH = 10;

export const TowerPuzzle = z.object({
  start: TowerArrangement,
  target: TowerArrangement,
  optimum: z.int().min(1).max(TOWER_MAX_DEPTH),
  moves: z.array(TowerMove).max(TOWER_CAP_FACTOR * TOWER_MAX_DEPTH),
  planMs: z.int().min(0).max(TOWER_CLOCK_MS).nullable(),
  totalMs: z.int().min(0).max(TOWER_CLOCK_MS),
  end: TowerEnding,
});
export type TowerPuzzle = z.infer<typeof TowerPuzzle>;

export const TowerResult = z.object({
  puzzles: z.array(TowerPuzzle).min(1).max(TOWER_PUZZLES),
});
export type TowerResult = z.infer<typeof TowerResult>;

export const towerKey = (a: readonly string[]) => a.join('|');
export const towerSame = (a: readonly string[], b: readonly string[]) =>
  towerKey(a) === towerKey(b);

export function towerIsArrangement(a: readonly string[], mode: string): boolean {
  const m = towerModeOf(mode);
  const caps = TOWER_CAPACITY[m];
  if (a.length !== 3 || a.some((p, i) => p.length > (caps[i] ?? 0))) return false;
  return [...a.join('')].sort().join('') === TOWER_DISCS[m];
}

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

const towerNeighbours = (a: readonly string[], mode: string) =>
  TOWER_ALL_MOVES.filter((m) => towerMoveLegal(a, m, mode)).map((m) => towerApply(a, m));

interface TowerSpace {
  states: TowerArrangement[];
  index: Map<string, number>;
  dist: Uint8Array;
}

const towerSpaces = new Map<TowerMode, TowerSpace>();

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

export function towerDepthAt(mode: string, index: number): number {
  const [lo, hi] = TOWER_DEPTHS[towerModeOf(mode)];
  const i = Math.max(0, Math.min(TOWER_PUZZLES - 1, index));
  return lo + Math.round((i * (hi - lo)) / (TOWER_PUZZLES - 1));
}

export const towerCap = (optimum: number) => TOWER_CAP_FACTOR * optimum;

const towerPointsFor = (moves: number, optimum: number) =>
  moves <= optimum ? 3 : moves <= optimum + 2 ? 2 : 1;

interface TowerReplay {
  illegalAt: number | null;
  reachedAt: number | null;
  final: TowerArrangement;
}

function towerReplay(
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

function towerSolved(p: Pick<TowerPuzzle, 'start' | 'target' | 'moves'>, mode: string) {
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
