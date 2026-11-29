/**
 * Target number, in the browser: the deck of ten puzzles (from the run's seed, each solvable and
 * harder than the one before), the run as a pure reducer driven by the clock, the taps and the
 * keys, and what the review shows. The arithmetic and the replay of a solve are the contract's,
 * so what this plays is what the API accepts.
 */
import {
  TARGET_NUMBER_FAST_MS,
  TARGET_NUMBER_FEEDBACK_MS,
  TARGET_NUMBER_PUZZLE_MS,
  TARGET_NUMBER_PUZZLES,
  TARGET_NUMBER_SKIP_AFTER_MS,
  type TargetNumberOp,
  type TargetNumberPuzzle,
  type TargetNumberRat,
  type TargetNumberResult,
  type TargetNumberStep,
  targetNumberApply,
  targetNumberEq,
  targetNumberFormat,
  targetNumberParse,
  targetNumberRanges,
  targetNumberRat,
  targetNumberScore,
} from '@ipp/contracts';
import { COUNTDOWN_MS, countdownDigit } from '../shell/logic';
import { Rng } from '../shell/rng';
import {
  combineExpr,
  difficulty,
  type Expr,
  Expressions,
  formatExpr,
  numExpr,
  reachableIn,
  type Solved,
  simplest,
  summaryOf,
} from './solver';

export const PUZZLE_MS = TARGET_NUMBER_PUZZLE_MS;
export const SKIP_AFTER_MS = TARGET_NUMBER_SKIP_AFTER_MS;
export const FEEDBACK_MS = TARGET_NUMBER_FEEDBACK_MS;
export const FAST_MS = TARGET_NUMBER_FAST_MS;

// ---------------------------------------------------------------- the deck

export interface Puzzle {
  numbers: number[];
  target: number;
  /** The solver's grade (`difficulty`): higher is harder. */
  difficulty: number;
}

/** Solvable candidates drawn per run, of which ten spread from easiest to hardest are kept. */
const POOL = 30;

/**
 * The ten puzzles of a run. Candidates are drawn until there are thirty distinct solvable ones
 * (a mixed target is drawn among the whole numbers in range the four numbers can make, so every
 * candidate is solvable by construction), sorted by difficulty, and ten picked evenly from the
 * easiest to the hardest.
 */
export function deckFor(mode: string, seed: number): Puzzle[] {
  const rng = new Rng((seed ^ 0x5eed24) >>> 0);
  const {
    numbers: [lo, hi],
    target: [tlo, thi],
  } = targetNumberRanges(mode);
  const pool: (Puzzle & { order: number })[] = [];
  const seen = new Set<string>();
  for (let tries = 0; pool.length < POOL && tries < 2000; tries++) {
    const numbers = [rng.int(lo, hi), rng.int(lo, hi), rng.int(lo, hi), rng.int(lo, hi)];
    // One enumeration per draw at most, and none for a set already seen.
    let enumerated: Expressions | null = null;
    const exprs = () => {
      enumerated ??= new Expressions(numbers);
      return enumerated;
    };
    let target = tlo;
    if (tlo !== thi) {
      const reachable = reachableIn(numbers, tlo, thi, exprs);
      if (reachable.length === 0) continue;
      target = rng.pick(reachable);
    }
    const key = `${[...numbers].sort((a, b) => a - b).join(',')}=${target}`;
    if (seen.has(key)) continue;
    const summary = summaryOf(numbers, target, exprs);
    if (summary.count === 0) continue;
    seen.add(key);
    pool.push({ numbers, target, difficulty: difficulty(summary), order: pool.length });
  }
  pool.sort((a, b) => a.difficulty - b.difficulty || a.order - b.order);
  const n = TARGET_NUMBER_PUZZLES;
  return Array.from({ length: n }, (_, i) => {
    const p = pool[Math.round((i * (pool.length - 1)) / (n - 1))] as Puzzle;
    return { numbers: p.numbers, target: p.target, difficulty: p.difficulty };
  });
}

// ---------------------------------------------------------------- the run

export interface Tile {
  /** Stable within a puzzle (the keys of the tiles on screen); merges get higher ids. */
  id: number;
  value: TargetNumberRat;
}

export type Phase = 'countdown' | 'puzzle' | 'feedback' | 'over';

export interface Board {
  tiles: Tile[];
  steps: TargetNumberStep[];
}

export interface RunState {
  mode: string;
  seed: number;
  deck: Puzzle[];
  phase: Phase;
  /** When the phase began (`performance.now()`). */
  phaseAt: number;
  /** The countdown's digit, or the seconds left on the puzzle's clock. */
  frame: number;
  /** The puzzle on screen (the last one, once the run is over). */
  index: number;
  board: Board;
  /** The boards before each merge, for Undo. */
  undo: Board[];
  /** The position of the selected tile. */
  selected: number | null;
  op: TargetNumberOp | null;
  /** A word about the last tap that did nothing, or the one tile that is not the target. */
  notice: string | null;
  puzzles: TargetNumberPuzzle[];
  nextId: number;
}

export type RunAction =
  | { type: 'tick'; now: number }
  | { type: 'tile'; position: number; now: number }
  | { type: 'op'; op: TargetNumberOp }
  | { type: 'undo' }
  | { type: 'reset' }
  | { type: 'skip'; now: number }
  | { type: 'stop'; now: number };

const freshBoard = (p: Puzzle): Board => ({
  tiles: p.numbers.map((n, id) => ({ id, value: targetNumberRat(n) })),
  steps: [],
});

export function initRun(mode: string, seed: number, now: number): RunState {
  const deck = deckFor(mode, seed);
  return {
    mode,
    seed,
    deck,
    phase: 'countdown',
    phaseAt: now,
    frame: 3,
    index: 0,
    board: freshBoard(deck[0] as Puzzle),
    undo: [],
    selected: null,
    op: null,
    notice: null,
    puzzles: [],
    nextId: 4,
  };
}

export const puzzleOf = (s: RunState) => s.deck[s.index] as Puzzle;

const secondsLeft = (elapsed: number) =>
  Math.max(0, Math.ceil((PUZZLE_MS - Math.max(0, elapsed)) / 1000));

/** Skip is offered (the clock shows 45 s or less). */
export const canSkip = (s: RunState) =>
  s.phase === 'puzzle' && s.frame <= (PUZZLE_MS - SKIP_AFTER_MS) / 1000;

function startPuzzle(s: RunState, index: number, at: number): RunState {
  return {
    ...s,
    phase: 'puzzle',
    phaseAt: at,
    frame: PUZZLE_MS / 1000,
    index,
    board: freshBoard(s.deck[index] as Puzzle),
    undo: [],
    selected: null,
    op: null,
    notice: null,
    nextId: 4,
  };
}

function end(
  s: RunState,
  ending: TargetNumberPuzzle['ending'],
  ms: number,
  steps: TargetNumberStep[] = [],
): RunState {
  const p = puzzleOf(s);
  const record: TargetNumberPuzzle = {
    numbers: p.numbers,
    target: p.target,
    ending,
    ms: Math.max(0, Math.min(PUZZLE_MS, Math.round(ms))),
    steps,
  };
  return {
    ...s,
    phase: ending === 'stopped' ? 'over' : 'feedback',
    phaseAt: s.phaseAt + record.ms,
    selected: null,
    op: null,
    notice: null,
    puzzles: [...s.puzzles, record],
  };
}

function tick(s: RunState, now: number): RunState {
  const t = now - s.phaseAt;
  if (s.phase === 'countdown') {
    const digit = countdownDigit(t);
    if (digit === null) return tick(startPuzzle(s, 0, s.phaseAt + COUNTDOWN_MS), now);
    return digit === s.frame ? s : { ...s, frame: digit };
  }
  if (s.phase === 'puzzle') {
    if (t >= PUZZLE_MS) return tick(end(s, 'timeout', PUZZLE_MS), now);
    const frame = secondsLeft(t);
    return frame === s.frame ? s : { ...s, frame };
  }
  if (s.phase === 'feedback' && t >= FEEDBACK_MS) {
    const next = s.index + 1;
    if (next >= s.deck.length) return { ...s, phase: 'over', phaseAt: s.phaseAt + FEEDBACK_MS };
    return tick(startPuzzle(s, next, s.phaseAt + FEEDBACK_MS), now);
  }
  return s;
}

function merge(s: RunState, a: number, b: number, op: TargetNumberOp, now: number): RunState {
  const ta = s.board.tiles[a] as Tile;
  const tb = s.board.tiles[b] as Tile;
  const value = targetNumberApply(ta.value, op, tb.value);
  if (!value) return { ...s, op: null, notice: 'Division by zero is not allowed.' };
  const at = Math.min(a, b);
  const tiles = s.board.tiles.filter((_, i) => i !== a && i !== b);
  tiles.splice(at, 0, { id: s.nextId, value });
  const step = { a: targetNumberFormat(ta.value), op, b: targetNumberFormat(tb.value) };
  const board = { tiles, steps: [...s.board.steps, step] };
  const next: RunState = {
    ...s,
    board,
    undo: [...s.undo, s.board],
    selected: null,
    op: null,
    notice: null,
    nextId: s.nextId + 1,
  };
  if (tiles.length > 1) return next;
  const target = puzzleOf(s).target;
  if (targetNumberEq(value, targetNumberRat(target)))
    return end(next, 'solved', now - s.phaseAt, board.steps);
  return { ...next, notice: `That makes ${valueText(value)}, not ${target}. Undo and try again.` };
}

const valueText = (v: TargetNumberRat) => targetNumberFormat(v).replace('-', '−');

export function runReducer(s: RunState, a: RunAction): RunState {
  if (s.phase === 'over') return s;
  switch (a.type) {
    case 'tick':
      return tick(s, a.now);
    case 'tile': {
      if (s.phase !== 'puzzle' || a.position < 0 || a.position >= s.board.tiles.length) return s;
      if (s.selected === null) return { ...s, selected: a.position, notice: null };
      if (a.position === s.selected) return { ...s, selected: null, op: null };
      if (s.op === null) return { ...s, selected: a.position, notice: null };
      return merge(s, s.selected, a.position, s.op, a.now);
    }
    case 'op':
      if (s.phase !== 'puzzle' || s.selected === null) return s;
      return { ...s, op: s.op === a.op ? null : a.op, notice: null };
    case 'undo': {
      const prev = s.undo.at(-1);
      if (s.phase !== 'puzzle' || !prev) return s;
      return {
        ...s,
        board: prev,
        undo: s.undo.slice(0, -1),
        selected: null,
        op: null,
        notice: null,
      };
    }
    case 'reset':
      if (s.phase !== 'puzzle' || s.undo.length === 0) return s;
      return { ...s, board: s.undo[0] as Board, undo: [], selected: null, op: null, notice: null };
    case 'skip':
      if (!canSkip(s) || a.now - s.phaseAt < SKIP_AFTER_MS) return s;
      return end(s, 'skipped', a.now - s.phaseAt);
    case 'stop':
      if (s.phase === 'puzzle') return end(s, 'stopped', a.now - s.phaseAt);
      return { ...s, phase: 'over' };
  }
}

/** What the run reports: null when it was stopped before a puzzle ended. */
export function resultOf(s: RunState): TargetNumberResult | null {
  if (!s.puzzles.some((p) => p.ending !== 'stopped')) return null;
  return { puzzles: s.puzzles };
}

export const scoreOf = (s: RunState) => targetNumberScore({ puzzles: s.puzzles });

// ---------------------------------------------------------------- what a solve and a miss show

/**
 * The player's expression rebuilt from the steps: each operand is the tile that holds its
 * value, the newest first when two do (equal values can swap without changing the result).
 */
export function expressionOf(
  numbers: readonly number[],
  steps: readonly TargetNumberStep[],
): Expr | null {
  let tiles: { expr: Expr; order: number }[] = numbers.map((n, order) => ({
    expr: numExpr(n),
    order,
  }));
  let order = numbers.length;
  for (const step of steps) {
    const take = (s: string) => {
      const v = targetNumberParse(s);
      let best = -1;
      tiles.forEach((t, i) => {
        if (v && targetNumberEq(t.expr.v, v) && (best < 0 || t.order > (tiles[best]?.order ?? 0)))
          best = i;
      });
      if (best < 0) return null;
      const [t] = tiles.splice(best, 1);
      return t?.expr ?? null;
    };
    const l = take(step.a);
    const r = take(step.b);
    const e = l && r ? combineExpr(l, step.op, r) : null;
    if (!e) return null;
    tiles = [...tiles, { expr: e, order: order++ }];
  }
  return tiles.length === 1 ? (tiles[0]?.expr ?? null) : null;
}

/**
 * The taps that play `expr` out from `numbers` on the screen's board: for each merge, the
 * position of the first tile, the operator and the position of the second (a merged tile takes
 * the place of the earlier of its two). For the tests, which tap out the solver's solutions.
 */
export function tapsFor(
  numbers: readonly number[],
  expr: Expr,
): { a: number; op: TargetNumberOp; b: number }[] {
  // Each tile on the board: an id, and positions are its index in `board`.
  let board = numbers.map((n, id) => ({ id, v: targetNumberRat(n) }));
  const used = new Set<number>();
  let nextId = numbers.length;
  const out: { a: number; op: TargetNumberOp; b: number }[] = [];
  const place = (e: Expr): number => {
    if (e.kind === 'num') {
      const t = board.find((x) => !used.has(x.id) && targetNumberEq(x.v, e.v));
      if (!t) throw new Error('the expression uses a number not on the board');
      used.add(t.id);
      return t.id;
    }
    const l = place(e.l);
    const r = place(e.r);
    const a = board.findIndex((x) => x.id === l);
    const b = board.findIndex((x) => x.id === r);
    out.push({ a, op: e.op, b });
    const id = nextId++;
    used.add(id);
    const next = board.filter((_, i) => i !== a && i !== b);
    next.splice(Math.min(a, b), 0, { id, v: e.v });
    board = next;
    return id;
  };
  place(expr);
  return out;
}

/** `(8 − 2) × (7 − 3) = 24`; tidy for the solver's own solutions. */
export const writeSolution = (e: Expr, target: number, tidy = false) =>
  `${formatExpr(e, tidy)} = ${target}`;

/** The solver's answer for a puzzle, written out, and what it needs. */
export function solutionFor(
  numbers: readonly number[],
  target: number,
): { text: string | null; solved: Solved } {
  const solved = new Expressions(numbers).solve(target);
  const best = simplest(solved.solutions);
  return { text: best ? writeSolution(best, target, true) : null, solved };
}

// ---------------------------------------------------------------- the review

export interface PuzzleReview extends TargetNumberPuzzle {
  points: number;
  /** The player's own expression when solved, else the solver's. */
  expression: string | null;
  needsDivision: boolean;
  needsFraction: boolean;
}

export interface RunSummary {
  puzzles: PuzzleReview[];
  solved: number;
  fast: number;
  /** Mean time over the solved puzzles, null when none was. */
  averageMs: number | null;
  /** Puzzles skipped or timed out, and how many of those needed a division. */
  missed: number;
  missedDivision: number;
  missedFraction: number;
}

export function summarize(r: TargetNumberResult): RunSummary {
  const puzzles = r.puzzles.map((p): PuzzleReview => {
    const { text, solved } = solutionFor(p.numbers, p.target);
    const own = p.ending === 'solved' ? expressionOf(p.numbers, p.steps) : null;
    return {
      ...p,
      points: targetNumberScore({ puzzles: [p] }),
      expression: own ? writeSolution(own, p.target) : text,
      needsDivision: solved.needsDivision,
      needsFraction: solved.needsFraction,
    };
  });
  const solved = puzzles.filter((p) => p.ending === 'solved');
  const missed = puzzles.filter((p) => p.ending === 'skipped' || p.ending === 'timeout');
  return {
    puzzles,
    solved: solved.length,
    fast: solved.filter((p) => p.ms <= FAST_MS).length,
    averageMs: solved.length ? solved.reduce((t, p) => t + p.ms, 0) / solved.length : null,
    missed: missed.length,
    missedDivision: missed.filter((p) => p.needsDivision).length,
    missedFraction: missed.filter((p) => p.needsFraction).length,
  };
}

/** Small factor pairs of a target, for the advice: 24 = 2 × 12 = 3 × 8 = 4 × 6. */
export function factorPairs(n: number): [number, number][] {
  const out: [number, number][] = [];
  for (let a = 2; a * a <= n; a++) if (n % a === 0) out.push([a, n / a]);
  return out;
}

export function advice(s: RunSummary, mode: string): string[] {
  const out: string[] = [];
  if (mode === 'twenty-four')
    out.push(
      'Work backwards from 24: it is 3 × 8, 4 × 6 or 2 × 12, so look for two numbers that make one factor and leave the other in the rest. Make the easy factor first, then see whether the other two give its partner.',
    );
  else
    out.push(
      'Work backwards from the target: split it into a factor pair (36 is 4 × 9 or 6 × 6), or find a near multiple and an adjustment (43 is 6 × 7 + 1). Make the easy factor first, then see whether the rest give the other.',
    );
  if (s.missed > 0 && s.missedDivision * 2 >= s.missed && s.missedDivision > 0)
    out.push(
      `${s.missedDivision === s.missed ? 'Every' : 'Most'} puzzle you skipped or ran out of time on needed a division${s.missedFraction > 0 ? ', some through a fraction' : ''}. When nothing works, try dividing: a fraction on the way is allowed, as in 8 ÷ (3 − 8/3) = 24.`,
    );
  else if (s.missedFraction > 0)
    out.push('Remember a division can pass through a fraction: 5 × (5 − 1/5) = 24.');
  if (s.missed === 0 && s.fast === s.puzzles.length && s.puzzles.length > 0)
    out.push(
      'Every puzzle within 20 seconds: try the other mode, or aim to solve each in under 10.',
    );
  else if (s.solved > 0 && s.fast < s.solved)
    out.push(
      "Some solves took over 20 seconds. Before tapping, say the target's factors to yourself and look for them among the numbers.",
    );
  return out;
}
