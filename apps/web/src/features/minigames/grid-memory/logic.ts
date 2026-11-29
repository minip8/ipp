/**
 * Grid memory, in the browser: the rounds (from the run's seed and the round's index), the run
 * as a pure reducer driven by the clock and the taps, and what the review shows. The staircase
 * and the marking are the contract's (`gridMemoryNextSize`, `gridMemoryTapOk`,
 * `gridMemoryRecalled`), so what this plays is what the API accepts.
 */
import {
  GRID_MEMORY_DECOYS_FROM,
  type GridMemoryResult,
  type GridMemoryRound,
  gridMemoryDecoyCount,
  gridMemoryNextSize,
  gridMemoryRecalled,
  gridMemorySide,
  gridMemorySpanOf,
  gridMemoryTapOk,
} from '@ipp/contracts';
import { COUNTDOWN_MS, countdownDigit } from '../shell/logic';
import { Rng, shuffled } from '../shell/rng';

/** A pattern is on screen for this long, plus `PATTERN_PER_CELL_MS` a cell (decoys count). */
export const PATTERN_BASE_MS = 900;
export const PATTERN_PER_CELL_MS = 150;
/** In a sequence each cell is lit for this long … */
export const SEQUENCE_ON_MS = 600;
/** … then dark for this long before the next. */
export const SEQUENCE_OFF_MS = 250;
export const SEQUENCE_STEP_MS = SEQUENCE_ON_MS + SEQUENCE_OFF_MS;
/** The blank between the cells going dark and taps being taken. */
export const BLANK_MS = 400;
/** How long the mark of a round stays before the next one starts. */
export const FEEDBACK_MS = 1200;

/** The part of a round that is shown (the taps come later). */
export type GridRound = Pick<GridMemoryRound, 'side' | 'targets' | 'decoys'>;

/**
 * The `index`-th round of a run, `size` targets on its grid. The targets are a uniform draw of
 * distinct cells (in the order they light up, for `sequence`); about half the pattern rounds from
 * five cells on also show decoys, drawn from the cells left. A function of the seed, the index,
 * the size and the mode alone: the reducer stays pure.
 */
export function roundAt(seed: number, index: number, size: number, mode: string): GridRound {
  const rng = new Rng((seed ^ Math.imul(index + 1, 0x85ebca6b)) >>> 0);
  const side = gridMemorySide(size);
  const cells = shuffled(
    Array.from({ length: side * side }, (_, i) => i),
    rng,
  );
  const picked = cells.slice(0, size);
  const withDecoys = mode === 'pattern' && size >= GRID_MEMORY_DECOYS_FROM && rng.chance(0.5);
  const decoys = withDecoys
    ? cells.slice(size, size + gridMemoryDecoyCount(size)).sort((a, b) => a - b)
    : [];
  return {
    side,
    targets: mode === 'sequence' ? picked : picked.sort((a, b) => a - b),
    decoys,
  };
}

/** How long a round's cells are on screen, before the blank. */
export function showMs(round: GridRound, mode: string): number {
  if (mode === 'sequence') return round.targets.length * SEQUENCE_STEP_MS - SEQUENCE_OFF_MS;
  return PATTERN_BASE_MS + PATTERN_PER_CELL_MS * (round.targets.length + round.decoys.length);
}

export type Phase = 'countdown' | 'showing' | 'blank' | 'recall' | 'feedback' | 'over';

export interface RunState {
  mode: string;
  seed: number;
  phase: Phase;
  /** When the phase began (`performance.now()`). */
  phaseAt: number;
  /**
   * What the clock shows within the phase: the countdown's digit, or while showing a sequence
   * the position of the lit cell (`-1` between two). A tick that changes neither this nor the
   * phase returns the same state.
   */
  frame: number;
  /** The round being shown or recalled (the last one, once the run is over); null before. */
  round: GridRound | null;
  taps: number[];
  /** The cell the arrow keys are on. */
  focus: number;
  rounds: GridMemoryRound[];
}

export type RunAction =
  | { type: 'tick'; now: number }
  | { type: 'tap'; cell: number; now: number }
  | { type: 'move'; dx: number; dy: number }
  | { type: 'tapFocus'; now: number }
  | { type: 'giveUp'; now: number }
  | { type: 'stop' };

export const initRun = (mode: string, seed: number, now: number): RunState => ({
  mode,
  seed,
  phase: 'countdown',
  phaseAt: now,
  frame: 3,
  round: null,
  taps: [],
  focus: 0,
  rounds: [],
});

function show(s: RunState, size: number, at: number): RunState {
  const round = roundAt(s.seed, s.rounds.length, size, s.mode);
  const cells = round.side * round.side;
  // The focus keeps its row and column when the grid grows.
  const prev = s.round?.side ?? round.side;
  const row = Math.min(Math.floor(s.focus / prev), round.side - 1);
  const col = Math.min(s.focus % prev, round.side - 1);
  return {
    ...s,
    phase: 'showing',
    phaseAt: at,
    frame: 0,
    round,
    taps: [],
    focus: Math.min(row * round.side + col, cells - 1),
  };
}

function tick(s: RunState, now: number): RunState {
  // A late tick (a hidden tab) may cross several phases: each starts where the last ended.
  let cur = s;
  for (;;) {
    const t = now - cur.phaseAt;
    if (cur.phase === 'countdown') {
      if (t < COUNTDOWN_MS) {
        const digit = countdownDigit(t) ?? 1;
        return digit === cur.frame ? cur : { ...cur, frame: digit };
      }
      cur = show(cur, gridMemoryNextSize([], cur.mode) ?? 0, cur.phaseAt + COUNTDOWN_MS);
    } else if (cur.phase === 'showing' && cur.round) {
      const end = showMs(cur.round, cur.mode);
      if (t < end) {
        const frame =
          cur.mode === 'sequence'
            ? t % SEQUENCE_STEP_MS < SEQUENCE_ON_MS
              ? Math.floor(t / SEQUENCE_STEP_MS)
              : -1
            : 0;
        return frame === cur.frame ? cur : { ...cur, frame };
      }
      cur = { ...cur, phase: 'blank', phaseAt: cur.phaseAt + end, frame: 0 };
    } else if (cur.phase === 'blank') {
      if (t < BLANK_MS) return cur;
      cur = { ...cur, phase: 'recall', phaseAt: cur.phaseAt + BLANK_MS };
    } else if (cur.phase === 'feedback') {
      if (t < FEEDBACK_MS) return cur;
      const next = gridMemoryNextSize(cur.rounds, cur.mode);
      if (next === null) return { ...cur, phase: 'over', phaseAt: cur.phaseAt + FEEDBACK_MS };
      cur = show(cur, next, cur.phaseAt + FEEDBACK_MS);
    } else return cur;
  }
}

function finishRound(s: RunState, taps: number[], now: number): RunState {
  if (!s.round) return s;
  return {
    ...s,
    phase: 'feedback',
    phaseAt: now,
    taps,
    rounds: [...s.rounds, { ...s.round, taps }],
  };
}

function tap(s: RunState, cell: number, now: number): RunState {
  const r = s.round;
  if (s.phase !== 'recall' || !r || !Number.isInteger(cell)) return s;
  if (cell < 0 || cell >= r.side * r.side || s.taps.includes(cell)) return s;
  const taps = [...s.taps, cell];
  const at = { ...s, focus: cell };
  if (!gridMemoryTapOk(r, s.taps, cell, s.mode)) return finishRound(at, taps, now);
  if (taps.length === r.targets.length) return finishRound(at, taps, now);
  return { ...at, taps };
}

export function runReducer(s: RunState, a: RunAction): RunState {
  if (s.phase === 'over') return s;
  switch (a.type) {
    case 'tick':
      return tick(s, a.now);
    case 'tap':
      return tap(s, a.cell, a.now);
    case 'tapFocus':
      return tap(s, s.focus, a.now);
    case 'move': {
      const side = s.round?.side ?? gridMemorySide(gridMemoryNextSize([], s.mode) ?? 0);
      const row = Math.max(0, Math.min(side - 1, Math.floor(s.focus / side) + a.dy));
      const col = Math.max(0, Math.min(side - 1, (s.focus % side) + a.dx));
      const focus = row * side + col;
      return focus === s.focus ? s : { ...s, focus };
    }
    case 'giveUp':
      return s.phase === 'recall' ? finishRound(s, s.taps, a.now) : s;
    case 'stop':
      return { ...s, phase: 'over' };
  }
}

/** What the run reports: null when it was stopped before a round was finished. */
export const resultOf = (s: RunState): GridMemoryResult | null =>
  s.rounds.length > 0 ? { rounds: s.rounds } : null;

/** The span so far, as the score will be. */
export const spanSoFar = (s: RunState) => gridMemorySpanOf({ rounds: s.rounds }, s.mode);

/** The cells lit right now: every target in a pattern, the one in turn in a sequence. */
export function litCells(s: RunState): { targets: number[]; decoys: number[] } {
  if (s.phase !== 'showing' || !s.round) return { targets: [], decoys: [] };
  if (s.mode === 'sequence') {
    const c = s.frame >= 0 ? s.round.targets[s.frame] : undefined;
    return { targets: c === undefined ? [] : [c], decoys: [] };
  }
  return { targets: s.round.targets, decoys: s.round.decoys };
}

/** How a cell looks after a round, in its mark and in the review. */
export type CellMark = 'hit' | 'missed' | 'wrong' | 'decoy' | 'wrong-decoy' | null;

/**
 * Each cell of a finished round: a target tapped (`hit`), one not reached (`missed`), the wrong
 * tap that ended it (`wrong`, `wrong-decoy` when it was a decoy), a decoy left alone.
 */
export function roundMarks(r: GridMemoryRound, mode: string): CellMark[] {
  const marks: CellMark[] = Array.from({ length: r.side * r.side }, () => null);
  for (const c of r.decoys) marks[c] = 'decoy';
  for (const c of r.targets) marks[c] = 'missed';
  r.taps.forEach((c, i) => {
    const ok = gridMemoryTapOk(r, r.taps.slice(0, i), c, mode);
    marks[c] = ok ? 'hit' : r.decoys.includes(c) ? 'wrong-decoy' : 'wrong';
  });
  // In a sequence a wrong tap may land on a target out of turn: it stays marked wrong.
  return marks;
}

/** Why a missed round was missed, in a few words. */
export function missReason(r: GridMemoryRound, mode: string): string {
  const last = r.taps.at(-1);
  const wrong =
    last !== undefined && !gridMemoryTapOk(r, r.taps.slice(0, -1), last, mode) ? last : null;
  if (wrong === null) return r.taps.length === 0 ? 'Given up' : `Given up after ${r.taps.length}`;
  if (r.decoys.includes(wrong)) return 'Tapped a decoy';
  if (mode === 'sequence' && r.targets.includes(wrong)) return 'Out of order';
  return 'Tapped a wrong cell';
}

export interface GridSummary {
  span: number;
  rounds: number;
  recalled: number;
  missed: GridMemoryRound[];
  /** Missed rounds that ended on a decoy, out of the order, or by giving up. */
  decoyTaps: number;
  orderSlips: number;
  givenUp: number;
  /** Rounds that showed decoys. */
  withDecoys: number;
}

export function summarize(r: GridMemoryResult, mode: string): GridSummary {
  const missed = r.rounds.filter((t) => !gridMemoryRecalled(t, mode));
  const reasons = missed.map((t) => missReason(t, mode));
  return {
    span: gridMemorySpanOf(r, mode),
    rounds: r.rounds.length,
    recalled: r.rounds.length - missed.length,
    missed,
    decoyTaps: reasons.filter((x) => x === 'Tapped a decoy').length,
    orderSlips: reasons.filter((x) => x === 'Out of order').length,
    givenUp: reasons.filter((x) => x.startsWith('Given up')).length,
    withDecoys: r.rounds.filter((t) => t.decoys.length > 0).length,
  };
}

/** A short piece of advice for the run. */
export function advice(s: GridSummary, mode: string): string {
  if (s.span >= 10)
    return 'Ten cells or more is a strong span. Keep chunking: two or three small shapes are easier to hold than ten single cells.';
  if (mode === 'pattern' && s.decoyTaps > 0)
    return 'A decoy ended a round. While the cells show, look only for the solid lit style and let the striped cells go; then tap from the shape you saw.';
  if (mode === 'sequence' && s.orderSlips > 0)
    return 'The order slipped. Trace a path with your eyes as the cells light, and say the moves to yourself (right, down two, back left); then tap the path back.';
  if (mode === 'sequence')
    return 'Join the cells into a path as they light, a stroke you could draw, and replay the stroke when you tap.';
  return 'Do not hold the cells one by one: chunk them into shapes and lines (an L, a diagonal, a pair in one row) and tap shape by shape.';
}
