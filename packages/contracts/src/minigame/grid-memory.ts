/**
 * Grid memory: cells of a grid light up and are tapped back, all at once in any order
 * (`pattern`, with decoys in another style from five cells on) or one after another in the
 * order shown (`sequence`). The number of cells climbs digit span's staircase: a round recalled
 * adds a cell, two missed at one size end the run. The score is the span, the most cells recalled.
 */
import { z } from 'zod';
import { defineMinigame } from './spec';

export const GRID_MEMORY_START = 3;
export const GRID_MEMORY_MAX = 16;
/** Rounds at one size before the run ends on it. */
export const GRID_MEMORY_TRIES = 2;
/** The smallest size whose pattern rounds may show decoys. */
export const GRID_MEMORY_DECOYS_FROM = 5;
/** The largest grid's side, and so the most cells there are. */
export const GRID_MEMORY_SIDE_MAX = 6;

export const GRID_MEMORY_MODES = ['pattern', 'sequence'] as const;
export type GridMemoryMode = (typeof GRID_MEMORY_MODES)[number];

/** The grid's side for a round of `size` cells: 4×4 up to 5, 5×5 up to 9, 6×6 beyond. */
export const gridMemorySide = (size: number) => (size <= 5 ? 4 : size <= 9 ? 5 : 6);

/** How many decoys a pattern round of `size` cells shows when it shows any (none below five). */
export const gridMemoryDecoyCount = (size: number) =>
  size < GRID_MEMORY_DECOYS_FROM ? 0 : Math.ceil(size / 4);

const Cell = z
  .int()
  .min(0)
  .max(GRID_MEMORY_SIDE_MAX ** 2 - 1);

export const GridMemoryRound = z.object({
  side: z.int().min(4).max(GRID_MEMORY_SIDE_MAX),
  /** The cells to recall (row-major indices), in the order they lit up in `sequence`. */
  targets: z.array(Cell).min(GRID_MEMORY_START).max(GRID_MEMORY_MAX),
  /** Cells shown alongside in the decoy style, never to be tapped. */
  decoys: z.array(Cell).max(gridMemoryDecoyCount(GRID_MEMORY_MAX)),
  /** The cells tapped, in order; the round ends at the first wrong one. */
  taps: z.array(Cell).max(GRID_MEMORY_MAX),
});
export type GridMemoryRound = z.infer<typeof GridMemoryRound>;

export const GridMemoryResult = z.object({
  rounds: z
    .array(GridMemoryRound)
    .min(1)
    .max((GRID_MEMORY_MAX - GRID_MEMORY_START + 1) * GRID_MEMORY_TRIES),
});
export type GridMemoryResult = z.infer<typeof GridMemoryResult>;

/** Whether `cell` is the right next tap after `taps` (any untapped target in `pattern`). */
export function gridMemoryTapOk(
  round: Pick<GridMemoryRound, 'targets'>,
  taps: readonly number[],
  cell: number,
  mode: string,
): boolean {
  if (mode === 'sequence') return round.targets[taps.length] === cell;
  return round.targets.includes(cell) && !taps.includes(cell);
}

/** A round is recalled when every target was tapped and nothing else (in order for `sequence`). */
export function gridMemoryRecalled(round: GridMemoryRound, mode: string): boolean {
  if (round.taps.length !== round.targets.length) return false;
  return round.taps.every((c, i) => gridMemoryTapOk(round, round.taps.slice(0, i), c, mode));
}

/** The most cells recalled in one round, 0 when none was. */
export const gridMemorySpanOf = (r: GridMemoryResult, mode: string) =>
  r.rounds.reduce(
    (best, t) => (gridMemoryRecalled(t, mode) ? Math.max(best, t.targets.length) : best),
    0,
  );

/**
 * The size of the round after `rounds`, or null when the run is over: a recalled round moves up
 * one (the largest ends the run), a second miss at a size ends it.
 */
export function gridMemoryNextSize(
  rounds: readonly GridMemoryRound[],
  mode: string,
): number | null {
  const last = rounds.at(-1);
  if (!last) return GRID_MEMORY_START;
  const size = last.targets.length;
  if (gridMemoryRecalled(last, mode)) return size < GRID_MEMORY_MAX ? size + 1 : null;
  const tries = rounds.filter((t) => t.targets.length === size).length;
  return tries < GRID_MEMORY_TRIES ? size : null;
}

const distinct = (xs: readonly number[]) => new Set(xs).size === xs.length;

function roundProblems(t: GridMemoryRound, mode: string): string[] {
  const size = t.targets.length;
  const cells = t.side * t.side;
  const out: string[] = [];
  if (t.side !== gridMemorySide(size)) out.push(`is on a ${t.side}×${t.side} grid`);
  if ([...t.targets, ...t.decoys, ...t.taps].some((c) => c >= cells))
    out.push('has a cell off the grid');
  if (!distinct(t.targets)) out.push('repeats a target');
  if (!distinct(t.decoys) || t.decoys.some((c) => t.targets.includes(c)))
    out.push('has a decoy twice or on a target');
  if (
    t.decoys.length > 0 &&
    (mode === 'sequence' || t.decoys.length !== gridMemoryDecoyCount(size))
  )
    out.push(`cannot have ${t.decoys.length} decoys`);
  if (!distinct(t.taps)) out.push('has a cell tapped twice');
  if (t.taps.length > size) out.push('has more taps than targets');
  // Every tap but the last must have been right: a wrong one ends the round.
  if (t.taps.slice(0, -1).some((c, i) => !gridMemoryTapOk(t, t.taps.slice(0, i), c, mode)))
    out.push('goes on after a wrong tap');
  return out;
}

export const gridMemory = defineMinigame<GridMemoryResult>({
  id: 'grid-memory',
  title: 'Grid memory',
  blurb: 'Cells of a grid light up, together or one by one. Tap them back from memory.',
  group: 'memory',
  modes: [
    {
      id: 'pattern',
      label: 'Pattern',
      hint: 'The cells light up together; tap them in any order. Ignore the striped decoys.',
    },
    {
      id: 'sequence',
      label: 'Sequence',
      hint: 'The cells light up one after another; tap them in the same order.',
    },
  ],
  result: GridMemoryResult,
  check(result, mode) {
    const problems: string[] = [];
    result.rounds.forEach((t, i) => {
      const expected = gridMemoryNextSize(result.rounds.slice(0, i), mode);
      if (expected === null) problems.push(`round ${i + 1} comes after the run ended`);
      else if (t.targets.length !== expected)
        problems.push(`round ${i + 1} has ${t.targets.length} cells, not ${expected}`);
      for (const p of roundProblems(t, mode)) problems.push(`round ${i + 1} ${p}`);
    });
    return problems.slice(0, 3);
  },
  score: gridMemorySpanOf,
  scoreUnit: 'cells',
  // Recall has no clock; a give-up button keeps a run from stalling. Generous room.
  maxElapsedMs: () => 30 * 60_000,
});
