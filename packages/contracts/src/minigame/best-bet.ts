/**
 * Best bet: each round offers three or four wagers side by side, and the player takes the one
 * worth most on average, or passes when none is worth taking.
 */
import { z } from 'zod';
import { defineMinigame } from './spec';

export const BEST_BET_ROUNDS = 12;
export const BEST_BET_FEEDBACK_MS = 2500;
const BEST_BET_TEXT_MAX = 60;
const BEST_BET_FULL = 100;
const BEST_BET_LOSS = 50;

const BEST_BET_MODES = ['standard', 'four-wagers'] as const;
type BestBetMode = (typeof BEST_BET_MODES)[number];
const modeOf = (mode: string): BestBetMode => (mode === 'four-wagers' ? 'four-wagers' : 'standard');

export const bestBetWagerCount = (mode: string) => (modeOf(mode) === 'four-wagers' ? 4 : 3);
export const bestBetRoundMs = (mode: string) => (modeOf(mode) === 'four-wagers' ? 30_000 : 25_000);

export const BEST_BET_GAPS: Record<BestBetMode, { min: number; max: number }> = {
  standard: { min: 200, max: 600 },
  'four-wagers': { min: 100, max: 300 },
};
/** Every wager is at least this far from even, in cents, so its sign is never a coin toss. */
const BEST_BET_MIN_EDGE = 50;

const BEST_BET_STAKE_MAX = 200;
export const BEST_BET_PAYOUT_MAX = 5000;

export const BestBetWager = z.object({
  text: z.string().min(1).max(BEST_BET_TEXT_MAX),
  num: z.int().min(1).max(999),
  den: z.int().min(2).max(1000),
  stake: z.int().min(1).max(BEST_BET_STAKE_MAX),
  payout: z.int().min(2).max(BEST_BET_PAYOUT_MAX),
});
export type BestBetWager = z.infer<typeof BestBetWager>;

export const BestBetRound = z.object({
  wagers: z.array(BestBetWager).min(3).max(4),
  choice: z.union([z.int().min(0).max(3), z.enum(['pass', 'timed-out'])]),
  ms: z.int().min(0).max(30_000),
});
export type BestBetRound = z.infer<typeof BestBetRound>;

export const BestBetResult = z.object({
  rounds: z.array(BestBetRound).min(1).max(BEST_BET_ROUNDS),
});
export type BestBetResult = z.infer<typeof BestBetResult>;

export interface BestBetValue {
  num: number;
  den: number;
}

export const bestBetEv = (w: Pick<BestBetWager, 'num' | 'den' | 'stake' | 'payout'>) => ({
  num: w.num * w.payout - w.stake * w.den,
  den: w.den,
});

const ZERO: BestBetValue = { num: 0, den: 1 };

function bestBetCompare(a: BestBetValue, b: BestBetValue): number {
  const d = a.num * b.den - b.num * a.den;
  return d < 0 ? -1 : d > 0 ? 1 : 0;
}

function gapCompare(a: BestBetValue, b: BestBetValue, cents: number): number {
  const lhs = 100 * (a.num * b.den - b.num * a.den);
  const rhs = cents * a.den * b.den;
  return lhs < rhs ? -1 : lhs > rhs ? 1 : 0;
}

/** The value as a float, for showing it (never for marking). */
export const bestBetDollars = (v: BestBetValue) => v.num / v.den;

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

export function bestBetChoiceValue(
  r: Pick<BestBetRound, 'wagers' | 'choice'>,
): BestBetValue | null {
  if (r.choice === 'timed-out') return null;
  if (r.choice === 'pass') return ZERO;
  const w = r.wagers[r.choice];
  return w ? bestBetEv(w) : null;
}

export function bestBetBestValue(wagers: readonly BestBetWager[]): BestBetValue {
  const best = bestBetBest(wagers);
  const w = best === 'pass' ? undefined : wagers[best];
  return w ? bestBetEv(w) : ZERO;
}

export const bestBetValidWager = (w: BestBetWager) => w.num < w.den && w.payout > w.stake;

export const bestBetEdgesOk = (wagers: readonly BestBetWager[]) =>
  wagers.every((w) => {
    const ev = bestBetEv(w);
    const abs = { num: Math.abs(ev.num), den: ev.den };
    return gapCompare(abs, ZERO, BEST_BET_MIN_EDGE) >= 0;
  });

export function bestBetGapOk(wagers: readonly BestBetWager[], mode: string): boolean {
  const { min, max } = BEST_BET_GAPS[modeOf(mode)];
  const values = [ZERO, ...wagers.map(bestBetEv)].sort((a, b) => bestBetCompare(b, a));
  const [first, second] = values;
  if (!first || !second) return false;
  return gapCompare(first, second, min) >= 0 && gapCompare(first, second, max) <= 0;
}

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

const bestBetIsBest = (r: Pick<BestBetRound, 'wagers' | 'choice'>) =>
  r.choice !== 'timed-out' && r.choice === bestBetBest(r.wagers);

export interface BestBetTally {
  best: number;
  short: number;
  losing: number;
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
