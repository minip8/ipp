/**
 * Best bet: each round offers three or four wagers side by side, and the player takes the one
 * worth most on average, or passes when none is worth taking. A wager is "pay the stake, win the
 * payout if the event happens": the stake is paid either way, so its expected value is
 *
 *   EV = p · payout − stake.
 *
 * Nothing is resolved: no dice are rolled, and the score is about expected value alone. A round
 * is worth up to 100 points, the share of the best EV on offer that the choice captured: the best
 * wager scores 100, a worse wager with a positive EV its fraction of the best (rounded), a pass
 * 0, and any wager with a negative EV costs 50. When no wager is positive, Pass is the best
 * choice and scores 100. Running out of time scores 0.
 *
 * Chances travel as exact fractions (`num / den`) and amounts as whole dollars, so every EV is an
 * exact fraction and the best is an exact comparison here, never a float's.
 */
import { z } from 'zod';
import { defineMinigame } from './spec';

export const BEST_BET_ROUNDS = 12;
/** How long the mark and the worked-out EVs stay before the next round. */
export const BEST_BET_FEEDBACK_MS = 2500;
/** The longest description of a wager's event ("if two dice sum to 7"). */
export const BEST_BET_TEXT_MAX = 60;
/** The points of the best choice of a round, and what a wager with a negative EV costs. */
export const BEST_BET_FULL = 100;
export const BEST_BET_LOSS = 50;

export const BEST_BET_MODES = ['standard', 'four-wagers'] as const;
export type BestBetMode = (typeof BEST_BET_MODES)[number];
const modeOf = (mode: string): BestBetMode => (mode === 'four-wagers' ? 'four-wagers' : 'standard');

/** Wagers in each round of the mode. */
export const bestBetWagerCount = (mode: string) => (modeOf(mode) === 'four-wagers' ? 4 : 3);
/** The time for one round, by mode. */
export const bestBetRoundMs = (mode: string) => (modeOf(mode) === 'four-wagers' ? 30_000 : 25_000);

/**
 * How far the best choice is ahead of the next best, in cents. Pass counts as a choice worth 0,
 * so in a round where Pass is right this is how far below 0 the best wager is. Standard: $2 to
 * $6, enough to find with a rough sum. Four wagers: $1 to $3, worth working out properly.
 */
export const BEST_BET_GAPS: Record<BestBetMode, { min: number; max: number }> = {
  standard: { min: 200, max: 600 },
  'four-wagers': { min: 100, max: 300 },
};
/** Every wager is at least this far from even, in cents, so its sign is never a coin toss. */
export const BEST_BET_MIN_EDGE = 50;

export const BEST_BET_STAKE_MAX = 200;
export const BEST_BET_PAYOUT_MAX = 5000;

export const BestBetWager = z.object({
  /** What the wager wins on, as the card says it: "if two dice sum to 7". */
  text: z.string().min(1).max(BEST_BET_TEXT_MAX),
  /** The chance it wins is `num / den`, exactly. */
  num: z.int().min(1).max(999),
  den: z.int().min(2).max(1000),
  /** Paid to play, win or lose, in whole dollars. */
  stake: z.int().min(1).max(BEST_BET_STAKE_MAX),
  /** Paid back on a win, in whole dollars. */
  payout: z.int().min(2).max(BEST_BET_PAYOUT_MAX),
});
export type BestBetWager = z.infer<typeof BestBetWager>;

export const BestBetRound = z.object({
  wagers: z.array(BestBetWager).min(3).max(4),
  /** The wager taken (its index, the first is 0), a pass, or the clock running out. */
  choice: z.union([z.int().min(0).max(3), z.enum(['pass', 'timed-out'])]),
  /** From the round appearing to the choice (the whole clock when it ran out). */
  ms: z.int().min(0).max(30_000),
});
export type BestBetRound = z.infer<typeof BestBetRound>;

export const BestBetResult = z.object({
  rounds: z.array(BestBetRound).min(1).max(BEST_BET_ROUNDS),
});
export type BestBetResult = z.infer<typeof BestBetResult>;

/** An exact fraction of whole numbers, `den > 0`: an EV in dollars. */
export interface BestBetValue {
  num: number;
  den: number;
}

/**
 * The expected value of a wager in dollars, exactly: `(num · payout − stake · den) / den`. The
 * bounds of the schema keep every product here and below far inside a double's exact integers.
 */
export const bestBetEv = (w: Pick<BestBetWager, 'num' | 'den' | 'stake' | 'payout'>) => ({
  num: w.num * w.payout - w.stake * w.den,
  den: w.den,
});

const ZERO: BestBetValue = { num: 0, den: 1 };

/** −1, 0 or 1 as `a` is less than, equal to or greater than `b`, exactly. */
export function bestBetCompare(a: BestBetValue, b: BestBetValue): number {
  const d = a.num * b.den - b.num * a.den;
  return d < 0 ? -1 : d > 0 ? 1 : 0;
}

/** `a − b` against `cents / 100`: −1, 0 or 1. */
function gapCompare(a: BestBetValue, b: BestBetValue, cents: number): number {
  const lhs = 100 * (a.num * b.den - b.num * a.den);
  const rhs = cents * a.den * b.den;
  return lhs < rhs ? -1 : lhs > rhs ? 1 : 0;
}

/** The value as a float, for showing it (never for marking). */
export const bestBetDollars = (v: BestBetValue) => v.num / v.den;

/** The best choice of a round: the index of the wager with the highest EV, or Pass when none is positive. */
export function bestBetBest(wagers: readonly BestBetWager[]): number | 'pass' {
  let best: number | 'pass' = 'pass';
  let value = ZERO;
  wagers.forEach((w, i) => {
    const ev = bestBetEv(w);
    if (bestBetCompare(ev, value) > 0) {
      best = i;
      value = ev;
    }
  });
  return best;
}

/** What a choice is worth in dollars: the wager's EV, 0 for a pass (null for a timeout). */
export function bestBetChoiceValue(
  r: Pick<BestBetRound, 'wagers' | 'choice'>,
): BestBetValue | null {
  if (r.choice === 'timed-out') return null;
  if (r.choice === 'pass') return ZERO;
  const w = r.wagers[r.choice];
  return w ? bestBetEv(w) : null;
}

/** The EV of the best choice of a round (0 when it is Pass). */
export function bestBetBestValue(wagers: readonly BestBetWager[]): BestBetValue {
  const best = bestBetBest(wagers);
  const w = best === 'pass' ? undefined : wagers[best];
  return w ? bestBetEv(w) : ZERO;
}

/** A wager the game could offer: a chance strictly between 0 and 1, and a payout above the stake. */
export const bestBetValidWager = (w: BestBetWager) => w.num < w.den && w.payout > w.stake;

/** Every wager at least `BEST_BET_MIN_EDGE` from even. */
export const bestBetEdgesOk = (wagers: readonly BestBetWager[]) =>
  wagers.every((w) => {
    const ev = bestBetEv(w);
    const abs = { num: Math.abs(ev.num), den: ev.den };
    return gapCompare(abs, ZERO, BEST_BET_MIN_EDGE) >= 0;
  });

/** Whether the best choice (Pass counted as 0) is ahead of the next by what the mode deals. */
export function bestBetGapOk(wagers: readonly BestBetWager[], mode: string): boolean {
  const { min, max } = BEST_BET_GAPS[modeOf(mode)];
  const values = [ZERO, ...wagers.map(bestBetEv)].sort((a, b) => bestBetCompare(b, a));
  const [first, second] = values;
  if (!first || !second) return false;
  return gapCompare(first, second, min) >= 0 && gapCompare(first, second, max) <= 0;
}

/**
 * The points of a round: 100 for the best choice; for another wager with a positive EV its share
 * of the best EV, rounded; −50 for a wager with a negative EV; 0 for a pass when a wager was
 * worth taking, and for running out of time.
 */
export function bestBetRoundPoints(r: Pick<BestBetRound, 'wagers' | 'choice'>): number {
  const value = bestBetChoiceValue(r);
  if (value === null) return 0;
  const sign = bestBetCompare(value, ZERO);
  if (sign < 0) return -BEST_BET_LOSS;
  const best = bestBetBestValue(r.wagers);
  if (bestBetCompare(best, ZERO) <= 0) return r.choice === 'pass' ? BEST_BET_FULL : 0;
  if (sign === 0) return 0;
  if (bestBetCompare(value, best) === 0) return BEST_BET_FULL;
  return Math.round((BEST_BET_FULL * value.num * best.den) / (value.den * best.num));
}

export const bestBetIsBest = (r: Pick<BestBetRound, 'wagers' | 'choice'>) =>
  r.choice !== 'timed-out' && r.choice === bestBetBest(r.wagers);

export interface BestBetTally {
  /** The best choice, a pass included when Pass was best. */
  best: number;
  /** A positive wager that was not the best. */
  short: number;
  /** A wager with a negative EV. */
  losing: number;
  /** A pass when a wager was worth taking. */
  passed: number;
  timedOut: number;
}

export function bestBetTally(rounds: readonly BestBetRound[]): BestBetTally {
  const t = { best: 0, short: 0, losing: 0, passed: 0, timedOut: 0 };
  for (const r of rounds) {
    if (r.choice === 'timed-out') t.timedOut++;
    else if (bestBetIsBest(r)) t.best++;
    else if (r.choice === 'pass') t.passed++;
    else if (bestBetRoundPoints(r) < 0) t.losing++;
    else t.short++;
  }
  return t;
}

/** The points of every round, added up. */
export const bestBetScore = (rounds: readonly BestBetRound[]) =>
  rounds.reduce((sum, r) => sum + bestBetRoundPoints(r), 0);

export const bestBet = defineMinigame<BestBetResult>({
  id: 'best-bet',
  title: 'Best bet',
  blurb:
    'Several wagers at once: take the one worth most on average, or pass when none is worth it.',
  group: 'judgement',
  modes: [
    {
      id: 'standard',
      label: 'Three wagers',
      hint: '25 seconds a round; the best choice is $2 to $6 ahead of the next.',
    },
    {
      id: 'four-wagers',
      label: 'Four wagers',
      hint: '30 seconds a round; the best choice is only $1 to $3 ahead.',
    },
  ],
  result: BestBetResult,
  check(result, mode, elapsedMs) {
    const problems: string[] = [];
    const count = bestBetWagerCount(mode);
    const limit = bestBetRoundMs(mode);
    let spent = 0;
    result.rounds.forEach((r, i) => {
      const n = i + 1;
      if (r.wagers.length !== count)
        problems.push(`round ${n} has ${r.wagers.length} wagers, not the mode's ${count}`);
      else if (!r.wagers.every(bestBetValidWager))
        problems.push(`round ${n} has a wager that is not a gamble`);
      else if (!bestBetEdgesOk(r.wagers)) problems.push(`round ${n} has a wager too close to even`);
      else if (!bestBetGapOk(r.wagers, mode))
        problems.push(`round ${n} is not as far apart as the mode deals them`);
      if (typeof r.choice === 'number' && r.choice >= r.wagers.length)
        problems.push(`round ${n} took a wager it does not have`);
      if (r.choice === 'timed-out' ? r.ms !== limit : r.ms > limit)
        problems.push(`round ${n} took ${r.ms} ms of a ${limit} ms clock`);
      spent += r.ms;
    });
    spent += (result.rounds.length - 1) * BEST_BET_FEEDBACK_MS;
    if (spent > elapsedMs) problems.push('the rounds took longer than the run');
    return problems.slice(0, 3);
  },
  score: (result) => bestBetScore(result.rounds),
  scoreUnit: 'points',
  maxElapsedMs: (mode) =>
    3000 + BEST_BET_ROUNDS * (bestBetRoundMs(mode) + BEST_BET_FEEDBACK_MS) + 10_000,
});
