/**
 * Missing shape, in the browser: the grids (from the run's seed, one at a time as the run reaches
 * them), the deduction that explains each (which shapes the marked cell's row and column rule
 * out, and which other cells must be worked out first), the run as a pure reducer handed the
 * time, and what the review shows. The answer and the score are the contract's
 * (`missingShapeAnswer`, `missingShapeScore`), which solve the grid rather than trust this file.
 *
 * A grid's difficulty is the number of other cells its explanation works out before the marked
 * one: 0 when the marked cell's own row and column already hold every other shape, 1 or 2 when a
 * cell (or two) has to be found first, each by its own row and column, and the shapes found then
 * rule out what the givens left open in the marked cell.
 */
import {
  MISSING_SHAPE_GAP_MS,
  MISSING_SHAPE_MAX_ITEMS,
  type MissingShapeItem,
  type MissingShapeMark,
  type MissingShapeResult,
  missingShapeAnswer,
  missingShapeCells,
  missingShapeGivens,
  missingShapeMark,
  missingShapeMode,
  missingShapeScore,
} from '@ipp/contracts';
import { COUNTDOWN_MS, countdownDigit } from '../shell/logic';
import { Rng, shuffled } from '../shell/rng';

/** The shapes, in the order of their digits in a grid (a 4 × 4 grid uses the first four). */
export const MISSING_SHAPE_NAMES = ['Circle', 'Square', 'Triangle', 'Cross', 'Star'] as const;

export const shapeName = (v: number) => MISSING_SHAPE_NAMES[v] ?? '?';

export const sideOf = (mode: string) => missingShapeMode(mode)?.side ?? 4;
export const clockOf = (mode: string) => missingShapeMode(mode)?.clockMs ?? 0;

/** "row 2, column 3", from 1, for the review and a screen reader. */
export const cellName = (cell: number, side: number) =>
  `row ${Math.floor(cell / side) + 1}, column ${(cell % side) + 1}`;

/** The difficulty of the `index`-th grid: four direct ones, then eight of one cell, then two. */
export const levelAt = (index: number) => (index < 4 ? 0 : index < 12 ? 1 : 2);
export const MISSING_SHAPE_LEVELS = [0, 1, 2] as const;

/** How full a grid is, about, once its decoy givens are back: enough not to point at the answer. */
const FILL: Record<number, number> = { 4: 7, 5: 11 };

// ---------------------------------------------------------------- the deduction

/** A shape ruled out in a cell, and the cell in its row or column that holds it. */
export interface RuledOut {
  shape: number;
  by: number;
  /** The cell holding it was given (else it was worked out first). */
  given: boolean;
}

/** A cell worked out by its own row and column. */
export interface Step {
  cell: number;
  value: number;
  /** Every other shape, each with the cell that rules it out. */
  ruledOut: RuledOut[];
}

export interface Explanation {
  answer: number;
  /** The marked cell's own deduction. */
  target: Step;
  /** The cells worked out first, in the order they can be found. */
  steps: Step[];
}

const lowBit = (x: number) => 31 - Math.clz32(x & -x);
const oneBit = (x: number) => x !== 0 && (x & (x - 1)) === 0;

/**
 * How the marked cell is found by cells forced by their own row and column alone, worked out in
 * waves (every cell forced by what is known, then again), or null when that never reaches it.
 * Each shape a cell rules out is put down to a given when one holds it, else to the cell worked
 * out earliest; the steps are the cells that the marked one's reasons lead back to.
 */
export function explain(
  cells: readonly number[],
  side: number,
  target: number,
): Explanation | null {
  const known = [...cells];
  if ((known[target] ?? 0) !== -1) return null;
  /** 0 for a given, the wave a cell was worked out in after that. */
  const wave: number[] = known.map((v) => (v >= 0 ? 0 : -1));
  const full = (1 << side) - 1;
  const lines = (i: number) => {
    const r = Math.floor(i / side);
    const c = i % side;
    const out: number[] = [];
    for (let k = 0; k < side; k++) if (k !== c) out.push(r * side + k);
    for (let k = 0; k < side; k++) if (k !== r) out.push(k * side + c);
    return out;
  };
  const reasons = new Map<number, Step>();
  for (let w = 1; ; w++) {
    const found: [number, number][] = [];
    for (let i = 0; i < known.length; i++) {
      if ((known[i] as number) >= 0) continue;
      let used = 0;
      for (const j of lines(i)) if ((known[j] as number) >= 0) used |= 1 << (known[j] as number);
      const free = full & ~used;
      if (free === 0) return null;
      if (oneBit(free)) found.push([i, lowBit(free)]);
    }
    if (found.length === 0) return null;
    for (const [i, value] of found) {
      const ruledOut: RuledOut[] = [];
      for (let shape = 0; shape < side; shape++) {
        if (shape === value) continue;
        let by = -1;
        for (const j of lines(i))
          if (known[j] === shape && (by < 0 || (wave[j] as number) < (wave[by] as number))) by = j;
        ruledOut.push({ shape, by, given: wave[by] === 0 });
      }
      reasons.set(i, { cell: i, value, ruledOut });
    }
    for (const [i, value] of found) {
      known[i] = value;
      wave[i] = w;
    }
    const t = reasons.get(target);
    if (!t) continue;
    const needed = new Set<number>();
    const visit = (s: Step) => {
      for (const r of s.ruledOut)
        if (!r.given && !needed.has(r.by)) {
          needed.add(r.by);
          visit(reasons.get(r.by) as Step);
        }
    };
    visit(t);
    const steps = [...needed]
      .sort((a, b) => (wave[a] as number) - (wave[b] as number) || a - b)
      .map((c) => reasons.get(c) as Step);
    return { answer: t.value, target: t, steps };
  }
}

/** The difficulty of a grid: the cells worked out before the marked one, or null. */
export const levelOf = (cells: readonly number[], side: number, target: number) =>
  explain(cells, side, target)?.steps.length ?? null;

// ---------------------------------------------------------------- the grids

/** A complete grid: each of `side` shapes once in every row and column, at random. */
export function latinSquare(rng: Rng, side: number): number[] {
  const cells = new Array<number>(side * side).fill(-1);
  const fill = (i: number): boolean => {
    if (i === cells.length) return true;
    const r = Math.floor(i / side);
    const c = i % side;
    for (const v of shuffled(
      Array.from({ length: side }, (_, k) => k),
      rng,
    )) {
      let clash = false;
      for (let k = 0; k < c && !clash; k++) clash = cells[r * side + k] === v;
      for (let k = 0; k < r && !clash; k++) clash = cells[k * side + c] === v;
      if (clash) continue;
      cells[i] = v;
      if (fill(i + 1)) return true;
    }
    cells[i] = -1;
    return false;
  };
  fill(0);
  return cells;
}

export interface Grid {
  side: number;
  /** The givens, −1 for an empty cell. */
  cells: number[];
  /** The marked cell. */
  target: number;
  answer: number;
  level: number;
  /** As the result stores it. */
  givens: string;
}

export const gridKey = (g: Pick<Grid, 'givens' | 'target'>) => `${g.givens}:${g.target}`;

/** Draws a grid of difficulty `level`, or null when this draw ends at another difficulty. */
function draw(rng: Rng, side: number, level: number): Grid | null {
  const solution = latinSquare(rng, side);
  const target = rng.int(0, side * side - 1);
  const cells = [...solution];
  cells[target] = -1;
  // Take givens away while the marked cell stays within the difficulty: what is left is about
  // as few givens as explain it at that difficulty.
  const others = shuffled(
    cells.map((_, i) => i).filter((i) => i !== target),
    rng,
  );
  for (const i of others) {
    const v = cells[i] as number;
    cells[i] = -1;
    const l = levelOf(cells, side, target);
    if (l === null || l > level) cells[i] = v;
  }
  if (levelOf(cells, side, target) !== level) return null;
  // Then put some back, where they leave it as hard, so the givens do not point at the answer.
  let count = cells.filter((v) => v >= 0).length;
  for (const i of others) {
    if (count >= (FILL[side] ?? side * 2)) break;
    if ((cells[i] as number) >= 0) continue;
    cells[i] = solution[i] as number;
    if (levelOf(cells, side, target) === level) count++;
    else cells[i] = -1;
  }
  const givens = missingShapeGivens(cells);
  const answer = solution[target] as number;
  // The deduction is sound, so the solver agrees; checked all the same, as the API will.
  if (missingShapeAnswer({ givens, cell: target }, side) !== answer) return null;
  return { side, cells, target, answer, level, givens };
}

/**
 * The `index`-th grid of a run: a function of the seed, the mode and the index, unless it would
 * repeat a grid in `avoid` (then the next draw).
 */
export function gridAt(
  seed: number,
  mode: string,
  index: number,
  avoid?: ReadonlySet<string>,
): Grid {
  const side = sideOf(mode);
  const rng = new Rng((seed ^ Math.imul(index + 1, 0x9e3779b1) ^ (side << 24)) >>> 0);
  const level = levelAt(index);
  for (let attempt = 0; ; attempt++) {
    // Never seen to need more than a handful; one level easier rather than no grid at all.
    const g = draw(rng, side, attempt < 200 ? level : Math.max(0, level - 1));
    if (g && !avoid?.has(gridKey(g))) return g;
  }
}

/** A grid back from the result, for the review. */
export function gridOfItem(item: Pick<MissingShapeItem, 'givens' | 'cell'>, side: number) {
  const cells = missingShapeCells(item.givens, side);
  return { side, cells, target: item.cell, explanation: explain(cells, side, item.cell) };
}

// ---------------------------------------------------------------- the run

export type Phase = 'countdown' | 'item' | 'gap' | 'over';

/** The clock is shown in steps of this. */
export const CLOCK_STEP_MS = 250;

export interface RunState {
  mode: string;
  seed: number;
  side: number;
  clockMs: number;
  phase: Phase;
  phaseAt: number;
  /** The countdown's digit, then the clock's steps gone. */
  frame: number;
  /** When the clock started (the end of the countdown). */
  startedAt: number;
  index: number;
  grid: Grid | null;
  items: MissingShapeItem[];
  ended: MissingShapeResult['ended'];
}

export type RunAction =
  | { type: 'tick'; now: number }
  | { type: 'pick'; shape: number; now: number }
  | { type: 'skip'; now: number }
  | { type: 'stop' };

export const initRun = (mode: string, seed: number, now: number): RunState => ({
  mode,
  seed,
  side: sideOf(mode),
  clockMs: clockOf(mode),
  phase: 'countdown',
  phaseAt: now,
  frame: 3,
  startedAt: now + COUNTDOWN_MS,
  index: 0,
  grid: null,
  items: [],
  ended: 'stopped',
});

const keysOf = (items: readonly MissingShapeItem[]) =>
  new Set(items.map((it) => `${it.givens}:${it.cell}`));

const show = (s: RunState, index: number, at: number): RunState => ({
  ...s,
  phase: 'item',
  phaseAt: at,
  index,
  grid: gridAt(s.seed, s.mode, index, keysOf(s.items)),
});

/** The clock's state at `now`: the end when it has run out, else the step it shows. */
function clock(s: RunState, now: number): RunState {
  const gone = now - s.startedAt;
  if (gone >= s.clockMs) return { ...s, phase: 'over', ended: 'time' };
  const frame = Math.floor(gone / CLOCK_STEP_MS);
  return frame === s.frame ? s : { ...s, frame };
}

function tick(s: RunState, now: number): RunState {
  if (s.phase === 'countdown') {
    const digit = countdownDigit(now - s.phaseAt);
    if (digit === null) return clock(show(s, 0, s.startedAt), now);
    return digit === s.frame ? s : { ...s, frame: digit };
  }
  if (s.phase === 'gap' && now - s.phaseAt >= MISSING_SHAPE_GAP_MS) {
    const at = s.phaseAt + MISSING_SHAPE_GAP_MS;
    if (at - s.startedAt >= s.clockMs) return { ...s, phase: 'over', ended: 'time' };
    return clock(show(s, s.index + 1, at), now);
  }
  return clock(s, now);
}

function answer(s: RunState, given: number | null, now: number): RunState {
  if (s.phase !== 'item' || !s.grid) return s;
  if (given !== null && (!Number.isInteger(given) || given < 0 || given >= s.side)) return s;
  // An answer after the clock ran out is the end the next tick would have seen.
  if (now - s.startedAt >= s.clockMs) return tick(s, now);
  const item: MissingShapeItem = {
    givens: s.grid.givens,
    cell: s.grid.target,
    given,
    ms: Math.max(0, Math.round(now - s.phaseAt)),
  };
  const items = [...s.items, item];
  if (items.length >= MISSING_SHAPE_MAX_ITEMS) return { ...s, items, phase: 'over', ended: 'done' };
  return { ...s, items, phase: 'gap', phaseAt: now };
}

export function runReducer(s: RunState, a: RunAction): RunState {
  if (s.phase === 'over') return s;
  switch (a.type) {
    case 'tick':
      return tick(s, a.now);
    case 'pick':
      return answer(s, a.shape, a.now);
    case 'skip':
      return answer(s, null, a.now);
    case 'stop':
      return { ...s, phase: 'over', ended: 'stopped' };
  }
}

export const remainingMs = (s: RunState) =>
  s.phase === 'countdown' ? s.clockMs : Math.max(0, s.clockMs - s.frame * CLOCK_STEP_MS);

/** What the run reports: null when nothing was answered. */
export const resultOf = (s: RunState): MissingShapeResult | null =>
  s.items.length > 0 ? { items: s.items, ended: s.ended } : null;

export const scoreOf = (s: RunState) =>
  s.items.length ? missingShapeScore({ items: s.items, ended: s.ended }, s.mode) : 0;

/** The last answer's mark and the right shape, for the line under the grid. */
export function lastMark(s: RunState): { mark: MissingShapeMark; answer: number } | null {
  const last = s.items.at(-1);
  if (!last) return null;
  return {
    mark: missingShapeMark(last, s.side),
    answer: missingShapeAnswer(last, s.side) ?? 0,
  };
}

// ---------------------------------------------------------------- the review

export interface ItemReview {
  index: number;
  item: MissingShapeItem;
  mark: MissingShapeMark;
  answer: number;
  cells: number[];
  explanation: Explanation | null;
  level: number;
}

export interface LevelStats {
  level: number;
  played: number;
  right: number;
  /** Mean time of the answers (right or wrong), null when there were none. */
  meanMs: number | null;
}

export interface RunReview {
  right: number;
  wrong: number;
  skipped: number;
  score: number;
  meanMs: number | null;
  byLevel: LevelStats[];
  items: ItemReview[];
  /** Wrong and skipped grids. */
  missed: ItemReview[];
  advice: string[];
}

const mean = (xs: readonly number[]) =>
  xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null;

export function reviewRun(result: MissingShapeResult, mode: string): RunReview {
  const side = sideOf(mode);
  const items = result.items.map((item, index): ItemReview => {
    const g = gridOfItem(item, side);
    return {
      index,
      item,
      mark: missingShapeMark(item, side),
      answer: missingShapeAnswer(item, side) ?? 0,
      cells: g.cells,
      explanation: g.explanation,
      level: g.explanation?.steps.length ?? 2,
    };
  });
  const answered = items.filter((r) => r.mark !== 'skipped');
  const byLevel = MISSING_SHAPE_LEVELS.map((level) => {
    const of = items.filter((r) => r.level === level);
    return {
      level,
      played: of.length,
      right: of.filter((r) => r.mark === 'right').length,
      meanMs: mean(of.filter((r) => r.mark !== 'skipped').map((r) => r.item.ms)),
    };
  });
  const right = items.filter((r) => r.mark === 'right').length;
  const wrong = items.filter((r) => r.mark === 'wrong').length;
  const review: RunReview = {
    right,
    wrong,
    skipped: items.length - right - wrong,
    score: right - wrong,
    meanMs: mean(answered.map((r) => r.item.ms)),
    byLevel,
    items,
    missed: items.filter((r) => r.mark !== 'right'),
    advice: [],
  };
  review.advice = adviceFor(review);
  return review;
}

function adviceFor(r: RunReview): string[] {
  const out: string[] = [];
  const [direct, , two] = r.byLevel as [LevelStats, LevelStats, LevelStats];
  const deeper = r.byLevel.filter((l) => l.level > 0 && l.meanMs !== null);
  const deeperMs = mean(deeper.map((l) => l.meanMs as number));
  const wrongDirect = r.missed.filter((m) => m.mark === 'wrong' && m.level === 0).length;
  const wrongDeep = r.wrong - wrongDirect;
  if (wrongDirect > 0)
    out.push(
      `${wrongDirect === 1 ? 'One grid' : `${wrongDirect} grids`} that the marked cell’s own row and column gave away still went wrong. Sweep the row and then the column once each, naming the shapes as you go: the one never named is the answer.`,
    );
  if (wrongDeep >= 2)
    out.push(
      'When the marked cell’s row and column leave two shapes open, do not choose between them: look along that row and column for an empty cell that is forced (its own row and column hold all but one shape). Whatever it holds is ruled out in the marked cell.',
    );
  if (r.wrong >= 3 && r.wrong * 3 > r.right)
    out.push(
      'A wrong answer costs a point, so a blind pick among four loses half a point on average and a guess between the last two only breaks even. Skip a grid you cannot settle rather than guess.',
    );
  if (out.length < 2 && direct.meanMs !== null && deeperMs !== null && deeperMs > 2 * direct.meanMs)
    out.push(
      `The grids that needed another cell took ${seconds(deeperMs)} against ${seconds(direct.meanMs)} for the direct ones. Look first at the empty cells of the marked cell’s row and column with the most shapes in sight: the forced one is usually among them${two.played ? ', and on the hardest grids it is found from a second forced cell the same way' : ''}.`,
    );
  if (out.length === 0)
    out.push(
      'Every grid you answered was right. The next step is speed: take in the shapes of a row and column at a glance rather than one by one.',
    );
  return out;
}

export const seconds = (ms: number | null) => (ms === null ? '–' : `${(ms / 1000).toFixed(1)} s`);
