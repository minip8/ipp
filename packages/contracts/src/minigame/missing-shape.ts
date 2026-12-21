/**
 * Missing shape: a square grid of n shapes, each once in every row and every column, is partly
 * filled in, and one empty cell is marked.
 */
import { z } from 'zod';
import { defineMinigame, MINIGAME_GRACE_MS } from './spec';

export const MISSING_SHAPE_MODES = {
  'grid-4': { side: 4, clockMs: 3 * 60_000 },
  'grid-5': { side: 5, clockMs: 4 * 60_000 },
} as const;
type MissingShapeMode = keyof typeof MISSING_SHAPE_MODES;

export const missingShapeMode = (mode: string) =>
  MISSING_SHAPE_MODES[mode as MissingShapeMode] ?? null;

export const MISSING_SHAPE_MAX_ITEMS = 60;
export const MISSING_SHAPE_GAP_MS = 600;
const COUNTDOWN_MS = 3000;

const LONGEST_CLOCK_MS = Math.max(...Object.values(MISSING_SHAPE_MODES).map((m) => m.clockMs));
const MAX_SIDE = Math.max(...Object.values(MISSING_SHAPE_MODES).map((m) => m.side));

const GIVENS = /^[0-9.]+$/;

export const MissingShapeItem = z.object({
  givens: z
    .string()
    .regex(GIVENS)
    .refine(
      (g) => Object.values(MISSING_SHAPE_MODES).some((m) => g.length === m.side * m.side),
      'a whole grid of one of the modes',
    ),
  cell: z
    .int()
    .min(0)
    .max(MAX_SIDE * MAX_SIDE - 1),
  given: z
    .int()
    .min(0)
    .max(MAX_SIDE - 1)
    .nullable(),
  ms: z.int().min(0).max(LONGEST_CLOCK_MS),
});
export type MissingShapeItem = z.infer<typeof MissingShapeItem>;

export const MissingShapeResult = z.object({
  items: z.array(MissingShapeItem).min(1).max(MISSING_SHAPE_MAX_ITEMS),
  ended: z.enum(['done', 'time', 'stopped']),
});
export type MissingShapeResult = z.infer<typeof MissingShapeResult>;

export function missingShapeCells(givens: string, side: number): number[] {
  return [...givens].map((ch) => {
    if (ch === '.') return -1;
    const v = ch.charCodeAt(0) - 48;
    return v >= 0 && v < side ? v : -2;
  });
}

export const missingShapeGivens = (cells: readonly number[]) =>
  cells.map((v) => (v < 0 ? '.' : String(v))).join('');

export function missingShapeIsValid(givens: string, side: number): boolean {
  if (givens.length !== side * side) return false;
  const cells = missingShapeCells(givens, side);
  if (cells.includes(-2)) return false;
  const rows = new Array<number>(side).fill(0);
  const cols = new Array<number>(side).fill(0);
  for (let i = 0; i < cells.length; i++) {
    const v = cells[i] as number;
    if (v < 0) continue;
    const r = Math.floor(i / side);
    const c = i % side;
    const bit = 1 << v;
    if (((rows[r] as number) | (cols[c] as number)) & bit) return false;
    rows[r] = (rows[r] as number) | bit;
    cols[c] = (cols[c] as number) | bit;
  }
  return true;
}

function completes(cells: number[], side: number, rows: number[], cols: number[]): boolean {
  const full = (1 << side) - 1;
  let best = -1;
  let bestFree = 0;
  let bestCount = side + 1;
  for (let i = 0; i < cells.length; i++) {
    if ((cells[i] as number) >= 0) continue;
    const free = full & ~((rows[Math.floor(i / side)] as number) | (cols[i % side] as number));
    let count = 0;
    for (let x = free; x; x &= x - 1) count++;
    if (count === 0) return false;
    if (count < bestCount) {
      best = i;
      bestFree = free;
      bestCount = count;
      if (count === 1) break;
    }
  }
  if (best < 0) return true;
  const r = Math.floor(best / side);
  const c = best % side;
  for (let v = 0; v < side; v++) {
    const bit = 1 << v;
    if (!(bestFree & bit)) continue;
    cells[best] = v;
    rows[r] = (rows[r] as number) | bit;
    cols[c] = (cols[c] as number) | bit;
    const ok = completes(cells, side, rows, cols);
    cells[best] = -1;
    rows[r] = (rows[r] as number) & ~bit;
    cols[c] = (cols[c] as number) & ~bit;
    if (ok) return true;
  }
  return false;
}

/**
 * Every shape the cell holds in some completion of the grid, lowest first: one for a grid that
 * forces it, none for one that cannot be completed (or a cell already given).
 */
export function missingShapeOptions(givens: string, side: number, cell: number): number[] {
  if (!missingShapeIsValid(givens, side)) return [];
  const cells = missingShapeCells(givens, side);
  if (cells[cell] !== -1) return [];
  const rows = new Array<number>(side).fill(0);
  const cols = new Array<number>(side).fill(0);
  cells.forEach((v, i) => {
    if (v < 0) return;
    const r = Math.floor(i / side);
    rows[r] = (rows[r] as number) | (1 << v);
    cols[i % side] = (cols[i % side] as number) | (1 << v);
  });
  const r = Math.floor(cell / side);
  const c = cell % side;
  const out: number[] = [];
  for (let v = 0; v < side; v++) {
    const bit = 1 << v;
    if (((rows[r] as number) | (cols[c] as number)) & bit) continue;
    cells[cell] = v;
    rows[r] = (rows[r] as number) | bit;
    cols[c] = (cols[c] as number) | bit;
    if (completes(cells, side, rows, cols)) out.push(v);
    cells[cell] = -1;
    rows[r] = (rows[r] as number) & ~bit;
    cols[c] = (cols[c] as number) & ~bit;
  }
  return out;
}

/** The shape the grid forces in its marked cell, or null when it does not force one. */
export function missingShapeAnswer(item: Pick<MissingShapeItem, 'givens' | 'cell'>, side: number) {
  const options = missingShapeOptions(item.givens, side, item.cell);
  return options.length === 1 ? (options[0] as number) : null;
}

export type MissingShapeMark = 'right' | 'wrong' | 'skipped';

export function missingShapeMark(item: MissingShapeItem, side: number): MissingShapeMark {
  if (item.given === null) return 'skipped';
  return item.given === missingShapeAnswer(item, side) ? 'right' : 'wrong';
}

interface MissingShapeTally {
  right: number;
  wrong: number;
  skipped: number;
}

function missingShapeTally(r: MissingShapeResult, mode: string): MissingShapeTally {
  const side = missingShapeMode(mode)?.side ?? 0;
  const t = { right: 0, wrong: 0, skipped: 0 };
  for (const it of r.items) t[missingShapeMark(it, side)]++;
  return t;
}

/**
 * Right less wrong: a blind pick among four loses half a point on average, and even a coin toss
 * between the last two only breaks even, so a guess never pays.
 */
export function missingShapeScore(r: MissingShapeResult, mode: string): number {
  const t = missingShapeTally(r, mode);
  return t.right - t.wrong;
}

export const missingShape = defineMinigame<MissingShapeResult>({
  id: 'missing-shape',
  title: 'Missing shape',
  blurb:
    'No shape repeats in a row or column: name the shape the givens force into the marked cell.',
  group: 'planning',
  modes: [
    {
      id: 'grid-4',
      label: '4 × 4 in 3 minutes',
      hint: 'Four shapes. Later grids need a cell or two worked out first.',
    },
    {
      id: 'grid-5',
      label: '5 × 5 in 4 minutes',
      hint: 'Five shapes, more to rule out in every row and column.',
    },
  ],
  result: MissingShapeResult,
  check(result, mode, elapsedMs) {
    const m = missingShapeMode(mode);
    if (!m) return [`no mode ${mode}`];
    const problems: string[] = [];
    const n = result.items.length;
    if (result.ended === 'done' && n !== MISSING_SHAPE_MAX_ITEMS)
      problems.push(`the run ended on its last grid after ${n}`);
    const seen = new Set<string>();
    let spent = 0;
    result.items.forEach((it, i) => {
      const at = `grid ${i + 1}`;
      spent += it.ms + (i > 0 ? MISSING_SHAPE_GAP_MS : 0);
      if (it.givens.length !== m.side * m.side) {
        problems.push(`${at} is not ${m.side} × ${m.side}`);
        return;
      }
      if (it.cell >= m.side * m.side || (it.given !== null && it.given >= m.side)) {
        problems.push(`${at} names a cell or shape outside the grid`);
        return;
      }
      if (!missingShapeIsValid(it.givens, m.side))
        problems.push(`${at} repeats a shape in a row or column`);
      else if (missingShapeAnswer(it, m.side) === null)
        problems.push(`${at} does not force one shape in its marked cell`);
      const key = `${it.givens}:${it.cell}`;
      if (seen.has(key)) problems.push(`${at} is an earlier grid again`);
      seen.add(key);
    });
    if (spent > m.clockMs + MINIGAME_GRACE_MS) problems.push('more time spent than the clock');
    if (spent > elapsedMs + MINIGAME_GRACE_MS)
      problems.push('the grids take longer than the run lasted');
    return problems.slice(0, 5);
  },
  score: missingShapeScore,
  scoreUnit: 'points',
  maxElapsedMs: (mode) => COUNTDOWN_MS + (missingShapeMode(mode)?.clockMs ?? 60_000),
});
