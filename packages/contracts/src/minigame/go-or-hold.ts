/**
 * Go or hold (a go/no-go task with a changing rule): shapes appear one at a time, each a circle,
 * a square or a triangle, solid or outlined. A cue says what makes a target right now ("Go on:
 * circles", "Go on: outlined"); the player presses for a target and holds back otherwise. Most
 * shapes are targets, so pressing becomes the habit and holding back is the hard part, and the
 * cue changes every five to ten shapes, so shapes the last rule wanted must now be held.
 *
 * A run is a fixed number of shapes. Each waits a window for a press (a press ends it early)
 * after a short blank. A hit scores 10 and up to 5 more for speed, a false alarm costs 50 and a
 * miss 10, so that pressing on everything and pressing on nothing both score below zero.
 */
import { z } from 'zod';
import { defineMinigame, MINIGAME_GRACE_MS } from './spec';

export const GO_OR_HOLD_MODES = ['standard', 'fast'] as const;
export type GoOrHoldMode = (typeof GO_OR_HOLD_MODES)[number];

export interface GoOrHoldTiming {
  /** Shapes in a run. */
  count: number;
  /** How long a shape waits for a press; none in this time is no press. */
  windowMs: number;
  /** The blank before each shape lasts between these, drawn from the seed. */
  gapMinMs: number;
  gapMaxMs: number;
}

const TIMING: Record<GoOrHoldMode, GoOrHoldTiming> = {
  standard: { count: 60, windowMs: 1_000, gapMinMs: 400, gapMaxMs: 700 },
  fast: { count: 80, windowMs: 650, gapMinMs: 300, gapMaxMs: 500 },
};

/** A mode's timing (an unknown mode is played as `standard`). */
export const goOrHoldTiming = (mode: string): GoOrHoldTiming =>
  TIMING[mode as GoOrHoldMode] ?? TIMING.standard;

/** The most shapes any mode has: the bound of a result. */
export const GO_OR_HOLD_MAX_TRIALS = Math.max(...Object.values(TIMING).map((t) => t.count));
/** The longest window of any mode: no press time reaches it. */
export const GO_OR_HOLD_MAX_WINDOW_MS = Math.max(...Object.values(TIMING).map((t) => t.windowMs));

/**
 * A press sooner than this after a shape appears was made before it was seen: it is ignored,
 * like a press in the blank. It is also what stops a player who mashes the key from collecting
 * hits: a press lands on every shape, target or not.
 */
export const GO_OR_HOLD_MIN_RESPONSE_MS = 100;

/** A rule lasts this many shapes, from a shuffled bag of each length once. */
export const GO_OR_HOLD_MIN_BLOCK = 5;
export const GO_OR_HOLD_MAX_BLOCK = 10;
/** The share of shapes to hold, rounded per rule: the rest are targets. */
export const GO_OR_HOLD_HOLD_RATE = 0.28;

/** How many of a rule's `length` shapes are to be held. */
export const goOrHoldHolds = (length: number) =>
  Math.max(1, Math.round(length * GO_OR_HOLD_HOLD_RATE));

/** Shapes: 0 circle, 1 square, 2 triangle. Fills: 0 solid, 1 outlined. */
export const GO_OR_HOLD_SHAPES = ['circle', 'square', 'triangle'] as const;
export const GO_OR_HOLD_FILLS = ['solid', 'outlined'] as const;

/**
 * Rules: 0 to 2 make the shape of that number the target (circles, squares, triangles); 3 makes
 * solid shapes the target, 4 outlined ones.
 */
export const GO_OR_HOLD_RULES = 5;

/** A shape is a target under a rule. */
export const goOrHoldIsTarget = (rule: number, shape: number, fill: number) =>
  rule < GO_OR_HOLD_SHAPES.length ? shape === rule : fill === rule - GO_OR_HOLD_SHAPES.length;

/** A press for a target earns this much, and up to `GO_OR_HOLD_SPEED_POINTS` more for speed. */
export const GO_OR_HOLD_HIT_POINTS = 10;
export const GO_OR_HOLD_SPEED_POINTS = 5;
/** A press for a shape to hold costs this much: five hits' worth. */
export const GO_OR_HOLD_FALSE_ALARM_POINTS = -50;
/** A target let go by costs this much. */
export const GO_OR_HOLD_MISS_POINTS = -10;

export const GoOrHoldTrial = z.object({
  /** The rule cued while the shape was up, 0 to 4. */
  rule: z
    .int()
    .min(0)
    .max(GO_OR_HOLD_RULES - 1),
  shape: z
    .int()
    .min(0)
    .max(GO_OR_HOLD_SHAPES.length - 1),
  fill: z.union([z.literal(0), z.literal(1)]),
  /** Whole milliseconds from the shape appearing to the press; null when there was none. */
  ms: z
    .int()
    .min(GO_OR_HOLD_MIN_RESPONSE_MS)
    .max(GO_OR_HOLD_MAX_WINDOW_MS - 1)
    .nullable(),
});
export type GoOrHoldTrial = z.infer<typeof GoOrHoldTrial>;

export const GoOrHoldResult = z.object({
  trials: z.array(GoOrHoldTrial).min(1).max(GO_OR_HOLD_MAX_TRIALS),
});
export type GoOrHoldResult = z.infer<typeof GoOrHoldResult>;

export type GoOrHoldOutcome = 'hit' | 'miss' | 'false-alarm' | 'held';

export function goOrHoldOutcome(t: GoOrHoldTrial): GoOrHoldOutcome {
  const target = goOrHoldIsTarget(t.rule, t.shape, t.fill);
  if (target) return t.ms === null ? 'miss' : 'hit';
  return t.ms === null ? 'held' : 'false-alarm';
}

/** What one shape is worth in a mode: a hit's speed points fall from 5 at once to 0 at the window. */
export function goOrHoldPoints(t: GoOrHoldTrial, mode: string): number {
  switch (goOrHoldOutcome(t)) {
    case 'hit': {
      const { windowMs } = goOrHoldTiming(mode);
      const ms = Math.min(t.ms ?? windowMs, windowMs);
      const speed = (windowMs - ms) / (windowMs - GO_OR_HOLD_MIN_RESPONSE_MS);
      return GO_OR_HOLD_HIT_POINTS + Math.round(GO_OR_HOLD_SPEED_POINTS * Math.min(1, speed));
    }
    case 'miss':
      return GO_OR_HOLD_MISS_POINTS;
    case 'false-alarm':
      return GO_OR_HOLD_FALSE_ALARM_POINTS;
    case 'held':
      return 0;
  }
}

export const goOrHoldScore = (trials: readonly GoOrHoldTrial[], mode: string) =>
  trials.reduce((s, t) => s + goOrHoldPoints(t, mode), 0);

/** The run of trials under one rule: where it starts in the trials and how long it is. */
export interface GoOrHoldBlock {
  rule: number;
  start: number;
  length: number;
}

/** The trials cut into their rules, in order (a rule never follows itself). */
export function goOrHoldBlocks(trials: readonly Pick<GoOrHoldTrial, 'rule'>[]): GoOrHoldBlock[] {
  const out: GoOrHoldBlock[] = [];
  trials.forEach((t, i) => {
    const last = out.at(-1);
    if (last && last.rule === t.rule) last.length++;
    else out.push({ rule: t.rule, start: i, length: 1 });
  });
  return out;
}

export const goOrHold = defineMinigame<GoOrHoldResult>({
  id: 'go-or-hold',
  title: 'Go or hold',
  blurb:
    'Press for the shapes the cue asks for and hold back on the rest, while the cue keeps changing.',
  group: 'attention',
  modes: [
    {
      id: 'standard',
      label: 'Standard',
      hint: '60 shapes, a second each to press.',
    },
    {
      id: 'fast',
      label: 'Fast',
      hint: '80 shapes, two thirds of a second each and shorter gaps.',
    },
  ],
  result: GoOrHoldResult,
  check(result, mode, elapsedMs) {
    const problems: string[] = [];
    const { trials } = result;
    const timing = goOrHoldTiming(mode);
    if (trials.length > timing.count)
      problems.push(`${trials.length} shapes, but a run of this mode has ${timing.count}`);
    const spent = trials.reduce((s, t) => s + timing.gapMinMs + (t.ms ?? timing.windowMs), 0);
    if (spent > elapsedMs + MINIGAME_GRACE_MS)
      problems.push('the shapes take longer than the time played');
    trials.forEach((t, i) => {
      if (t.ms !== null && t.ms >= timing.windowMs)
        problems.push(`shape ${i + 1} was pressed after its window ended`);
    });
    // Every rule but the last (which the end of the run or Stop may cut) lasts a block's
    // length and holds exactly its share; the last cannot be longer or hold more.
    const blocks = goOrHoldBlocks(trials);
    blocks.forEach((b, i) => {
      const last = i === blocks.length - 1;
      const holds = trials
        .slice(b.start, b.start + b.length)
        .filter((t) => !goOrHoldIsTarget(t.rule, t.shape, t.fill)).length;
      if (b.length > GO_OR_HOLD_MAX_BLOCK || (!last && b.length < GO_OR_HOLD_MIN_BLOCK))
        problems.push(`rule ${i + 1} lasts ${b.length} shapes`);
      else if (
        last ? holds > goOrHoldHolds(GO_OR_HOLD_MAX_BLOCK) : holds !== goOrHoldHolds(b.length)
      )
        problems.push(`rule ${i + 1} has ${holds} shapes to hold in ${b.length}`);
    });
    return problems.slice(0, 3);
  },
  score: (result, mode) => goOrHoldScore(result.trials, mode),
  scoreUnit: 'points',
  // The 3-2-1, and every shape at its longest blank and its full window.
  maxElapsedMs: (mode) => {
    const t = goOrHoldTiming(mode);
    return 3_000 + t.count * (t.gapMaxMs + t.windowMs);
  },
});
