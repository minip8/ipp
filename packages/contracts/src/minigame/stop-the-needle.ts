/**
 * Stop the needle: a needle sweeps round a dial at a steady speed and the player stops it inside
 * a marked zone. In `single` the dials come one at a time, twenty of them, faster and with
 * narrower zones as the run goes on; in `multi` two dials sweep at once, then three, each at its
 * own speed and stopped by its own key. A stop at the zone's middle is worth 100, falling to 50
 * at its edge; a stop outside the zone, or a needle never stopped, costs 25. The score is the sum.
 *
 * The needle's angle is a pure function of the time since its dial started (`stopTheNeedleAngle`),
 * so a result reports each dial (speed, direction, start, zone) and the press time, and the score
 * is recomputed from those here exactly as the browser marked them.
 */
import { z } from 'zod';
import { defineMinigame, MINIGAME_GRACE_MS } from './spec';

export const STOP_THE_NEEDLE_MODES = ['single', 'multi'] as const;
export type StopTheNeedleMode = (typeof STOP_THE_NEEDLE_MODES)[number];

/** A round's dials are shown still for this long before their needles start. */
export const STOP_THE_NEEDLE_READY_MS = 700;
/** The stopped needles and their marks stay up this long before the next round. */
export const STOP_THE_NEEDLE_RESULT_MS = 900;

/** A stop at the zone's middle. */
export const STOP_THE_NEEDLE_TOP_CREDIT = 100;
/** A stop at the zone's edge (the credit falls linearly from the middle to here). */
export const STOP_THE_NEEDLE_EDGE_CREDIT = 50;
/**
 * What a stop outside the zone, or a needle not stopped in time, costs. A press at a random
 * moment lands in the widest zone (60°) one time in six for about 75: 12.5 against 21 lost the
 * other five times, so mashing loses on every dial.
 */
export const STOP_THE_NEEDLE_LOSS = 25;

/** Bounds of every dial, any mode: speeds in degrees a second, zone widths in degrees. */
export const STOP_THE_NEEDLE_MIN_SPEED = 70;
export const STOP_THE_NEEDLE_MAX_SPEED = 270;
export const STOP_THE_NEEDLE_MIN_WIDTH = 24;
export const STOP_THE_NEEDLE_MAX_WIDTH = 60;
/**
 * Where a needle starts: the zone's near edge at least this far ahead in the direction of
 * travel, so no press in the first quarter turn lands in it.
 */
export const STOP_THE_NEEDLE_MIN_CLEAR = 90;
/** And the zone's far edge at least this far short of a full turn, so the start is outside it. */
export const STOP_THE_NEEDLE_MIN_BEHIND = 20;
/** Two dials of one round differ in speed by at least this, so they drift apart. */
export const STOP_THE_NEEDLE_SPEED_GAP = 35;

export interface StopTheNeedleLevel {
  /** Dials at once. */
  size: 1 | 2 | 3;
  /** Speed and zone width ranges, inclusive. */
  speed: readonly [number, number];
  width: readonly [number, number];
}

/** `single`: four stages of five dials, from generous to tight. */
const SINGLE_STAGES: readonly StopTheNeedleLevel[] = [
  { size: 1, speed: [90, 120], width: [50, 60] },
  { size: 1, speed: [130, 170], width: [38, 46] },
  { size: 1, speed: [180, 220], width: [30, 36] },
  { size: 1, speed: [230, 270], width: [24, 28] },
];
const SINGLE_PER_STAGE = 5;
/** `multi`: five rounds of two dials, then five of three. */
const MULTI_LEVELS: readonly StopTheNeedleLevel[] = [
  { size: 2, speed: [70, 180], width: [40, 52] },
  { size: 3, speed: [70, 200], width: [34, 46] },
];
const MULTI_PER_LEVEL = 5;

const modeOf = (mode: string): StopTheNeedleMode => (mode === 'multi' ? 'multi' : 'single');

/** Rounds in a run: 20 single dials, or 10 rounds of several. */
export const stopTheNeedleRounds = (mode: string) =>
  modeOf(mode) === 'multi'
    ? MULTI_LEVELS.length * MULTI_PER_LEVEL
    : SINGLE_STAGES.length * SINGLE_PER_STAGE;

/** The level of a run's `index`-th round (0-based). */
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

/** Full turns a needle makes before it counts as not stopped: more with several dials to watch. */
export const stopTheNeedleTurns = (mode: string) => (modeOf(mode) === 'multi' ? 3 : 2);

/** How long a dial of this speed sweeps before it is a miss, whole milliseconds. */
export const stopTheNeedleDialMs = (speed: number, mode: string) =>
  Math.round((stopTheNeedleTurns(mode) * 360_000) / speed);

const STOP_THE_NEEDLE_MAX_DIAL_MS = stopTheNeedleDialMs(STOP_THE_NEEDLE_MIN_SPEED, 'multi');

/** An angle in [0, 360). */
export const stopTheNeedleMod = (deg: number) => ((deg % 360) + 360) % 360;

export interface StopTheNeedleDialSpec {
  /** Degrees a second. */
  speed: number;
  /** 1 clockwise, -1 anticlockwise. */
  dir: 1 | -1;
  /** Where the needle starts, degrees clockwise from the top. */
  start: number;
  /** The middle of the zone, degrees clockwise from the top. */
  zone: number;
  /** The zone's width in degrees. */
  width: number;
}

/** Where the needle of `d` points `ms` after its dial started: start + speed × t. */
export const stopTheNeedleAngle = (d: StopTheNeedleDialSpec, ms: number) =>
  stopTheNeedleMod(d.start + (d.dir * d.speed * ms) / 1000);

/** How far ahead of the start the zone's middle is, in the direction of travel. */
export const stopTheNeedleLead = (d: StopTheNeedleDialSpec) =>
  stopTheNeedleMod((d.zone - d.start) * d.dir);

/**
 * Where an angle is against the zone's middle, in degrees in the direction of travel: negative
 * before it (early), positive past it (late), in (−180, 180].
 */
export function stopTheNeedleOffset(d: StopTheNeedleDialSpec, angle: number): number {
  const off = stopTheNeedleMod((angle - d.zone) * d.dir);
  return off > 180 ? off - 360 : off;
}

/** The same in milliseconds of the needle's travel: how early or late the press was. */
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

/** What a dial is worth: 100 at the zone's middle to 50 at its edge, −25 outside or not stopped. */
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
  /** The rounds finished, in order (one cut short by Stop is not here). */
  rounds: z
    .array(StopTheNeedleRound)
    .min(1)
    .max(Math.max(stopTheNeedleRounds('single'), stopTheNeedleRounds('multi'))),
});
export type StopTheNeedleResult = z.infer<typeof StopTheNeedleResult>;

/** When a round's last dial was done, from its needles' start: the last press or timeout. */
export const stopTheNeedleRoundEndMs = (r: StopTheNeedleRound, mode: string) =>
  Math.max(...r.dials.map((d) => d.pressMs ?? stopTheNeedleDialMs(d.speed, mode)));

export const stopTheNeedleScore = (r: StopTheNeedleResult) =>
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
  // The 3-2-1, then every round at its slowest: ready, no dial stopped, the marks.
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
