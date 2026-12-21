import {
  TOWER_CAPACITY,
  TOWER_CLOCK_MS,
  TOWER_FEEDBACK_MS,
  TOWER_PUZZLES,
  type TowerArrangement,
  type TowerEnding,
  type TowerMode,
  type TowerMove,
  type TowerPuzzle,
  type TowerResult,
  towerApply,
  towerCap,
  towerDepthAt,
  towerKey,
  towerMoveLegal,
  towerPoints,
  towerSame,
  towerScore,
  towerSpace,
} from '@ipp/contracts';
import { COUNTDOWN_MS, countdownDigit } from '../shell/logic';
import { Rng } from '../shell/rng';

export const FEEDBACK_MS = TOWER_FEEDBACK_MS;
const NOTE_MS = 1200;

const modeOf = (mode: string): TowerMode => (mode === 'tall' ? 'tall' : 'classic');
export const capacities = (mode: string) => TOWER_CAPACITY[modeOf(mode)];

const spaceOf = (mode: string) => towerSpace(modeOf(mode));

export function shortestPath(
  start: TowerArrangement,
  target: TowerArrangement,
  mode: string,
): TowerMove[] {
  const goal = towerKey(target);
  const parent = new Map<string, [string, TowerMove] | null>([[towerKey(start), null]]);
  const queue: TowerArrangement[] = [start];
  for (let q = 0; q < queue.length; q++) {
    const a = queue[q] as TowerArrangement;
    const k = towerKey(a);
    if (k === goal) {
      const out: TowerMove[] = [];
      for (let at = parent.get(k); at; at = parent.get(at[0])) out.unshift(at[1]);
      return out;
    }
    for (let from = 0; from < 3; from++)
      for (let to = 0; to < 3; to++) {
        const m: TowerMove = [from, to];
        if (!towerMoveLegal(a, m, mode)) continue;
        const b = towerApply(a, m);
        if (!parent.has(towerKey(b))) {
          parent.set(towerKey(b), [k, m]);
          queue.push(b);
        }
      }
  }
  throw new Error('target out of reach');
}

export interface PuzzleSpec {
  start: TowerArrangement;
  target: TowerArrangement;
  optimum: number;
}

export function puzzleAt(mode: string, seed: number, index: number): PuzzleSpec {
  const { states } = spaceOf(mode);
  const n = states.length;
  const depth = towerDepthAt(mode, index);
  const pairs = pairsAt(mode, depth);
  if (pairs.length === 0) throw new Error(`no puzzle ${depth} moves deep`);
  const rng = new Rng((seed ^ Math.imul(index + 1, 0x9e3779b1)) >>> 0);
  const i = pairs[rng.int(0, pairs.length - 1)] as number;
  return {
    start: states[Math.floor(i / n)] as TowerArrangement,
    target: states[i % n] as TowerArrangement,
    optimum: depth,
  };
}

const pairCache = new Map<string, Int32Array>();

function pairsAt(mode: string, depth: number): Int32Array {
  const key = `${modeOf(mode)}:${depth}`;
  const cached = pairCache.get(key);
  if (cached) return cached;
  const { dist } = spaceOf(mode);
  let count = 0;
  for (const d of dist) if (d === depth) count++;
  const out = new Int32Array(count);
  for (let i = 0, k = 0; i < dist.length; i++) if (dist[i] === depth) out[k++] = i;
  pairCache.set(key, out);
  return out;
}

export type Phase = 'countdown' | 'puzzle' | 'feedback' | 'over';

export interface RunState {
  mode: string;
  seed: number;
  phase: Phase;
  phaseAt: number;
  frame: number;
  index: number;
  puzzle: PuzzleSpec;
  pegs: TowerArrangement;
  held: number | null;
  moves: TowerMove[];
  firstPickAt: number | null;
  note: { text: string; until: number } | null;
  puzzles: TowerPuzzle[];
}

export type RunAction =
  | { type: 'tick'; now: number }
  | { type: 'peg'; peg: number; now: number }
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
    pegs: puzzle.start,
    held: null,
    moves: [],
    firstPickAt: null,
    note: null,
    puzzles: [],
  };
}

const secondsLeft = (elapsed: number) => Math.ceil((TOWER_CLOCK_MS - elapsed) / 1000);

function begin(s: RunState, index: number, at: number): RunState {
  const puzzle = puzzleAt(s.mode, s.seed, index);
  return {
    ...s,
    phase: 'puzzle',
    phaseAt: at,
    frame: secondsLeft(0),
    index,
    puzzle,
    pegs: puzzle.start,
    held: null,
    moves: [],
    firstPickAt: null,
    note: null,
  };
}

function finish(s: RunState, end: TowerEnding, at: number, moves = s.moves): RunState {
  const totalMs = Math.min(TOWER_CLOCK_MS, Math.max(0, Math.round(at - s.phaseAt)));
  const planMs =
    s.firstPickAt === null ? null : Math.min(totalMs, Math.round(s.firstPickAt - s.phaseAt));
  const done: TowerPuzzle = {
    start: s.puzzle.start,
    target: s.puzzle.target,
    optimum: s.puzzle.optimum,
    moves,
    planMs,
    totalMs,
    end,
  };
  return {
    ...s,
    phase: 'feedback',
    phaseAt: s.phaseAt + totalMs,
    held: null,
    note: null,
    moves,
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
    if (t >= TOWER_CLOCK_MS) return finish(s, 'out-of-time', s.phaseAt + TOWER_CLOCK_MS);
    const frame = secondsLeft(t);
    const note = s.note && now >= s.note.until ? null : s.note;
    return frame === s.frame && note === s.note ? s : { ...s, frame, note };
  }
  if (s.phase === 'feedback' && t >= FEEDBACK_MS) {
    const next = s.index + 1;
    return next >= TOWER_PUZZLES
      ? { ...s, phase: 'over', phaseAt: now }
      : begin(s, next, s.phaseAt + FEEDBACK_MS);
  }
  return s;
}

function tapPeg(s: RunState, peg: number, now: number): RunState {
  if (peg < 0 || peg > 2) return s;
  const label = `Peg ${peg + 1}`;
  if (s.held === null) {
    if (!s.pegs[peg]) return { ...s, note: { text: `${label} is empty`, until: now + NOTE_MS } };
    return { ...s, held: peg, note: null, firstPickAt: s.firstPickAt ?? now };
  }
  if (peg === s.held) return { ...s, held: null, note: null };
  const move: TowerMove = [s.held, peg];
  if (!towerMoveLegal(s.pegs, move, s.mode))
    return { ...s, note: { text: `${label} is full`, until: now + NOTE_MS } };
  const pegs = towerApply(s.pegs, move);
  const moves = [...s.moves, move];
  const next = { ...s, pegs, held: null, note: null };
  if (towerSame(pegs, s.puzzle.target)) return finish(next, 'solved', now, moves);
  if (moves.length >= towerCap(s.puzzle.optimum)) return finish(next, 'out-of-moves', now, moves);
  return { ...next, moves };
}

export function runReducer(s: RunState, a: RunAction): RunState {
  if (s.phase === 'over') return s;
  switch (a.type) {
    case 'tick':
      return tick(s, a.now);
    case 'peg': {
      const t = tick(s, a.now);
      return t.phase === 'puzzle' ? tapPeg(t, a.peg, a.now) : t;
    }
    case 'skip': {
      const t = tick(s, a.now);
      return t.phase === 'puzzle' ? finish(t, 'skipped', a.now) : t;
    }
    case 'stop':
      return { ...s, phase: 'over' };
  }
}

export const resultOf = (s: RunState): TowerResult | null =>
  s.puzzles.length > 0 ? { puzzles: s.puzzles } : null;

export const scoreOf = (s: RunState) =>
  s.puzzles.length > 0 ? towerScore({ puzzles: s.puzzles }, s.mode) : 0;

export const clockMs = (s: RunState) =>
  s.phase === 'puzzle'
    ? s.frame * 1000
    : s.phase === 'countdown'
      ? TOWER_CLOCK_MS
      : TOWER_CLOCK_MS - (s.puzzles.at(-1)?.totalMs ?? 0);

export function markOf(p: TowerPuzzle): string {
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

interface PuzzleReview extends TowerPuzzle {
  points: number;
  extra: number | null;
}

interface TowerSummary {
  score: number;
  puzzles: PuzzleReview[];
  solved: number;
  fewest: number;
  extraMoves: number;
  avgPlanMs: number | null;
  outOfTime: number;
  outOfMoves: number;
  skipped: number;
  advice: string[];
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export function summarize(r: TowerResult, mode: string): TowerSummary {
  const puzzles = r.puzzles.map((p) => ({
    ...p,
    points: towerPoints(p, mode),
    extra: p.end === 'solved' ? Math.max(0, p.moves.length - p.optimum) : null,
  }));
  const solved = puzzles.filter((p) => p.end === 'solved');
  const fewest = solved.filter((p) => p.extra === 0).length;
  const extraMoves = solved.reduce((s, p) => s + (p.extra ?? 0), 0);
  const planned = puzzles.filter((p) => p.planMs !== null);
  const avgPlanMs = mean(planned.map((p) => p.planMs as number));
  const count = (end: TowerEnding) => puzzles.filter((p) => p.end === end).length;
  const s: TowerSummary = {
    score: towerScore(r, mode),
    puzzles,
    solved: solved.length,
    fewest,
    extraMoves,
    avgPlanMs: avgPlanMs === null ? null : Math.round(avgPlanMs),
    outOfTime: count('out-of-time'),
    outOfMoves: count('out-of-moves'),
    skipped: count('skipped'),
    advice: [],
  };
  s.advice = adviceFor(s);
  return s;
}

function planningGrows(puzzles: readonly TowerPuzzle[]): boolean | null {
  const planned = puzzles.filter((p) => p.planMs !== null);
  if (planned.length < 4) return null;
  const depths = planned.map((p) => p.optimum).sort((a, b) => a - b);
  const median = depths[Math.floor(depths.length / 2)] as number;
  const shallow = mean(planned.filter((p) => p.optimum < median).map((p) => p.planMs as number));
  const deep = mean(planned.filter((p) => p.optimum >= median).map((p) => p.planMs as number));
  if (shallow === null || deep === null) return null;
  return deep >= shallow * 1.25 + 500;
}

function adviceFor(s: TowerSummary): string[] {
  const out: string[] = [];
  const grows = planningGrows(s.puzzles);
  const hasty = s.avgPlanMs !== null && s.avgPlanMs < 3000 && s.extraMoves >= 4;
  if (s.fewest === s.puzzles.length && s.puzzles.length === TOWER_PUZZLES)
    out.push(
      'Every puzzle in the fewest moves. Next, make the plan faster: aim to see the whole sequence within ten seconds, or try the four-disc mode.',
    );
  else if (grows === false || hasty)
    out.push(
      `${hasty ? 'Your first moves came fast and cost extra moves later' : 'You took about as long before the first move on deep puzzles as on shallow ones'}. Plan the whole sequence before touching a disc: start from the target's bottom discs, since they must be placed first, and work out what has to be moved out of their way.`,
    );
  else if (s.extraMoves > 0)
    out.push(
      'Extra moves usually come from placing a disc that has to move again. Before each move ask whether that disc is going to its final place; if not, park it where it will not cover a disc you need.',
    );
  if (s.outOfTime > 0)
    out.push(
      `You ran out of time on ${s.outOfTime === 1 ? 'one puzzle' : `${s.outOfTime} puzzles`}. A minute is enough for eight moves when the plan is made first: spend the first fifteen to twenty seconds planning, then move without stopping.`,
    );
  if (s.outOfMoves > 0)
    out.push(
      `${s.outOfMoves === 1 ? 'One puzzle' : `${s.outOfMoves} puzzles`} ran out of moves (the cap is three times the fewest). When you lose the thread, stop and plan again from where the pegs are rather than moving to see what happens.`,
    );
  if (s.skipped > 0 && out.length < 3)
    out.push(
      'A skipped puzzle scores nothing, while a solve in any number of moves scores at least one point: finish it if there is time.',
    );
  return out.slice(0, 3);
}

export const formatSeconds = (ms: number | null) =>
  ms === null ? '–' : `${(ms / 1000).toFixed(1)} s`;
