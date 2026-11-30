/**
 * Go or hold, in the browser: the shapes of a run (from its seed), the run as a pure reducer
 * driven by the clock and the presses, and what the review reads from a result. What makes a
 * target, the timings, the share of shapes to hold and the points are the contract's
 * (`goOrHold`), so what this plays is what the API accepts.
 *
 * Every phase change happens at its own scheduled time (a blank ends `gapMs` after it began, a
 * shape's window `windowMs` after it appeared), not at the tick that notices it, so timing does
 * not depend on tick granularity.
 */
import {
  GO_OR_HOLD_FILLS,
  GO_OR_HOLD_MAX_BLOCK,
  GO_OR_HOLD_MIN_BLOCK,
  GO_OR_HOLD_MIN_RESPONSE_MS,
  GO_OR_HOLD_RULES,
  GO_OR_HOLD_SHAPES,
  type GoOrHoldOutcome,
  type GoOrHoldResult,
  type GoOrHoldTrial,
  goOrHoldBlocks,
  goOrHoldHolds,
  goOrHoldIsTarget,
  goOrHoldOutcome,
  goOrHoldPoints,
  goOrHoldScore,
  goOrHoldTiming,
} from '@ipp/contracts';
import { COUNTDOWN_MS, countdownDigit } from '../shell/logic';
import { Rng, shuffled } from '../shell/rng';

/**
 * The first shapes under a new rule, where the old rule's habit still fires: every shape to hold
 * among them is one the old rule wanted, and the review counts their false alarms apart.
 */
export const FRESH = 3;
/** Later in a rule, a shape to hold is one the old rule wanted this often. */
export const LATER_LURE_CHANCE = 0.4;

export interface Item {
  rule: number;
  shape: number;
  fill: 0 | 1;
  /** The blank before this shape. */
  gapMs: number;
  /** This shape is the first under its rule (not counting the run's first rule). */
  ruleChange: boolean;
}

export const isTarget = (x: Pick<Item, 'rule' | 'shape' | 'fill'>) =>
  goOrHoldIsTarget(x.rule, x.shape, x.fill);

const COMBOS = GO_OR_HOLD_SHAPES.flatMap((_, shape) =>
  GO_OR_HOLD_FILLS.map((_f, fill) => ({ shape, fill: fill as 0 | 1 })),
);

/** The cue's words: "circles", "outlined". */
export const RULE_WORDS = ['circles', 'squares', 'triangles', 'solid', 'outlined'] as const;
export const ruleWord = (rule: number) => RULE_WORDS[rule] ?? '';
export const shapeName = (shape: number, fill: number) =>
  `${GO_OR_HOLD_FILLS[fill] ?? ''} ${GO_OR_HOLD_SHAPES[shape] ?? ''}`;

/**
 * Where the holds of a rule of `length` shapes fall: the rule is cut into as many stretches as
 * it has holds, one hold in each, the first among the first `FRESH` shapes. So every rule tests
 * holding back early, holds never bunch up, and targets never run on for long.
 */
function holdPlaces(length: number, rng: Rng): Set<number> {
  const holds = goOrHoldHolds(length);
  const base = Math.floor(length / holds);
  const out = new Set<number>();
  let at = 0;
  for (let k = 0; k < holds; k++) {
    const size = base + (k < length % holds ? 1 : 0);
    out.add(at + rng.int(0, k === 0 ? Math.min(FRESH, size) - 1 : size - 1));
    at += size;
  }
  return out;
}

/**
 * The shapes of a run, a function of the seed and mode alone. Rules last a length drawn from a
 * shuffled bag of every length from 5 to 10, so a change cannot be counted on; the next rule is
 * any other. A target shows the rule's feature with the other feature at random; a shape to hold
 * is, just after a change and often later, one the previous rule wanted. No shape repeats the
 * one before it, so every shape is a change on the screen.
 */
export function goOrHoldItems(seed: number, mode: string): Item[] {
  const { count, gapMinMs, gapMaxMs } = goOrHoldTiming(mode);
  const rng = new Rng((seed ^ 0x5c1d_e0b7) >>> 0);
  const items: Item[] = [];
  let lengths: number[] = [];
  let rule = rng.int(0, GO_OR_HOLD_RULES - 1);
  let prev: number | null = null;
  while (items.length < count) {
    if (lengths.length === 0)
      lengths = shuffled(
        Array.from(
          { length: GO_OR_HOLD_MAX_BLOCK - GO_OR_HOLD_MIN_BLOCK + 1 },
          (_, i) => GO_OR_HOLD_MIN_BLOCK + i,
        ),
        rng,
      );
    const length = lengths.pop() as number;
    const holds = holdPlaces(length, rng);
    for (let i = 0; i < length && items.length < count; i++) {
      const hold = holds.has(i);
      const lure = hold && prev !== null && (i < FRESH || rng.chance(LATER_LURE_CHANCE));
      const r = rule;
      const p = prev;
      const last = items.at(-1);
      const fits = (c: { shape: number; fill: number }) =>
        goOrHoldIsTarget(r, c.shape, c.fill) === !hold &&
        (!lure || (p !== null && goOrHoldIsTarget(p, c.shape, c.fill)));
      const fresh = COMBOS.filter(
        (c) => fits(c) && !(c.shape === last?.shape && c.fill === last.fill),
      );
      const pool = fresh.length > 0 ? fresh : COMBOS.filter(fits);
      const { shape, fill } = rng.pick(pool);
      items.push({
        rule,
        shape,
        fill,
        gapMs: rng.int(gapMinMs, gapMaxMs),
        ruleChange: i === 0 && prev !== null,
      });
    }
    prev = rule;
    const next = rng.int(0, GO_OR_HOLD_RULES - 2);
    rule = next >= rule ? next + 1 : next;
  }
  return items;
}

// ---------------------------------------------------------------- the run

export type Phase = 'countdown' | 'gap' | 'shape' | 'over';

export interface RunState {
  mode: string;
  seed: number;
  items: Item[];
  phase: Phase;
  /** When the phase began: the countdown, the blank, or the shape appearing. */
  phaseAt: number;
  /** The countdown's digit. */
  frame: number;
  /** The end of the countdown. */
  startAt: number;
  /** The shape being waited for or shown. */
  index: number;
  trials: GoOrHoldTrial[];
}

export type RunAction =
  | { type: 'tick'; now: number }
  | { type: 'press'; now: number }
  | { type: 'stop' };

export const initRun = (mode: string, seed: number, now: number): RunState => ({
  mode,
  seed,
  items: goOrHoldItems(seed, mode),
  phase: 'countdown',
  phaseAt: now,
  frame: 3,
  startAt: now + COUNTDOWN_MS,
  index: 0,
  trials: [],
});

export const currentItem = (s: RunState): Item | null =>
  s.phase === 'shape' ? (s.items[s.index] ?? null) : null;

export const runScore = (s: RunState) => goOrHoldScore(s.trials, s.mode);

/** When something next happens by itself (the countdown ends, a blank ends, a window runs out). */
export function nextEventAt(s: RunState): number | null {
  const item = s.items[s.index];
  if (s.phase === 'countdown') return s.startAt;
  if (!item) return null;
  if (s.phase === 'gap') return s.phaseAt + item.gapMs;
  if (s.phase === 'shape') return s.phaseAt + goOrHoldTiming(s.mode).windowMs;
  return null;
}

function record(s: RunState, item: Item, ms: number | null, at: number): RunState {
  const trials = [...s.trials, { rule: item.rule, shape: item.shape, fill: item.fill, ms }];
  const index = s.index + 1;
  if (index >= s.items.length) return { ...s, phase: 'over', phaseAt: at, index, trials };
  return { ...s, phase: 'gap', phaseAt: at, index, trials };
}

function tick(s0: RunState, now: number): RunState {
  let s = s0;
  if (s.phase === 'countdown') {
    const digit = countdownDigit(now - s.phaseAt);
    if (digit !== null) return digit === s.frame ? s : { ...s, frame: digit };
    s = { ...s, phase: 'gap', phaseAt: s.startAt, index: 0 };
  }
  const { windowMs } = goOrHoldTiming(s.mode);
  // Catch up with every scheduled change up to `now`, in order.
  for (;;) {
    if (s.phase === 'over') return s;
    const item = s.items[s.index];
    if (!item) return { ...s, phase: 'over' };
    const due = s.phase === 'gap' ? s.phaseAt + item.gapMs : s.phaseAt + windowMs;
    if (now < due) return s;
    s = s.phase === 'gap' ? { ...s, phase: 'shape', phaseAt: due } : record(s, item, null, due);
  }
}

export function runReducer(s: RunState, a: RunAction): RunState {
  if (s.phase === 'over') return s;
  switch (a.type) {
    case 'tick':
      return tick(s, a.now);
    case 'press': {
      const at = tick(s, a.now);
      const item = currentItem(at);
      // During the countdown or a blank, or too soon to have seen the shape: ignored.
      if (!item) return at;
      const ms = Math.floor(a.now - at.phaseAt);
      if (ms < GO_OR_HOLD_MIN_RESPONSE_MS) return at;
      return record(at, item, Math.min(ms, goOrHoldTiming(at.mode).windowMs - 1), a.now);
    }
    case 'stop':
      return { ...s, phase: 'over' };
  }
}

/** What the run reports: null when it was stopped before a shape was over. */
export const resultOf = (s: RunState): GoOrHoldResult | null =>
  s.trials.length > 0 ? { trials: s.trials } : null;

// ---------------------------------------------------------------- the review

export interface Reviewed {
  trial: GoOrHoldTrial;
  /** 1-based, in the run. */
  n: number;
  outcome: GoOrHoldOutcome;
  points: number;
  /** Its place under its rule, 0 for the first; null under the run's first rule. */
  sinceChange: number | null;
  /** A shape to hold that the rule before wanted. */
  lure: boolean;
}

/** Every trial with what the review needs of it. */
export function reviewed(r: GoOrHoldResult, mode: string): Reviewed[] {
  const blocks = goOrHoldBlocks(r.trials);
  const out: Reviewed[] = [];
  blocks.forEach((b, k) => {
    const before = blocks[k - 1]?.rule;
    for (let i = 0; i < b.length; i++) {
      const trial = r.trials[b.start + i] as GoOrHoldTrial;
      const outcome = goOrHoldOutcome(trial);
      out.push({
        trial,
        n: b.start + i + 1,
        outcome,
        points: goOrHoldPoints(trial, mode),
        sinceChange: k === 0 ? null : i,
        lure:
          before !== undefined &&
          (outcome === 'held' || outcome === 'false-alarm') &&
          goOrHoldIsTarget(before, trial.shape, trial.fill),
      });
    }
  });
  return out;
}

export interface Holds {
  /** Shapes to hold. */
  n: number;
  falseAlarms: number;
  /** False alarms over shapes to hold, or null without any. */
  rate: number | null;
}

function holdsOf(xs: readonly Reviewed[]): Holds {
  const holds = xs.filter((x) => x.outcome === 'held' || x.outcome === 'false-alarm');
  const falseAlarms = holds.filter((x) => x.outcome === 'false-alarm').length;
  return { n: holds.length, falseAlarms, rate: holds.length ? falseAlarms / holds.length : null };
}

const mean = (xs: number[]) =>
  xs.length > 0 ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null;

export interface GoOrHoldSummary {
  total: number;
  targets: number;
  hits: number;
  misses: number;
  /** Hits over targets, or null without any. */
  hitRate: number | null;
  holds: Holds;
  /** Shapes to hold among the first `FRESH` under a new rule, and the rest after the first rule. */
  afterChange: Holds;
  later: Holds;
  /** Shapes to hold that the rule before wanted. */
  lures: Holds;
  /** Mean reaction time of the hits, and of the false alarms, whole ms. */
  hitMs: number | null;
  falseAlarmMs: number | null;
  score: number;
  /** The mistakes, in order. */
  mistakes: Reviewed[];
}

export function summarize(r: GoOrHoldResult, mode: string): GoOrHoldSummary {
  const all = reviewed(r, mode);
  const hits = all.filter((x) => x.outcome === 'hit');
  const misses = all.filter((x) => x.outcome === 'miss').length;
  const targets = hits.length + misses;
  const changed = all.filter((x) => x.sinceChange !== null);
  return {
    total: all.length,
    targets,
    hits: hits.length,
    misses,
    hitRate: targets ? hits.length / targets : null,
    holds: holdsOf(all),
    afterChange: holdsOf(changed.filter((x) => (x.sinceChange as number) < FRESH)),
    later: holdsOf(all.filter((x) => x.sinceChange === null || x.sinceChange >= FRESH)),
    lures: holdsOf(all.filter((x) => x.lure)),
    hitMs: mean(hits.map((x) => x.trial.ms as number)),
    falseAlarmMs: mean(
      all.filter((x) => x.outcome === 'false-alarm').map((x) => x.trial.ms as number),
    ),
    score: goOrHoldScore(r.trials, mode),
    mistakes: all.filter((x) => x.outcome === 'miss' || x.outcome === 'false-alarm'),
  };
}

export const percent = (x: number | null) => (x === null ? '–' : `${Math.round(x * 100)}%`);

/** What to work on, from how the run went: a few short paragraphs, the most pressing first. */
export function advice(s: GoOrHoldSummary, mode: string): string[] {
  const out: string[] = [];
  const { windowMs } = goOrHoldTiming(mode);
  if (s.total < 20)
    out.push(
      'That was too short a run to read much from. Play it to the end: the rule changes eight to ten times in a full run.',
    );
  const { afterChange: a, later: l } = s;
  if (a.falseAlarms >= 2 && a.rate !== null && (l.rate === null || a.rate >= l.rate + 0.15))
    out.push(
      `Your false alarms came just after the rule changed (${a.falseAlarms} of ${a.n} shapes to hold there, against ${percent(l.rate)} later). When the cue changes, say the new rule to yourself before the next shape comes.`,
    );
  if (s.lures.falseAlarms >= 2 && s.lures.rate !== null && s.lures.rate >= 0.25)
    out.push(
      `${s.lures.falseAlarms} of your false alarms were on shapes the rule before wanted: the old habit pressed for you. Let go of the last rule as soon as the cue changes.`,
    );
  if (s.holds.rate !== null && s.holds.rate >= 0.25 && s.hitMs !== null && s.hitMs < 450)
    out.push(
      `You pressed fast (${s.hitMs} ms on average) and on ${percent(s.holds.rate)} of the shapes to hold. A false alarm costs 50, more than three of your fastest hits earn; a tenth of a second more to look is cheap.`,
    );
  if (s.hitRate !== null && s.targets >= 5 && s.hitRate < 0.9)
    out.push(
      `You let ${s.misses} targets go by. Each costs 10: when the shape is a target, press, there is time (${(windowMs / 1000).toLocaleString('en')} s).`,
    );
  if (out.length === 0)
    out.push(
      s.holds.falseAlarms === 0 && s.misses === 0
        ? 'No mistakes. The score now grows only with speed: a hit earns up to 5 more the sooner you press.'
        : 'Your mistakes were few and spread out. Keep the cue in mind and press as soon as you are sure.',
    );
  out.push(
    'Holding back is the hard part of this task for everyone: false alarms come most often just after a change, and on the shapes the last rule wanted.',
  );
  return out;
}
