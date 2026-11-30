/**
 * Rotation (mental rotation): two figures side by side, and the player answers whether the
 * right one is the left one turned in the plane ("Same") or its mirror image turned ("Mirror").
 * The figures are polyominoes with no symmetry at all, so the answer is always well defined. In
 * `quarter` the turn is a quarter, a half or three quarters; in `free` it is any multiple of 30°
 * and the left figure is tilted too. In `cubes` the figures are an unfolded cube (a net, each
 * face carrying a different mark) and a drawn cube showing three faces, and the question is
 * whether the net folds into that cube.
 *
 * A timed run with no window per pair: a right answer scores 1 and a wrong one costs 1, and
 * since both answers are equally likely, pressing one key (or guessing) scores about nothing.
 *
 * The rules both sides need live here: what a figure may be, how a net folds, and which drawn
 * cubes a net can make, so the check can tell that a missed pair a result carries is one the
 * game could have shown with the answer it claims.
 */
import { z } from 'zod';
import { defineMinigame, MINIGAME_GRACE_MS } from './spec';

export const ROTATION_MODES = ['quarter', 'free', 'cubes'] as const;
export type RotationMode = (typeof ROTATION_MODES)[number];

/** The run's clock, from the end of the countdown. */
export const ROTATION_CLOCK_MS: Record<RotationMode, number> = {
  quarter: 90_000,
  free: 90_000,
  cubes: 120_000,
};
export const rotationClockMs = (mode: string) =>
  ROTATION_CLOCK_MS[mode as RotationMode] ?? ROTATION_CLOCK_MS.quarter;

/** The blank between an answer and the next pair. */
export const ROTATION_GAP_MS = 250;
/**
 * A press sooner than this after a pair appears is a guess made before it was looked at: it is
 * ignored. With the blank it bounds how many pairs a run can answer.
 */
export const ROTATION_MIN_RESPONSE_MS = 200;
export const ROTATION_MIN_TRIAL_MS = ROTATION_MIN_RESPONSE_MS + ROTATION_GAP_MS;
/** The most pairs a run of the mode can answer. */
export const rotationMaxTrials = (mode: string) =>
  Math.floor(rotationClockMs(mode) / ROTATION_MIN_TRIAL_MS);
const MOST_TRIALS = Math.max(...ROTATION_MODES.map(rotationMaxTrials));
const LONGEST_CLOCK_MS = Math.max(...Object.values(ROTATION_CLOCK_MS));

/** The missed pairs a result carries for the review to draw: the first this many. */
export const ROTATION_SHOWN_MISSES = 12;

export const rotationIsCubes = (mode: string) => mode === 'cubes';

/** The turns of a mode, in degrees clockwise: never none, which would make a pair trivial. */
export function rotationAngles(mode: string): number[] {
  if (rotationIsCubes(mode)) return [];
  const step = mode === 'free' ? 30 : 90;
  return Array.from({ length: 360 / step - 1 }, (_, i) => (i + 1) * step);
}

/** The smaller way round of a turn: 270° clockwise is 90° the other way. */
export const rotationTurn = (angle: number) => Math.min(angle % 360, 360 - (angle % 360));

// ---------------------------------------------------------------- the figures

/** Cells in a figure. */
export const ROTATION_FIGURE_CELLS = 7;
/** The widest and tallest a figure is, in cells (wider ones would draw too small). */
export const ROTATION_FIGURE_SPAN = 4;

export type RotationCell = readonly [number, number];

const cellText = (cells: readonly RotationCell[]) => cells.map(([x, y]) => `${x}${y}`).join('');

/** Cells moved so the smallest x and y are 0 and sorted: one figure, one way of writing it. */
export function rotationNormalize(cells: readonly RotationCell[]): RotationCell[] {
  const mx = Math.min(...cells.map((c) => c[0]));
  const my = Math.min(...cells.map((c) => c[1]));
  return cells
    .map(([x, y]): RotationCell => [x - mx, y - my])
    .sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

/** A figure as it is stored: its normalized cells, a digit for x and for y each. */
export const rotationCellsText = (cells: readonly RotationCell[]) =>
  cellText(rotationNormalize(cells));

export function rotationParseCells(text: string): RotationCell[] {
  const out: RotationCell[] = [];
  for (let i = 0; i + 1 < text.length; i += 2) out.push([Number(text[i]), Number(text[i + 1])]);
  return out;
}

/** A quarter turn clockwise on the screen (y grows downwards): right becomes down. */
const quarterTurn = (cells: readonly RotationCell[]) =>
  cells.map(([x, y]): RotationCell => [-y, x]);
/** Flipped left to right. */
export const rotationMirror = (cells: readonly RotationCell[]) =>
  cells.map(([x, y]): RotationCell => [-x, y]);

/**
 * The figure's eight images, written normalized: its four quarter turns, then the four of its
 * mirror image.
 */
export function rotationImages(cells: readonly RotationCell[]): string[] {
  const out: string[] = [];
  for (const start of [cells, rotationMirror(cells)]) {
    let c: readonly RotationCell[] = start;
    for (let k = 0; k < 4; k++) {
      out.push(rotationCellsText(c));
      c = quarterTurn(c);
    }
  }
  return out;
}

/**
 * The figure has no symmetry: its eight images differ. Then no turn but a whole one maps it to
 * itself, and its mirror image is no turn of it, so "same" and "mirror" never both hold. Turns
 * that are not quarter turns need no check: they take the square grid off itself, so no turn of
 * 30° or 60° can map a figure of grid cells onto one.
 */
export const rotationAsymmetric = (cells: readonly RotationCell[]) =>
  new Set(rotationImages(cells)).size === 8;

/** The figure's canonical form: the same for all eight images. */
export const rotationShapeKey = (cells: readonly RotationCell[]) =>
  [...rotationImages(cells)].sort()[0] as string;

/** Every cell reaches every other through cells sharing a side. */
export function rotationConnected(cells: readonly RotationCell[]): boolean {
  if (cells.length === 0) return false;
  const key = ([x, y]: RotationCell) => `${x},${y}`;
  const all = new Set(cells.map(key));
  if (all.size !== cells.length) return false;
  const seen = new Set([key(cells[0] as RotationCell)]);
  const todo = [cells[0] as RotationCell];
  while (todo.length) {
    const [x, y] = todo.pop() as RotationCell;
    for (const n of [
      [x + 1, y],
      [x - 1, y],
      [x, y + 1],
      [x, y - 1],
    ] as RotationCell[]) {
      const k = key(n);
      if (all.has(k) && !seen.has(k)) {
        seen.add(k);
        todo.push(n);
      }
    }
  }
  return seen.size === cells.length;
}

/** A figure the game may show: its size, connected, within the span, no symmetry. */
export function rotationFigureOk(cells: readonly RotationCell[]): boolean {
  if (cells.length !== ROTATION_FIGURE_CELLS || !rotationConnected(cells)) return false;
  const n = rotationNormalize(cells);
  const span = (i: 0 | 1) => Math.max(...n.map((c) => c[i])) + 1;
  return (
    span(0) <= ROTATION_FIGURE_SPAN && span(1) <= ROTATION_FIGURE_SPAN && rotationAsymmetric(n)
  );
}

// ---------------------------------------------------------------- the cubes

/**
 * The marks on a cube's faces. Each looks the same under every quarter turn and flip of its
 * face, so a face's mark never shows which way up the face is: whether a net can make a cube
 * depends only on which faces meet and the order they go round each corner. No two of them turn
 * into each other when a face is seen at a slant (a plus and a diagonal cross would: on the top
 * of the drawn cube a plus runs corner to corner), so there is no diagonal cross.
 */
export const ROTATION_MARKS = ['disc', 'ring', 'plus', 'square', 'frame', 'dots'] as const;
export type RotationMark = (typeof ROTATION_MARKS)[number];

export type RotationVec = readonly [number, number, number];

const neg = (a: RotationVec): RotationVec => [-a[0], -a[1], -a[2]];
const crossOf = (a: RotationVec, b: RotationVec): RotationVec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const same = (a: RotationVec, b: RotationVec) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
export const rotationVecKey = (a: RotationVec) => a.join(',');

/**
 * How a net folds: the outward normal of each cell's face, in the order of `cells`, or null when
 * the cells are not a net of a cube (not six, not joined, or two land on one face).
 *
 * The net lies flat with its marked side towards the viewer and the cube is folded behind it,
 * so the marks end up outside. Each cell keeps a frame: its face's outward normal `n` and the
 * directions on the cube of the screen's right (`ex`) and down (`ey`). The first cell is the
 * face towards the viewer (+z), with right +x and down −y. Folding the neighbour on the right
 * over the edge makes it the face whose normal was this cell's right, and on it the screen's
 * right now points into the cube (−n); the other moves are the same rule turned. The frame
 * stays right handed, as seen from outside (ex × ey = −n), so the folded cube is the net's
 * cube, not its mirror image.
 */
export function rotationFold(cells: readonly RotationCell[]): RotationVec[] | null {
  if (cells.length !== 6 || !rotationConnected(cells)) return null;
  const at = new Map(cells.map(([x, y], i) => [`${x},${y}`, i]));
  const frames: ({ n: RotationVec; ex: RotationVec; ey: RotationVec } | undefined)[] = [];
  frames[0] = { n: [0, 0, 1], ex: [1, 0, 0], ey: [0, -1, 0] };
  const todo = [0];
  while (todo.length) {
    const i = todo.shift() as number;
    const f = frames[i];
    const c = cells[i];
    if (!f || !c) continue;
    const moves: [number, number, { n: RotationVec; ex: RotationVec; ey: RotationVec }][] = [
      [1, 0, { n: f.ex, ex: neg(f.n), ey: f.ey }],
      [-1, 0, { n: neg(f.ex), ex: f.n, ey: f.ey }],
      [0, 1, { n: f.ey, ex: f.ex, ey: neg(f.n) }],
      [0, -1, { n: neg(f.ey), ex: f.ex, ey: f.n }],
    ];
    for (const [dx, dy, next] of moves) {
      const j = at.get(`${c[0] + dx},${c[1] + dy}`);
      if (j === undefined || frames[j]) continue;
      frames[j] = next;
      todo.push(j);
    }
  }
  const normals = frames.map((f) => f?.n as RotationVec);
  return new Set(normals.map(rotationVecKey)).size === 6 ? normals : null;
}

/** How a drawn cube stands against a net. */
export const ROTATION_CUBE_KINDS = ['same', 'reversed', 'opposite'] as const;
export type RotationCubeKind = (typeof ROTATION_CUBE_KINDS)[number];

/**
 * Whether the net makes the drawn cube. `net` is the cell of each mark, in `ROTATION_MARKS`
 * order; `view` the marks of the drawn cube's left, right and top faces. The drawing is the cube
 * seen from a corner, looking along (−1, −1, −1): its left face is the one facing +x, its right
 * +y, its top +z, and +x × +y = +z. So the cube can look like the drawing exactly when the
 * normals of the three marks it shows satisfy left × right = top: `same`. Two of them on
 * opposite faces can never be seen together (`opposite`); three faces that do meet at a corner
 * but go round it the other way are the mirror image of the corner (`reversed`). Null when the
 * cells are not a net or the view's marks are not three different ones.
 */
export function rotationCubeKind(
  net: readonly RotationCell[],
  view: readonly number[],
): RotationCubeKind | null {
  const normals = rotationFold(net);
  if (!normals || view.length !== 3 || new Set(view).size !== 3) return null;
  const [l, r, t] = view.map((m) => normals[m]);
  if (!l || !r || !t) return null;
  if (same(l, neg(r)) || same(l, neg(t)) || same(r, neg(t))) return 'opposite';
  return same(crossOf(l, r), t) ? 'same' : 'reversed';
}

// ---------------------------------------------------------------- the result

export const ROTATION_KINDS = ['same', 'mirror', 'reversed', 'opposite'] as const;
export const RotationKind = z.enum(ROTATION_KINDS);
export type RotationKind = z.infer<typeof RotationKind>;

/** The kinds of a mode: same and mirror for figures, the cube kinds for cubes. */
export const rotationKinds = (mode: string): readonly RotationKind[] =>
  rotationIsCubes(mode) ? ROTATION_CUBE_KINDS : ['same', 'mirror'];

/** A missed pair of figures, for the review to draw. */
export const RotationFigurePair = z.object({
  /** The left figure's cells (normalized), a digit for x and one for y each. */
  cells: z.string().regex(/^(?:[0-3]{2}){7}$/),
  /** How far the left figure is turned as drawn, degrees clockwise (0 in `quarter`). */
  base: z.int().min(0).max(330).multipleOf(30),
});
export type RotationFigurePair = z.infer<typeof RotationFigurePair>;

/** A missed pair of a net and a cube, for the review to draw. */
export const RotationCubePair = z.object({
  /** The cell of each mark, in `ROTATION_MARKS` order, a digit for x and one for y each. */
  net: z.string().regex(/^(?:[0-4]{2}){6}$/),
  /** The marks of the drawn cube's left, right and top faces. */
  view: z.string().regex(/^[0-5]{3}$/),
});
export type RotationCubePair = z.infer<typeof RotationCubePair>;

export const RotationTrial = z.object({
  /** What the pair was: `same` is the yes of every mode. */
  kind: RotationKind,
  /**
   * The right figure's turn, degrees clockwise: from the left one for a same pair, from the left
   * one flipped left to right for a mirror pair; 0 for cubes.
   */
  angle: z.int().min(0).max(330).multipleOf(30),
  outcome: z.enum(['right', 'wrong']),
  /** Whole milliseconds from the pair appearing to the answer. */
  ms: z.int().min(ROTATION_MIN_RESPONSE_MS).max(LONGEST_CLOCK_MS),
  /** The pair, on the first `ROTATION_SHOWN_MISSES` wrong answers of a figure mode only. */
  figure: RotationFigurePair.optional(),
  /** The pair, on the first `ROTATION_SHOWN_MISSES` wrong answers of `cubes` only. */
  cube: RotationCubePair.optional(),
});
export type RotationTrial = z.infer<typeof RotationTrial>;

export const RotationResult = z.object({
  trials: z.array(RotationTrial).min(1).max(MOST_TRIALS),
});
export type RotationResult = z.infer<typeof RotationResult>;

/** The net and view of a stored cube pair, as `rotationCubeKind` takes them. */
export const rotationCubePairOf = (p: RotationCubePair) => ({
  net: rotationParseCells(p.net),
  view: [...p.view].map(Number),
});

/** Right answers less wrong ones. */
export const rotationScore = (trials: readonly RotationTrial[]) =>
  trials.reduce((s, t) => s + (t.outcome === 'right' ? 1 : -1), 0);

function trialProblems(t: RotationTrial, mode: string, shown: boolean): string | null {
  if (!rotationKinds(mode).includes(t.kind)) return `a ${t.kind} pair, which this mode never has`;
  if (rotationIsCubes(mode) ? t.angle !== 0 : !rotationAngles(mode).includes(t.angle))
    return `a turn of ${t.angle}°, which this mode never has`;
  if (t.figure && t.cube) return 'two pairs';
  const pair = t.figure ?? t.cube;
  if (shown !== (pair !== undefined))
    return shown ? 'no pair, which an early miss carries' : 'a pair it should not carry';
  if (t.cube) {
    if (!rotationIsCubes(mode)) return 'a cube in a mode of figures';
    const { net, view } = rotationCubePairOf(t.cube);
    const kind = rotationCubeKind(net, view);
    if (kind === null) return 'a net or a cube the game never draws';
    if (kind !== t.kind) return `a cube named ${t.kind} that is ${kind}`;
  }
  if (t.figure) {
    if (rotationIsCubes(mode)) return 'a figure in the mode of cubes';
    const cells = rotationParseCells(t.figure.cells);
    if (!rotationFigureOk(cells) || rotationCellsText(cells) !== t.figure.cells)
      return 'a figure the game never draws';
    if (mode === 'quarter' && t.figure.base !== 0) return 'a tilted figure in quarter turns';
  }
  return null;
}

export const rotation = defineMinigame<RotationResult>({
  id: 'rotation',
  title: 'Rotation',
  blurb:
    'Tell a turned figure from its mirror image, or whether an unfolded cube makes the cube drawn beside it.',
  group: 'planning',
  modes: [
    {
      id: 'quarter',
      label: 'Quarter turns',
      hint: 'Figures turned by quarter, half or three-quarter turns.',
    },
    {
      id: 'free',
      label: 'Any angle',
      hint: 'Both figures tilted, turned by any multiple of 30°.',
    },
    {
      id: 'cubes',
      label: 'Cube nets',
      hint: 'Does the unfolded cube fold into the cube drawn beside it?',
    },
  ],
  result: RotationResult,
  check(result, mode, elapsedMs) {
    const problems: string[] = [];
    const { trials } = result;
    if (trials.length > rotationMaxTrials(mode))
      problems.push(`${trials.length} pairs cannot be answered in one run of this mode`);
    const spent = trials.reduce((s, t) => s + t.ms, 0) + (trials.length - 1) * ROTATION_GAP_MS;
    if (spent > rotationClockMs(mode)) problems.push('the answers take longer than the clock');
    if (spent > elapsedMs + MINIGAME_GRACE_MS)
      problems.push('the answers take longer than the run lasted');
    let misses = 0;
    trials.forEach((t, i) => {
      const shown = t.outcome === 'wrong' && misses < ROTATION_SHOWN_MISSES;
      if (t.outcome === 'wrong') misses++;
      const p = trialProblems(t, mode, shown);
      if (p) problems.push(`pair ${i + 1} has ${p}`);
    });
    return problems.slice(0, 3);
  },
  score: (result) => rotationScore(result.trials),
  scoreUnit: 'points',
  // The 3-2-1 and the clock.
  maxElapsedMs: (mode) => 3_000 + rotationClockMs(mode),
});
