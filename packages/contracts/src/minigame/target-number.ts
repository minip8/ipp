/**
 * Target number: four numbers and a target. The player merges two tiles at a time with +, −, ×
 * or ÷ until one tile is left, and solves the puzzle when it is the target. Arithmetic is exact
 * over the rationals (8 ÷ 3 is the tile 8/3), so the classic answers that pass through a
 * fraction work. A run is ten puzzles of 60 seconds; a solve is worth 2 points, 3 within 20 s.
 *
 * The rational arithmetic and the replay of a solve's steps are here, so that what the browser
 * plays is what the API accepts. The solver and the generator are the web's
 * (apps/web/src/features/minigames/target-number).
 */
import { z } from 'zod';
import { defineMinigame, MINIGAME_GRACE_MS } from './spec';

export const TARGET_NUMBER_PUZZLES = 10;
export const TARGET_NUMBER_PUZZLE_MS = 60_000;
/** Skip appears this far into a puzzle. */
export const TARGET_NUMBER_SKIP_AFTER_MS = 15_000;
/** A solve within this is worth the extra point. */
export const TARGET_NUMBER_FAST_MS = 20_000;
export const TARGET_NUMBER_SOLVE_POINTS = 2;
export const TARGET_NUMBER_FAST_POINTS = 1;
/** How long the mark of a puzzle shows before the next. */
export const TARGET_NUMBER_FEEDBACK_MS = 1_200;
export const TARGET_NUMBER_COUNTDOWN_MS = 3_000;

export const TARGET_NUMBER_MODES = ['twenty-four', 'mixed'] as const;
export type TargetNumberMode = (typeof TARGET_NUMBER_MODES)[number];

/** What a mode's numbers and targets are drawn from. */
export const TARGET_NUMBER_RANGES: Record<
  TargetNumberMode,
  { numbers: [number, number]; target: [number, number] }
> = {
  'twenty-four': { numbers: [1, 13], target: [24, 24] },
  mixed: { numbers: [1, 25], target: [10, 100] },
};

export const targetNumberRanges = (mode: string) =>
  TARGET_NUMBER_RANGES[mode as TargetNumberMode] ?? TARGET_NUMBER_RANGES['twenty-four'];

// ---------------------------------------------------------------- exact arithmetic

/** A rational in lowest terms, the denominator positive. */
export interface TargetNumberRat {
  n: number;
  d: number;
}

const gcd = (a: number, b: number): number => {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) [x, y] = [y, x % y];
  return x;
};

/** n/d in lowest terms with a positive denominator (d must not be 0). */
export function targetNumberRat(n: number, d = 1): TargetNumberRat {
  if (d === 0) throw new Error('a zero denominator');
  const g = gcd(n, d) || 1;
  const s = d < 0 ? -1 : 1;
  // `+ 0` turns -0 into 0.
  return { n: (s * n) / g + 0, d: (s * d) / g };
}

export const targetNumberEq = (a: TargetNumberRat, b: TargetNumberRat) =>
  a.n === b.n && a.d === b.d;
export const targetNumberIsInt = (a: TargetNumberRat) => a.d === 1;

export const TARGET_NUMBER_OPS = ['+', '-', '*', '/'] as const;
export type TargetNumberOp = (typeof TARGET_NUMBER_OPS)[number];

/** a op b, or null for a division by zero. */
export function targetNumberApply(
  a: TargetNumberRat,
  op: TargetNumberOp,
  b: TargetNumberRat,
): TargetNumberRat | null {
  switch (op) {
    case '+':
      return targetNumberRat(a.n * b.d + b.n * a.d, a.d * b.d);
    case '-':
      return targetNumberRat(a.n * b.d - b.n * a.d, a.d * b.d);
    case '*':
      return targetNumberRat(a.n * b.n, a.d * b.d);
    case '/':
      return b.n === 0 ? null : targetNumberRat(a.n * b.d, a.d * b.n);
  }
}

/** `8/3`, `-2`, `24`: how a value is written in a result. */
export const targetNumberFormat = (a: TargetNumberRat) => (a.d === 1 ? `${a.n}` : `${a.n}/${a.d}`);

const VALUE = /^(-?\d{1,7})(?:\/(\d{1,7}))?$/;

/** The value a result writes, or null when it is not one (a zero denominator, not reduced). */
export function targetNumberParse(s: string): TargetNumberRat | null {
  const m = VALUE.exec(s);
  if (!m) return null;
  const d = m[2] === undefined ? 1 : Number(m[2]);
  if (d === 0) return null;
  const r = targetNumberRat(Number(m[1]), d);
  return targetNumberFormat(r) === s ? r : null;
}

// ---------------------------------------------------------------- steps

/** One merge: the left tile's value, the operator, the right tile's value. */
export const TargetNumberStep = z.object({
  a: z.string().regex(VALUE),
  op: z.enum(TARGET_NUMBER_OPS),
  b: z.string().regex(VALUE),
});
export type TargetNumberStep = z.infer<typeof TargetNumberStep>;

export interface TargetNumberReplay {
  /** The tiles left after the steps that could be taken. */
  tiles: TargetNumberRat[];
  /** What was wrong with the first step that could not be taken, if any. */
  problem: string | null;
}

/**
 * The tiles after `steps` from `numbers`: each step takes two of the tiles there (two tiles,
 * even when they hold the same value) and puts back their result.
 */
export function targetNumberReplay(
  numbers: readonly number[],
  steps: readonly TargetNumberStep[],
): TargetNumberReplay {
  let tiles = numbers.map((n) => targetNumberRat(n));
  for (const [i, step] of steps.entries()) {
    const a = targetNumberParse(step.a);
    const b = targetNumberParse(step.b);
    if (!a || !b) return { tiles, problem: `step ${i + 1} has a value that is not reduced` };
    const ia = tiles.findIndex((t) => targetNumberEq(t, a));
    if (ia < 0) return { tiles, problem: `step ${i + 1} uses ${step.a}, not on the table` };
    const rest = tiles.filter((_, j) => j !== ia);
    const ib = rest.findIndex((t) => targetNumberEq(t, b));
    if (ib < 0) return { tiles, problem: `step ${i + 1} uses ${step.b}, not on the table` };
    const value = targetNumberApply(a, step.op, b);
    if (!value) return { tiles, problem: `step ${i + 1} divides by zero` };
    tiles = [...rest.filter((_, j) => j !== ib), value];
  }
  return { tiles, problem: null };
}

/** The steps use every number and end on the target. */
export function targetNumberSolves(
  numbers: readonly number[],
  target: number,
  steps: readonly TargetNumberStep[],
): boolean {
  if (steps.length !== numbers.length - 1) return false;
  const { tiles, problem } = targetNumberReplay(numbers, steps);
  const last = tiles[0];
  return (
    problem === null &&
    tiles.length === 1 &&
    !!last &&
    targetNumberEq(last, targetNumberRat(target))
  );
}

// ---------------------------------------------------------------- the result

export const TARGET_NUMBER_ENDINGS = ['solved', 'skipped', 'timeout', 'stopped'] as const;
export type TargetNumberEnding = (typeof TARGET_NUMBER_ENDINGS)[number];

export const TargetNumberPuzzle = z.object({
  numbers: z.array(z.int().min(1).max(25)).length(4),
  target: z.int().min(1).max(100),
  ending: z.enum(TARGET_NUMBER_ENDINGS),
  /** From the puzzle appearing to its end. */
  ms: z.int().min(0).max(TARGET_NUMBER_PUZZLE_MS),
  /** The merges that solved it (none when it was not solved). */
  steps: z.array(TargetNumberStep).max(3),
});
export type TargetNumberPuzzle = z.infer<typeof TargetNumberPuzzle>;

export const TargetNumberResult = z.object({
  puzzles: z.array(TargetNumberPuzzle).min(1).max(TARGET_NUMBER_PUZZLES),
});
export type TargetNumberResult = z.infer<typeof TargetNumberResult>;

/** What one puzzle scores: 2 for a solve, 3 within 20 s. */
export const targetNumberPoints = (p: Pick<TargetNumberPuzzle, 'ending' | 'ms'>) =>
  p.ending !== 'solved'
    ? 0
    : TARGET_NUMBER_SOLVE_POINTS + (p.ms <= TARGET_NUMBER_FAST_MS ? TARGET_NUMBER_FAST_POINTS : 0);

export const targetNumberScore = (r: TargetNumberResult) =>
  r.puzzles.reduce((sum, p) => sum + targetNumberPoints(p), 0);

function puzzleProblems(p: TargetNumberPuzzle, mode: string): string[] {
  const {
    numbers: [lo, hi],
    target: [tlo, thi],
  } = targetNumberRanges(mode);
  const out: string[] = [];
  if (p.numbers.some((n) => n < lo || n > hi)) out.push(`a number is outside ${lo} to ${hi}`);
  if (p.target < tlo || p.target > thi) out.push(`the target ${p.target} is not this mode's`);
  if (p.ending === 'solved') {
    if (p.steps.length !== 3) out.push('a solve takes three steps');
    else {
      const { problem } = targetNumberReplay(p.numbers, p.steps);
      if (problem) out.push(problem);
      else if (!targetNumberSolves(p.numbers, p.target, p.steps))
        out.push('the steps do not reach the target');
    }
  } else if (p.steps.length > 0) out.push(`a puzzle ${p.ending} has no steps`);
  if (p.ending === 'skipped' && p.ms < TARGET_NUMBER_SKIP_AFTER_MS)
    out.push('skipped before skip was offered');
  if (p.ending === 'timeout' && p.ms !== TARGET_NUMBER_PUZZLE_MS)
    out.push('timed out before the clock ran out');
  return out;
}

export const targetNumber = defineMinigame<TargetNumberResult>({
  id: 'target-number',
  title: 'Target number',
  blurb: 'Combine four numbers with +, −, × and ÷ to make the target exactly.',
  group: 'planning',
  modes: [
    { id: 'twenty-four', label: 'Make 24', hint: 'The target is always 24; numbers from 1 to 13.' },
    {
      id: 'mixed',
      label: 'Any target',
      hint: 'A new target from 10 to 100 each puzzle; numbers from 1 to 25.',
    },
  ],
  result: TargetNumberResult,
  check(result, mode, elapsedMs) {
    const problems: string[] = [];
    result.puzzles.forEach((p, i) => {
      for (const problem of puzzleProblems(p, mode)) problems.push(`puzzle ${i + 1}: ${problem}`);
      if (p.ending === 'stopped' && i !== result.puzzles.length - 1)
        problems.push(`puzzle ${i + 1} was stopped but the run went on`);
    });
    const played = result.puzzles.reduce((sum, p) => sum + p.ms, 0);
    if (played > elapsedMs + MINIGAME_GRACE_MS)
      problems.push('the puzzles took longer than the run');
    return problems.slice(0, 5);
  },
  score: targetNumberScore,
  scoreUnit: 'points',
  maxElapsedMs: () =>
    TARGET_NUMBER_COUNTDOWN_MS +
    TARGET_NUMBER_PUZZLES * (TARGET_NUMBER_PUZZLE_MS + TARGET_NUMBER_FEEDBACK_MS) +
    30_000,
});
