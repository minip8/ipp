/**
 * Likelihood ranking: three events on dice, coins, cards or urns are described, and the player
 * ranks them from the most likely to the least likely against a clock per question. An exact
 * order scores +1, any other order −1, a skip or running out of time 0.
 *
 * Probabilities travel as exact fractions (`num / den`, whole numbers), so the right order is
 * an exact comparison here, never a float's.
 */
import { z } from 'zod';
import { defineMinigame } from './spec';

export const LIKELIHOOD_QUESTIONS = 15;
/** How long the mark and the revealed probabilities stay before the next question. */
export const LIKELIHOOD_FEEDBACK_MS = 2000;
/** The longest sentence an event may be. */
export const LIKELIHOOD_TEXT_MAX = 100;
/** Every event shown is at least this likely, and at most `1 −` this (2%). */
export const LIKELIHOOD_EDGE = { num: 1, den: 50 } as const;

export const LIKELIHOOD_MODES = ['standard', 'tight'] as const;
export type LikelihoodMode = (typeof LIKELIHOOD_MODES)[number];

/** The time for one question, by mode. */
export const likelihoodQuestionMs = (mode: string) => (mode === 'tight' ? 40_000 : 60_000);

/**
 * How far apart the three probabilities are, in hundredths (percentage points). Standard: every
 * two at least 3 apart. Tight: neighbours, in order, between 1 and 4 apart.
 */
export const LIKELIHOOD_GAPS: Record<LikelihoodMode, { min: number; max: number | null }> = {
  standard: { min: 3, max: null },
  tight: { min: 1, max: 4 },
};

export const LikelihoodEvent = z.object({
  text: z.string().min(1).max(LIKELIHOOD_TEXT_MAX),
  /** The probability is `num / den`, exactly. */
  num: z.int().min(1).max(1e12),
  den: z.int().min(2).max(1e12),
});
export type LikelihoodEvent = z.infer<typeof LikelihoodEvent>;

const Index = z.int().min(0).max(2);
/** The events by index (A is 0), from the most likely to the least. */
export const LikelihoodOrder = z.tuple([Index, Index, Index]);
export type LikelihoodOrder = z.infer<typeof LikelihoodOrder>;

export const LikelihoodQuestion = z.object({
  events: z.tuple([LikelihoodEvent, LikelihoodEvent, LikelihoodEvent]),
  /** The order given, or what happened instead. */
  answer: z.union([LikelihoodOrder, z.enum(['skipped', 'timed-out'])]),
  /** From the question appearing to the answer (the whole clock when it ran out). */
  ms: z.int().min(0).max(60_000),
});
export type LikelihoodQuestion = z.infer<typeof LikelihoodQuestion>;

export const LikelihoodResult = z.object({
  questions: z.array(LikelihoodQuestion).min(1).max(LIKELIHOOD_QUESTIONS),
});
export type LikelihoodResult = z.infer<typeof LikelihoodResult>;

type Frac = { num: number | bigint; den: number | bigint };

/** Pairs of indices `i < j` below `n`. */
const pairs = (n: number) => {
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) out.push([i, j]);
  return out;
};

/** −1, 0 or 1 as `a` is less than, equal to or greater than `b`, exactly. */
export function likelihoodCompare(a: Frac, b: Frac): number {
  const d = BigInt(a.num) * BigInt(b.den) - BigInt(b.num) * BigInt(a.den);
  return d < 0n ? -1 : d > 0n ? 1 : 0;
}

/** Whether `|a − b|` is at least `hundredths / 100` (`atLeast`) or at most it, exactly. */
function gapCompare(a: Frac, b: Frac, hundredths: number): number {
  // |a − b| · 100 · a.den · b.den against hundredths · a.den · b.den.
  const ad = BigInt(a.den);
  const bd = BigInt(b.den);
  let diff = BigInt(a.num) * bd - BigInt(b.num) * ad;
  if (diff < 0n) diff = -diff;
  const lhs = diff * 100n;
  const rhs = BigInt(hundredths) * ad * bd;
  return lhs < rhs ? -1 : lhs > rhs ? 1 : 0;
}

/** The right order: the indices of the events from the most likely to the least. */
export function likelihoodRightOrder(events: readonly Frac[]): number[] {
  return events
    .map((_, i) => i)
    .sort((i, j) => likelihoodCompare(events[j] as Frac, events[i] as Frac));
}

export const likelihoodIsPermutation = (order: readonly number[]) =>
  order.length === 3 && [0, 1, 2].every((i) => order.includes(i));

export const likelihoodRanked = (
  q: LikelihoodQuestion,
): q is LikelihoodQuestion & {
  answer: LikelihoodOrder;
} => Array.isArray(q.answer);

/** Whether a question was ranked in exactly the right order. */
export function likelihoodCorrect(q: LikelihoodQuestion): boolean {
  if (!likelihoodRanked(q)) return false;
  const right = likelihoodRightOrder(q.events);
  return q.answer.every((v, i) => v === right[i]);
}

/** Probabilities within the game's range (2% to 98%) and pairwise different. */
export function likelihoodValidEvents(events: readonly Frac[]): boolean {
  const lo = LIKELIHOOD_EDGE;
  const hi = { num: lo.den - lo.num, den: lo.den };
  for (const e of events)
    if (likelihoodCompare(e, lo) < 0 || likelihoodCompare(e, hi) > 0) return false;
  return pairs(events.length).every(
    ([i, j]) => likelihoodCompare(events[i] as Frac, events[j] as Frac) !== 0,
  );
}

/** Whether three probabilities meet the mode's rule on how far apart they are. */
export function likelihoodGapsOk(events: readonly Frac[], mode: string): boolean {
  const rule = LIKELIHOOD_GAPS[mode === 'tight' ? 'tight' : 'standard'];
  const sorted = likelihoodRightOrder(events).map((i) => events[i] as Frac);
  const { max } = rule;
  if (max === null)
    return pairs(sorted.length).every(
      ([i, j]) => gapCompare(sorted[i] as Frac, sorted[j] as Frac, rule.min) >= 0,
    );
  return sorted.slice(1).every((b, i) => {
    const a = sorted[i] as Frac;
    return gapCompare(a, b, rule.min) >= 0 && gapCompare(a, b, max) <= 0;
  });
}

export interface LikelihoodTally {
  right: number;
  wrong: number;
  skipped: number;
  timedOut: number;
}

export function likelihoodTally(questions: readonly LikelihoodQuestion[]): LikelihoodTally {
  const t = { right: 0, wrong: 0, skipped: 0, timedOut: 0 };
  for (const q of questions) {
    if (q.answer === 'skipped') t.skipped++;
    else if (q.answer === 'timed-out') t.timedOut++;
    else if (likelihoodCorrect(q)) t.right++;
    else t.wrong++;
  }
  return t;
}

/** Right orders less wrong ones. */
export const likelihoodScore = (questions: readonly LikelihoodQuestion[]) => {
  const t = likelihoodTally(questions);
  return t.right - t.wrong;
};

export const likelihood = defineMinigame<LikelihoodResult>({
  id: 'likelihood',
  title: 'Likelihood ranking',
  blurb: 'Rank three dice, coin and card events from most to least likely, against the clock.',
  group: 'judgement',
  modes: [
    {
      id: 'standard',
      label: 'Standard',
      hint: '60 seconds a question; the three chances are at least 3 points apart.',
    },
    {
      id: 'tight',
      label: 'Tight',
      hint: '40 seconds a question; neighbouring chances are only 1 to 4 points apart.',
    },
  ],
  result: LikelihoodResult,
  check(result, mode, elapsedMs) {
    const problems: string[] = [];
    const limit = likelihoodQuestionMs(mode);
    let spent = 0;
    result.questions.forEach((q, i) => {
      const n = i + 1;
      if (q.events.some((e) => e.num >= e.den))
        problems.push(`question ${n} has a probability that is not below 1`);
      else if (!likelihoodValidEvents(q.events))
        problems.push(`question ${n} has probabilities out of range or equal`);
      else if (!likelihoodGapsOk(q.events, mode))
        problems.push(`question ${n} is not as far apart as the mode deals them`);
      if (likelihoodRanked(q) && !likelihoodIsPermutation(q.answer))
        problems.push(`question ${n} is not ranked in an order of all three`);
      if (q.answer === 'timed-out' ? q.ms !== limit : q.ms > limit)
        problems.push(`question ${n} took ${q.ms} ms of a ${limit} ms clock`);
      spent += q.ms;
    });
    spent += (result.questions.length - 1) * LIKELIHOOD_FEEDBACK_MS;
    if (spent > elapsedMs) problems.push('the questions took longer than the run');
    return problems.slice(0, 3);
  },
  score: (result) => likelihoodScore(result.questions),
  scoreUnit: 'points',
  maxElapsedMs: (mode) =>
    3000 + LIKELIHOOD_QUESTIONS * (likelihoodQuestionMs(mode) + LIKELIHOOD_FEEDBACK_MS) + 10_000,
});
