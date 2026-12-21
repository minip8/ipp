/**
 * Stop the needle: a needle sweeps round a dial at a steady speed and the player stops it inside a
 * marked zone.
 */
import { z } from 'zod';
import { defineMinigame, MINIGAME_GRACE_MS } from './spec';

const STOP_THE_NEEDLE_MODES = ['single', 'multi'] as const;
type StopTheNeedleMode = (typeof STOP_THE_NEEDLE_MODES)[number];

export const STOP_THE_NEEDLE_READY_MS = 700;
export const STOP_THE_NEEDLE_RESULT_MS = 900;

const STOP_THE_NEEDLE_TOP_CREDIT = 100;
const STOP_THE_NEEDLE_EDGE_CREDIT = 50;
const STOP_THE_NEEDLE_LOSS = 25;

const STOP_THE_NEEDLE_MIN_SPEED = 70;
const STOP_THE_NEEDLE_MAX_SPEED = 270;
const STOP_THE_NEEDLE_MIN_WIDTH = 24;
const STOP_THE_NEEDLE_MAX_WIDTH = 60;
export const STOP_THE_NEEDLE_MIN_CLEAR = 90;
export const STOP_THE_NEEDLE_MIN_BEHIND = 20;
export const STOP_THE_NEEDLE_SPEED_GAP = 35;

interface StopTheNeedleLevel {
  size: 1 | 2 | 3;
  speed: readonly [number, number];
  width: readonly [number, number];
}

const SINGLE_STAGES: readonly StopTheNeedleLevel[] = [
  { size: 1, speed: [90, 120], width: [50, 60] },
  { size: 1, speed: [130, 170], width: [38, 46] },
  { size: 1, speed: [180, 220], width: [30, 36] },
  { size: 1, speed: [230, 270], width: [24, 28] },
];
const SINGLE_PER_STAGE = 5;
const MULTI_LEVELS: readonly StopTheNeedleLevel[] = [
  { size: 2, speed: [70, 180], width: [40, 52] },
  { size: 3, speed: [70, 200], width: [34, 46] },
];
const MULTI_PER_LEVEL = 5;

const modeOf = (mode: string): StopTheNeedleMode => (mode === 'multi' ? 'multi' : 'single');

export const stopTheNeedleRounds = (mode: string) =>
  modeOf(mode) === 'multi'
    ? MULTI_LEVELS.length * MULTI_PER_LEVEL
    : SINGLE_STAGES.length * SINGLE_PER_STAGE;

export function stopTheNeedleLevel(mode: string, index: number): StopTheNeedleLevel {
  const i = Math.max(0, index);
  if (modeOf(mode) === 'multi')
    return MULTI_LEVELS[
      Math.min(MULTI_LEVELS.length - 1, Math.floor(i / MULTI_PER_LEVEL))
    ] as StopTheNeedleLevel;
  return SINGLE_STAGES[
    Math.min(SINGLE_STAGES.length - 1, Math.floor(i / SINGLE_PER_STAGE))
  ] as StopTheNeedleLevel;
}

export const stopTheNeedleTurns = (mode: string) => (modeOf(mode) === 'multi' ? 3 : 2);

export const stopTheNeedleDialMs = (speed: number, mode: string) =>
  Math.round((stopTheNeedleTurns(mode) * 360_000) / speed);

const STOP_THE_NEEDLE_MAX_DIAL_MS = stopTheNeedleDialMs(STOP_THE_NEEDLE_MIN_SPEED, 'multi');

export const stopTheNeedleMod = (deg: number) => ((deg % 360) + 360) % 360;

export interface StopTheNeedleDialSpec {
  speed: number;
  dir: 1 | -1;
  start: number;
  zone: number;
  width: number;
}

export const stopTheNeedleAngle = (d: StopTheNeedleDialSpec, ms: number) =>
  stopTheNeedleMod(d.start + (d.dir * d.speed * ms) / 1000);

export const stopTheNeedleLead = (d: StopTheNeedleDialSpec) =>
  stopTheNeedleMod((d.zone - d.start) * d.dir);

export function stopTheNeedleOffset(d: StopTheNeedleDialSpec, angle: number): number {
  const off = stopTheNeedleMod((angle - d.zone) * d.dir);
  return off > 180 ? off - 360 : off;
}

export const stopTheNeedleOffsetMs = (d: StopTheNeedleDialSpec, angle: number) =>
  Math.round((stopTheNeedleOffset(d, angle) / d.speed) * 1000);

export type StopTheNeedleOutcome = 'hit' | 'outside' | 'miss';

export const stopTheNeedleOutcome = (
  d: StopTheNeedleDialSpec,
  pressMs: number | null,
): StopTheNeedleOutcome =>
  pressMs === null
    ? 'miss'
    : Math.abs(stopTheNeedleOffset(d, stopTheNeedleAngle(d, pressMs))) <= d.width / 2
      ? 'hit'
      : 'outside';

export function stopTheNeedleCredit(d: StopTheNeedleDialSpec, pressMs: number | null): number {
  if (pressMs === null) return -STOP_THE_NEEDLE_LOSS;
  const off = Math.abs(stopTheNeedleOffset(d, stopTheNeedleAngle(d, pressMs)));
  const half = d.width / 2;
  if (off > half) return -STOP_THE_NEEDLE_LOSS;
  return Math.round(
    STOP_THE_NEEDLE_TOP_CREDIT -
      (STOP_THE_NEEDLE_TOP_CREDIT - STOP_THE_NEEDLE_EDGE_CREDIT) * (off / half),
  );
}

export const StopTheNeedleDial = z.object({
  speed: z.int().min(STOP_THE_NEEDLE_MIN_SPEED).max(STOP_THE_NEEDLE_MAX_SPEED),
  dir: z.union([z.literal(1), z.literal(-1)]),
  start: z.int().min(0).max(359),
  zone: z.int().min(0).max(359),
  width: z.int().min(STOP_THE_NEEDLE_MIN_WIDTH).max(STOP_THE_NEEDLE_MAX_WIDTH),
  /** Whole milliseconds from the needle starting to the press; null when it was never stopped. */
  pressMs: z.int().min(0).max(STOP_THE_NEEDLE_MAX_DIAL_MS).nullable(),
});
export type StopTheNeedleDial = z.infer<typeof StopTheNeedleDial>;

export const StopTheNeedleRound = z.object({
  dials: z.array(StopTheNeedleDial).min(1).max(3),
});
export type StopTheNeedleRound = z.infer<typeof StopTheNeedleRound>;

export const StopTheNeedleResult = z.object({
  rounds: z
    .array(StopTheNeedleRound)
    .min(1)
    .max(Math.max(stopTheNeedleRounds('single'), stopTheNeedleRounds('multi'))),
});
export type StopTheNeedleResult = z.infer<typeof StopTheNeedleResult>;

const stopTheNeedleRoundEndMs = (r: StopTheNeedleRound, mode: string) =>
  Math.max(...r.dials.map((d) => d.pressMs ?? stopTheNeedleDialMs(d.speed, mode)));

const stopTheNeedleScore = (r: StopTheNeedleResult) =>
  r.rounds.reduce(
    (sum, round) => sum + round.dials.reduce((s, d) => s + stopTheNeedleCredit(d, d.pressMs), 0),
    0,
  );

const inRange = (v: number, [lo, hi]: readonly [number, number]) => v >= lo && v <= hi;

export const stopTheNeedle = defineMinigame<StopTheNeedleResult>({
  id: 'stop-the-needle',
  title: 'Stop the needle',
  blurb: 'Stop a sweeping needle inside its target zone, one dial at a time or several at once.',
  group: 'attention',
  modes: [
    {
      id: 'single',
      label: 'One dial',
      hint: '20 dials one at a time, faster and with narrower zones as you go.',
    },
    {
      id: 'multi',
      label: 'Several dials',
      hint: 'Two dials at once, then three, each at its own speed with its own key.',
    },
  ],
  result: StopTheNeedleResult,
  check(result, mode, elapsedMs) {
    const problems: string[] = [];
    const { rounds } = result;
    const most = stopTheNeedleRounds(mode);
    if (rounds.length > most)
      problems.push(`${rounds.length} rounds, more than the ${most} a run has`);
    let spent = 0;
    rounds.forEach((round, i) => {
      const level = stopTheNeedleLevel(mode, i);
      const at = `round ${i + 1}`;
      if (round.dials.length !== level.size)
        problems.push(`${at} has ${round.dials.length} dials, not ${level.size}`);
      round.dials.forEach((d, k) => {
        const dial = round.dials.length > 1 ? `${at} dial ${k + 1}` : at;
        if (!inRange(d.speed, level.speed))
          problems.push(`${dial} sweeps at a speed this round does not use`);
        if (!inRange(d.width, level.width))
          problems.push(`${dial} has a zone width this round does not use`);
        const lead = stopTheNeedleLead(d);
        if (
          lead - d.width / 2 < STOP_THE_NEEDLE_MIN_CLEAR ||
          lead + d.width / 2 > 360 - STOP_THE_NEEDLE_MIN_BEHIND
        )
          problems.push(`${dial} starts too near its zone`);
        if (d.pressMs !== null && d.pressMs >= stopTheNeedleDialMs(d.speed, mode))
          problems.push(`${dial} was stopped after its time ran out`);
        for (const other of round.dials.slice(k + 1))
          if (Math.abs(other.speed - d.speed) < STOP_THE_NEEDLE_SPEED_GAP)
            problems.push(`${at} has two dials at nearly the same speed`);
      });
      spent += STOP_THE_NEEDLE_READY_MS + stopTheNeedleRoundEndMs(round, mode);
      if (i < rounds.length - 1) spent += STOP_THE_NEEDLE_RESULT_MS;
    });
    if (spent > elapsedMs + MINIGAME_GRACE_MS)
      problems.push(`the rounds take longer than the ${Math.round(elapsedMs)} ms played`);
    return problems.slice(0, 3);
  },
  score: (result) => stopTheNeedleScore(result),
  scoreUnit: 'points',
  maxElapsedMs: (mode) => {
    let ms = 3_000;
    for (let i = 0; i < stopTheNeedleRounds(mode); i++)
      ms +=
        STOP_THE_NEEDLE_READY_MS +
        stopTheNeedleDialMs(stopTheNeedleLevel(mode, i).speed[0], mode) +
        STOP_THE_NEEDLE_RESULT_MS;
    return ms;
  },
});
