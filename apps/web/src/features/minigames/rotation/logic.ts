import {
  ROTATION_FIGURE_CELLS,
  ROTATION_GAP_MS,
  ROTATION_MARKS,
  ROTATION_MIN_RESPONSE_MS,
  ROTATION_SHOWN_MISSES,
  type RotationCell,
  type RotationCubeKind,
  type RotationKind,
  type RotationResult,
  type RotationTrial,
  type RotationVec,
  rotationAngles,
  rotationCellsText,
  rotationClockMs,
  rotationCubeKind,
  rotationCubePairOf,
  rotationFigureOk,
  rotationFold,
  rotationIsCubes,
  rotationKinds,
  rotationMaxTrials,
  rotationNormalize,
  rotationParseCells,
  rotationScore,
  rotationShapeKey,
  rotationTurn,
  rotationVecKey,
} from '@ipp/contracts';
import { COUNTDOWN_MS, countdownDigit } from '../shell/logic';
import { Rng, shuffled } from '../shell/rng';

/** The longest run of one answer in a row: a longer one would feel like a broken game. */
export const MAX_STREAK = 5;

export interface FigurePair {
  type: 'figure';
  kind: 'same' | 'mirror';
  cells: RotationCell[];
  base: number;
  angle: number;
}

export interface CubePair {
  type: 'cube';
  kind: RotationCubeKind;
  net: RotationCell[];
  view: [number, number, number];
}

export type RotationPair = FigurePair | CubePair;

export const isSame = (p: { kind: RotationKind }) => p.kind === 'same';

const netText = (net: readonly RotationCell[]) => net.map(([x, y]) => `${x}${y}`).join('');

export const pairKey = (p: RotationPair) =>
  p.type === 'figure'
    ? `${rotationCellsText(p.cells)}@${p.base}`
    : `${netText(p.net)}/${p.view.join('')}`;

const fullKey = (p: RotationPair) =>
  p.type === 'figure' ? `${pairKey(p)}/${p.angle}/${p.kind}` : pairKey(p);

function answers(rng: Rng, n: number): boolean[] {
  const out: boolean[] = [];
  let streak = 0;
  for (let i = 0; i < n; i++) {
    const prev = out.at(-1);
    let yes = rng.chance(0.5);
    if (prev !== undefined && streak >= MAX_STREAK && yes === prev) yes = !prev;
    streak = yes === prev ? streak + 1 : 1;
    out.push(yes);
  }
  return out;
}

const NEIGHBOURS: readonly RotationCell[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

function polyominoes(n: number): RotationCell[][] {
  let level = new Map<string, RotationCell[]>([['00', [[0, 0]]]]);
  for (let k = 2; k <= n; k++) {
    const next = new Map<string, RotationCell[]>();
    for (const cells of level.values()) {
      const has = new Set(cells.map(([x, y]) => `${x},${y}`));
      for (const [x, y] of cells)
        for (const [dx, dy] of NEIGHBOURS) {
          if (has.has(`${x + dx},${y + dy}`)) continue;
          const grown = rotationNormalize([...cells, [x + dx, y + dy]]);
          const key = rotationCellsText(grown);
          if (!next.has(key)) next.set(key, grown);
        }
    }
    level = next;
  }
  return [...level.values()];
}

let figureCache: { cells: RotationCell[]; shape: string }[] | null = null;

function figures(): { cells: RotationCell[]; shape: string }[] {
  figureCache ??= polyominoes(ROTATION_FIGURE_CELLS)
    .filter(rotationFigureOk)
    .map((cells) => ({ cells, shape: rotationShapeKey(cells) }));
  return figureCache;
}

let netCache: RotationCell[][] | null = null;

function cubeNets(): RotationCell[][] {
  netCache ??= polyominoes(6).filter((cells) => rotationFold(cells) !== null);
  return netCache;
}

function markNormals(net: readonly RotationCell[]): RotationVec[] {
  const normals = rotationFold(net);
  if (!normals) throw new Error('not a net');
  return normals;
}

const cross = (a: RotationVec, b: RotationVec): RotationVec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a: RotationVec, b: RotationVec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function oppositeMark(net: readonly RotationCell[], mark: number): number {
  const normals = markNormals(net);
  const n = normals[mark] as RotationVec;
  return normals.findIndex((m) => dot(m, n) === -1);
}

/**
 * A cube pair of `kind`: a net with the marks dealt over its cells, and a corner of the folded
 * cube as the drawing shows it (left × right = top). A reversed cube swaps two of the faces
 * shown, which turns the corner into its mirror image; an opposite one replaces a face by the
 * one opposite another face shown, so the two would have to meet.
 */
function cubePair(rng: Rng, kind: RotationCubeKind): CubePair {
  const cells = rng.pick(cubeNets());
  const order = shuffled([0, 1, 2, 3, 4, 5], rng);
  const net: RotationCell[] = [];
  order.forEach((mark, i) => {
    net[mark] = cells[i] as RotationCell;
  });
  const normals = markNormals(net);
  const l = rng.int(0, 5);
  const ln = normals[l] as RotationVec;
  const r = rng.pick(normals.flatMap((n, i) => (dot(n, ln) === 0 ? [i] : [])));
  const tn = cross(ln, normals[r] as RotationVec);
  const t = normals.findIndex((n) => rotationVecKey(n) === rotationVecKey(tn));
  const view: [number, number, number] = [l, r, t];
  if (kind === 'reversed') {
    const i = rng.int(0, 2);
    const j = (i + rng.int(1, 2)) % 3;
    [view[i], view[j]] = [view[j] as number, view[i] as number];
  } else if (kind === 'opposite') {
    const i = rng.int(0, 2);
    const j = (i + rng.int(1, 2)) % 3;
    view[i] = oppositeMark(net, view[j] as number);
  }
  return { type: 'cube', kind, net, view };
}

const pairCount = (mode: string) => rotationMaxTrials(mode) + 1;

export function rotationPairs(seed: number, mode: string): RotationPair[] {
  const rng = new Rng((seed ^ 0x5bd1_e995) >>> 0);
  const yes = answers(rng, pairCount(mode));
  const seen = new Set<string>();
  const out: RotationPair[] = [];
  const angles = rotationAngles(mode);
  let lastShape = '';
  for (const y of yes) {
    for (;;) {
      let p: RotationPair;
      let shape = '';
      if (rotationIsCubes(mode)) {
        p = cubePair(rng, y ? 'same' : rng.chance(0.5) ? 'reversed' : 'opposite');
      } else {
        const fig = rng.pick(figures());
        if (fig.shape === lastShape) continue;
        shape = fig.shape;
        p = {
          type: 'figure',
          kind: y ? 'same' : 'mirror',
          cells: fig.cells,
          base: mode === 'free' ? rng.int(0, 11) * 30 : 0,
          angle: rng.pick(angles),
        };
      }
      const key = fullKey(p);
      if (seen.has(key)) continue;
      seen.add(key);
      lastShape = shape;
      out.push(p);
      break;
    }
  }
  return out;
}

export const BOX = 100;
const MAX_CELL = 15;
const MARGIN = 5;

interface Placement {
  gx: number;
  gy: number;
  cell: number;
}

export function placement(cells: readonly RotationCell[]): Placement {
  const gx = cells.reduce((s, c) => s + c[0] + 0.5, 0) / cells.length;
  const gy = cells.reduce((s, c) => s + c[1] + 0.5, 0) / cells.length;
  let r = 0;
  for (const [x, y] of cells)
    for (const [cx, cy] of [
      [x, y],
      [x + 1, y],
      [x, y + 1],
      [x + 1, y + 1],
    ] as const)
      r = Math.max(r, Math.hypot(cx - gx, cy - gy));
  return { gx, gy, cell: Math.min(MAX_CELL, (BOX / 2 - MARGIN) / r) };
}

/**
 * How one side of a figure pair is drawn: its turn and whether it is flipped. The right figure
 * of a same pair is the left one turned by the pair's angle; of a mirror pair, the left one as
 * it would look flipped left to right on the screen, then turned by the angle. Flipping the
 * tilted left figure on the screen undoes its tilt (a flip after a turn is the flip before the
 * opposite turn), hence the angle less the tilt.
 */
export function sideOf(p: FigurePair, side: 'left' | 'right') {
  if (side === 'left') return { angle: p.base, flip: false };
  return p.kind === 'mirror'
    ? { angle: (p.angle - p.base + 360) % 360, flip: true }
    : { angle: (p.base + p.angle) % 360, flip: false };
}

export function figureTransform(pl: Placement, angle: number, flip: boolean): string {
  return `translate(${BOX / 2} ${BOX / 2}) rotate(${angle}) scale(${flip ? -pl.cell : pl.cell} ${pl.cell}) translate(${-pl.gx} ${-pl.gy})`;
}

export function drawnPoint(
  pl: Placement,
  angle: number,
  flip: boolean,
  [px, py]: readonly [number, number],
): [number, number] {
  const x = (px - pl.gx) * pl.cell * (flip ? -1 : 1);
  const y = (py - pl.gy) * pl.cell;
  const a = (angle * Math.PI) / 180;
  return [BOX / 2 + x * Math.cos(a) - y * Math.sin(a), BOX / 2 + x * Math.sin(a) + y * Math.cos(a)];
}

export function netPlacement(net: readonly RotationCell[]) {
  const w = Math.max(...net.map((c) => c[0])) + 1;
  const h = Math.max(...net.map((c) => c[1])) + 1;
  const cell = Math.min(24, (BOX - 2 * MARGIN) / Math.max(w, h));
  return { cell, x0: (BOX - w * cell) / 2, y0: (BOX - h * cell) / 2 };
}

const SIN60 = Math.sqrt(3) / 2;
const project = ([x, y, z]: RotationVec): [number, number] => [(y - x) * SIN60, (x + y) / 2 - z];

export function cubeFaces(edge: number): { side: 'left' | 'right' | 'top'; matrix: string }[] {
  const faces: {
    side: 'left' | 'right' | 'top';
    o: RotationVec;
    a: RotationVec;
    b: RotationVec;
  }[] = [
    { side: 'left', o: [1, 0, 0], a: [0, 1, 0], b: [0, 0, 1] },
    { side: 'right', o: [0, 1, 0], a: [1, 0, 0], b: [0, 0, 1] },
    { side: 'top', o: [0, 0, 1], a: [1, 0, 0], b: [0, 1, 0] },
  ];
  const [mx, my] = project([0.5, 0.5, 0.5]);
  const f = (n: number) => Number(n.toFixed(3));
  return faces.map(({ side, o, a, b }) => {
    const [ox, oy] = project(o);
    const [ax, ay] = project(a);
    const [bx, by] = project(b);
    return {
      side,
      matrix: `matrix(${f(ax * edge)} ${f(ay * edge)} ${f(bx * edge)} ${f(by * edge)} ${f(BOX / 2 + (ox - mx) * edge)} ${f(BOX / 2 + (oy - my) * edge)})`,
    };
  });
}

export type Phase = 'countdown' | 'pair' | 'blank' | 'over';

export interface RunState {
  mode: string;
  seed: number;
  pairs: RotationPair[];
  phase: Phase;
  phaseAt: number;
  frame: number;
  startAt: number;
  secondsLeft: number;
  index: number;
  trials: RotationTrial[];
}

type RunAction =
  | { type: 'tick'; now: number }
  | { type: 'answer'; same: boolean; now: number }
  | { type: 'stop' };

export const initRun = (mode: string, seed: number, now: number): RunState => ({
  mode,
  seed,
  pairs: rotationPairs(seed, mode),
  phase: 'countdown',
  phaseAt: now,
  frame: 3,
  startAt: now + COUNTDOWN_MS,
  secondsLeft: rotationClockMs(mode) / 1000,
  index: 0,
  trials: [],
});

export const currentPair = (s: RunState): RotationPair | null =>
  s.phase === 'pair' ? (s.pairs[s.index] ?? null) : null;

export const runScore = (s: RunState) => rotationScore(s.trials);

function stored(p: RotationPair): Pick<RotationTrial, 'figure' | 'cube'> {
  if (p.type === 'figure') return { figure: { cells: rotationCellsText(p.cells), base: p.base } };
  return { cube: { net: netText(p.net), view: p.view.join('') } };
}

function tick(s0: RunState, now: number): RunState {
  let s = s0;
  if (s.phase === 'countdown') {
    const digit = countdownDigit(now - s.phaseAt);
    if (digit !== null) return digit === s.frame ? s : { ...s, frame: digit };
    s = { ...s, phase: 'pair', phaseAt: s.startAt, index: 0 };
  }
  const endAt = s.startAt + rotationClockMs(s.mode);
  if (now >= endAt) return { ...s, phase: 'over', phaseAt: endAt, secondsLeft: 0 };
  if (s.phase === 'blank' && now >= s.phaseAt + ROTATION_GAP_MS) {
    const index = s.index + 1;
    s =
      index >= s.pairs.length
        ? { ...s, phase: 'over' }
        : { ...s, phase: 'pair', phaseAt: s.phaseAt + ROTATION_GAP_MS, index };
  }
  const secondsLeft = Math.max(0, Math.ceil((endAt - now) / 1000));
  return secondsLeft === s.secondsLeft ? s : { ...s, secondsLeft };
}

export function runReducer(s: RunState, a: RunAction): RunState {
  if (s.phase === 'over') return s;
  switch (a.type) {
    case 'tick':
      return tick(s, a.now);
    case 'answer': {
      const at = tick(s, a.now);
      const pair = currentPair(at);
      if (!pair) return at;
      const ms = Math.floor(a.now - at.phaseAt);
      if (ms < ROTATION_MIN_RESPONSE_MS) return at;
      const right = a.same === isSame(pair);
      const misses = at.trials.filter((t) => t.outcome === 'wrong').length;
      const trial: RotationTrial = {
        kind: pair.kind,
        angle: pair.type === 'figure' ? pair.angle : 0,
        outcome: right ? 'right' : 'wrong',
        ms,
        ...(!right && misses < ROTATION_SHOWN_MISSES ? stored(pair) : {}),
      };
      return { ...at, phase: 'blank', phaseAt: a.now, trials: [...at.trials, trial] };
    }
    case 'stop':
      return { ...s, phase: 'over' };
  }
}

export const resultOf = (s: RunState): RotationResult | null =>
  s.trials.length > 0 ? { trials: s.trials } : null;

const mean = (xs: number[]) =>
  xs.length > 0 ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null;

export interface Tally {
  total: number;
  right: number;
  meanMs: number | null;
}

function tally(trials: readonly RotationTrial[]): Tally {
  const right = trials.filter((t) => t.outcome === 'right');
  return { total: trials.length, right: right.length, meanMs: mean(right.map((t) => t.ms)) };
}

export const accuracyPct = (t: Tally) =>
  t.total > 0 ? Math.round((100 * t.right) / t.total) : null;

export const answeredSame = (t: RotationTrial) => (t.kind === 'same') === (t.outcome === 'right');

function missedPair(t: RotationTrial): RotationPair | null {
  if (t.figure && (t.kind === 'same' || t.kind === 'mirror'))
    return {
      type: 'figure',
      kind: t.kind,
      cells: rotationParseCells(t.figure.cells),
      base: t.figure.base,
      angle: t.angle,
    };
  if (t.cube && t.kind !== 'mirror') {
    const { net, view } = rotationCubePairOf(t.cube);
    if (rotationCubeKind(net, view) !== t.kind) return null;
    return { type: 'cube', kind: t.kind, net, view: view as [number, number, number] };
  }
  return null;
}

interface RotationSummary {
  all: Tally;
  yes: Tally;
  no: Tally;
  kinds: { kind: RotationKind; tally: Tally }[];
  turns: { turn: number; tally: Tally }[];
  saidSame: number;
  misses: { trial: RotationTrial; pair: RotationPair }[];
  wrong: number;
}

export function summarize(r: RotationResult, mode: string): RotationSummary {
  const t = r.trials;
  const turns = [...new Set(rotationAngles(mode).map(rotationTurn))].sort((a, b) => a - b);
  return {
    all: tally(t),
    yes: tally(t.filter((x) => x.kind === 'same')),
    no: tally(t.filter((x) => x.kind !== 'same')),
    kinds: rotationKinds(mode).map((kind) => ({
      kind,
      tally: tally(t.filter((x) => x.kind === kind)),
    })),
    turns: turns.map((turn) => ({
      turn,
      tally: tally(t.filter((x) => rotationTurn(x.angle) === turn)),
    })),
    saidSame: t.length ? t.filter(answeredSame).length / t.length : 0,
    misses: t.flatMap((trial) => {
      const pair = missedPair(trial);
      return pair ? [{ trial, pair }] : [];
    }),
    wrong: t.filter((x) => x.outcome === 'wrong').length,
  };
}

const GUESSING = 0.65;

export function advice(s: RotationSummary, mode: string): string[] {
  const out: string[] = [];
  const acc = s.all.total ? s.all.right / s.all.total : 0;
  const cubes = rotationIsCubes(mode);
  if (s.all.total >= 10 && acc < GUESSING)
    out.push(
      `${Math.round(acc * 100)}% right is not far from guessing, which scores nothing on average: a wrong answer costs what a right one earns. Take the second or two it needs to be sure.`,
    );
  if (s.all.total >= 10 && Math.abs(s.saidSame - 0.5) > 0.15) {
    const leaning = s.saidSame > 0.5 ? (cubes ? 'Yes' : 'Same') : cubes ? 'No' : 'Mirror';
    out.push(
      `You answered ${leaning} ${Math.round(Math.max(s.saidSame, 1 - s.saidSame) * 100)}% of the time, though the two answers come equally often. When unsure you leaned one way; check the pair instead.`,
    );
  }
  if (cubes) {
    const opposite = s.kinds.find((k) => k.kind === 'opposite')?.tally;
    const reversed = s.kinds.find((k) => k.kind === 'reversed')?.tally;
    if (opposite && opposite.total - opposite.right >= 2)
      out.push(
        'Some drawn cubes showed two faces that are opposite in the net. Two faces with one face between them in a straight line of the net are opposite, and opposite faces never show together: check that first, it rules a cube out at a glance.',
      );
    if (reversed && reversed.total - reversed.right >= 2)
      out.push(
        'Three faces that do meet can still go round their corner the wrong way. Pick the face that is on top in the drawing, find it in the net, and fold its two neighbours up in your head: read them round in order (left, then right) and compare.',
      );
  } else {
    const timed = s.turns.filter((x) => x.tally.meanMs !== null);
    const first = timed[0];
    const last = timed.at(-1);
    if (first && last && last.turn > first.turn && last.tally.meanMs !== null) {
      const slower = last.tally.meanMs - (first.tally.meanMs ?? 0);
      if (slower > 250)
        out.push(
          `Your right answers took ${seconds(first.tally.meanMs ?? 0)} at ${first.turn}° and ${seconds(last.tally.meanMs)} at ${last.turn}°: you turn the figure in your head, and a bigger turn takes longer. Turn it the short way round, and track one feature (the end of the longest arm, a lone cell) rather than the whole figure.`,
        );
    }
    out.push(
      'To tell a mirror image, start at one feature of each figure and go round both the same way (clockwise): if the other features come in the same order, the figure is only turned.',
    );
  }
  if (out.length === 0)
    out.push(
      s.wrong === 0
        ? 'No misses. The score now grows with speed: more pairs answered in the time means more points.'
        : 'Your misses were spread out, with no one weakness. Keep a steady pace.',
    );
  return out;
}

export const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

function turnWords(angle: number): string {
  const a = ((angle % 360) + 360) % 360;
  if (a === 180) return 'half a turn';
  return a < 180 ? `${a}° clockwise` : `${360 - a}° anticlockwise`;
}

const MARK_NAMES: Record<(typeof ROTATION_MARKS)[number], string> = {
  disc: 'disc',
  ring: 'ring',
  plus: 'plus',
  square: 'filled square',
  frame: 'open square',
  dots: 'four dots',
};
const markName = (m: number) => MARK_NAMES[ROTATION_MARKS[m] ?? 'disc'];

export function explain(p: RotationPair): string {
  if (p.type === 'figure')
    return p.kind === 'same'
      ? `Same figure, turned ${turnWords(p.angle)}.`
      : `Mirror image: flipped left to right, then turned ${turnWords(p.angle)}.`;
  if (p.kind === 'same') return 'It can: the three faces meet at a corner in this order.';
  if (p.kind === 'reversed')
    return 'It cannot: the three faces meet at a corner, but go round it the other way.';
  const [a, b] = oppositePair(p);
  return `It cannot: the ${markName(a)} and the ${markName(b)} are on opposite faces.`;
}

function oppositePair(p: CubePair): [number, number] {
  for (let i = 0; i < 3; i++)
    for (let j = i + 1; j < 3; j++) {
      const a = p.view[i] as number;
      const b = p.view[j] as number;
      if (oppositeMark(p.net, a) === b) return [a, b];
    }
  return [p.view[0], p.view[1]];
}
