/**
 * Fair stake: odds against the clock. Each bet names an event on fair dice, a shuffled deck or a
 * fair coin and a payout: if the event happens you win the payout, if not you lose your stake.
 * The candidate types the stake that makes the bet fair, zero expected value:
 *
 *   p · payout − (1 − p) · stake = 0,  so  stake = payout · p / (1 − p).
 *
 * A fixed number of bets, one at a time and no going back; +1 right, −1 wrong, 0 skipped. The
 * bets are generated in the browser (apps/web/src/features/minigames/fair-stake) with exact
 * probabilities, and each payout is chosen so the fair stake is a whole number or has at most two
 * decimals, so the marking is exact. A result carries every bet reached with its probability,
 * payout, fair stake and what was typed: the schema checks the stake against the other two with
 * the rule below, and the score is computed here by comparing the stake with the answer.
 */
import { z } from 'zod';
import { type NumericValue, numericMatches, parseNumeric } from '../numeric';
import { defineMinigame, MINIGAME_GRACE_MS } from './spec';

export const FAIR_STAKE_MODES = {
  standard: { bets: 30, clockMs: 12 * 60_000 },
  short: { bets: 10, clockMs: 4 * 60_000 },
} as const;
export type FairStakeMode = keyof typeof FAIR_STAKE_MODES;

/** The longest run of any mode, in bets. */
export const FAIR_STAKE_MAX_BETS = 30;

/** The mode's settings; the first mode's for an unknown id. */
export const fairStakeMode = (mode: string) =>
  FAIR_STAKE_MODES[mode as FairStakeMode] ?? FAIR_STAKE_MODES.standard;

/** What a bet is on, in the order the review lists them. */
export const FAIR_STAKE_FAMILIES = [
  'one-die',
  'two-dice',
  'one-card',
  'two-cards',
  'coins',
] as const;
export type FairStakeFamily = (typeof FAIR_STAKE_FAMILIES)[number];

/** Nobody answers (right or wrong) faster than this over a run; skips are not held to it. */
export const FAIR_STAKE_MAX_ANSWERS_PER_SEC = 2;

/** The largest payout a bet offers, in whole dollars. */
export const FAIR_STAKE_PAYOUT_MAX = 1000;
/** Bounds of the result's strings. */
export const FAIR_STAKE_EVENT_MAX = 80;
export const FAIR_STAKE_ANSWER_MAX = 20;

/**
 * The fair stake of a payout on an event of probability `num/den`, in cents, or null when it is
 * not a whole number of cents (no bet of the game has such a stake).
 */
export function fairStakeCents(payout: number, num: number, den: number): number | null {
  if (!(num > 0 && num < den)) return null;
  const top = payout * num * 100;
  const bottom = den - num;
  return top % bottom === 0 ? top / bottom : null;
}

/** A stake in cents as the game writes it: `6`, `7.50`. */
export function fairStakeText(cents: number): string {
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);
}

/**
 * A typed stake: a number as the quiz reads them (`7.5`, `15/2`, `1,200`), a leading `$` allowed.
 * Null when it is not one, or is a percentage: a stake is an amount.
 */
export function fairStakeParse(text: string): NumericValue | null {
  const s = text.trim().replace(/^\$\s*/, '');
  if (s.includes('%')) return null;
  return parseNumeric(s);
}

export type FairStakeMark = 'right' | 'wrong' | 'skipped';

/** Exact: the fair stake is a whole number of cents, so nothing near it is it. */
export function fairStakeMark(bet: { stake: string; given: string | null }): FairStakeMark {
  if (bet.given === null) return 'skipped';
  const given = fairStakeParse(bet.given);
  const stake = parseNumeric(bet.stake);
  if (!given || !stake) return 'wrong';
  return numericMatches(stake, given, { abs: 0 }) ? 'right' : 'wrong';
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/** A probability strictly between 0 and 1, in lowest terms: `5/36`. */
const PROBABILITY = /^([1-9]\d{0,3})\/([1-9]\d{0,3})$/;
export const FairStakeProbability = z
  .string()
  .regex(PROBABILITY)
  .refine((p) => {
    const [n = 0, d = 0] = p.split('/').map(Number);
    return n < d && gcd(n, d) === 1;
  }, 'a probability between 0 and 1 in lowest terms');

/** Reads a probability the schema accepted: `[num, den]`. */
export function fairStakeProbability(p: string): [number, number] {
  const [n = 0, d = 1] = p.split('/').map(Number);
  return [n, d];
}

/** A bet reached in the run, as the review shows it. */
export const FairStakeBet = z.object({
  family: z.enum(FAIR_STAKE_FAMILIES),
  /** What is done and the event, in one line: `Two dice: the sum is 7`. */
  event: z.string().min(3).max(FAIR_STAKE_EVENT_MAX),
  /** The event's probability, exact. */
  p: FairStakeProbability,
  /** Won when the event happens, in whole dollars. */
  payout: z.int().min(1).max(FAIR_STAKE_PAYOUT_MAX),
  /** The fair stake, as `fairStakeText` writes it. */
  stake: z.string().regex(/^\d{1,7}(?:\.\d\d)?$/),
  /** What was typed; null for a skip. */
  given: z
    .string()
    .min(1)
    .max(FAIR_STAKE_ANSWER_MAX)
    .refine((g) => fairStakeParse(g) !== null, 'not a stake')
    .nullable(),
  /** Time on the bet, ms. */
  ms: z.int().min(0).max(FAIR_STAKE_MODES.standard.clockMs),
});
export type FairStakeBet = z.infer<typeof FairStakeBet>;

export const FairStakeResult = z
  .object({
    /** Every bet answered or skipped, in order. */
    bets: z.array(FairStakeBet).min(1).max(FAIR_STAKE_MAX_BETS),
    /** The last bet answered, the clock, or Stop. */
    endedBy: z.enum(['done', 'time', 'stop']),
    /** Time from the first bet to the end, ms (the clock's length at most). */
    playedMs: z.int().min(0).max(FAIR_STAKE_MODES.standard.clockMs),
  })
  .superRefine((r, ctx) => {
    const seen = new Set<string>();
    r.bets.forEach((b, i) => {
      const [n, d] = fairStakeProbability(b.p);
      const cents = fairStakeCents(b.payout, n, d);
      if (cents === null || fairStakeText(cents) !== b.stake)
        ctx.addIssue({ code: 'custom', message: `bet ${i + 1}: the stake is not the fair one` });
      if (seen.has(b.event))
        ctx.addIssue({ code: 'custom', message: `bet ${i + 1}: the event came up before` });
      seen.add(b.event);
    });
  });
export type FairStakeResult = z.infer<typeof FairStakeResult>;

export interface FairStakeTotals {
  right: number;
  wrong: number;
  skipped: number;
  /** Bets reached: answered or skipped. */
  total: number;
}

export function fairStakeTotals(r: Pick<FairStakeResult, 'bets'>): FairStakeTotals {
  const t = { right: 0, wrong: 0, skipped: 0, total: r.bets.length };
  for (const b of r.bets) t[fairStakeMark(b)]++;
  return t;
}

/** Right minus wrong: a skip costs nothing, a wrong answer costs what a right one earns. */
export const fairStakeScore = (counts: { right: number; wrong: number }) =>
  counts.right - counts.wrong;

export const fairStake = defineMinigame<FairStakeResult>({
  id: 'fair-stake',
  title: 'Fair stake',
  blurb: 'Type the stake that makes a bet on dice, cards or coins fair, against the clock.',
  group: 'speed',
  modes: [
    {
      id: 'standard',
      label: '30 in 12 minutes',
      hint: 'Twenty-four seconds a bet on average.',
    },
    {
      id: 'short',
      label: '10 in 4 minutes',
      hint: 'The same pace on a short test.',
    },
  ],
  result: FairStakeResult,
  check(result, mode, elapsedMs) {
    const m = fairStakeMode(mode);
    const t = fairStakeTotals(result);
    const problems: string[] = [];
    if (t.total > m.bets) problems.push(`${t.total} bets reached, the mode has ${m.bets}`);
    if (result.endedBy === 'done' && t.total !== m.bets)
      problems.push('the run ended on its last bet before reaching it');
    if (result.endedBy !== 'done' && t.total >= m.bets)
      problems.push('every bet was reached but the run did not end on the last');
    if (result.playedMs > m.clockMs) problems.push('the run is longer than its clock');
    if (result.endedBy === 'time' && result.playedMs !== m.clockMs)
      problems.push('the clock ran out before its time');
    if (result.playedMs > elapsedMs + MINIGAME_GRACE_MS)
      problems.push('more time played than the run lasted');
    const spent = result.bets.reduce((s, b) => s + b.ms, 0);
    if (spent > result.playedMs + MINIGAME_GRACE_MS)
      problems.push('more time on the bets than the run played');
    // Against the time actually played, so a run stopped early cannot claim a full run's answers.
    const played = Math.min(result.playedMs, elapsedMs) + MINIGAME_GRACE_MS;
    if (t.right + t.wrong > Math.ceil((played / 1000) * FAIR_STAKE_MAX_ANSWERS_PER_SEC))
      problems.push('more answers than anyone gives in the time');
    return problems;
  },
  score: (result) => fairStakeScore(fairStakeTotals(result)),
  scoreUnit: 'points',
  maxElapsedMs: (mode) => fairStakeMode(mode).clockMs + 3000,
});
