import { z } from 'zod';
import { type NumericValue, numericMatches, parseNumeric } from '../numeric';
import { defineMinigame, MINIGAME_GRACE_MS } from './spec';

const FAIR_STAKE_MODES = {
  standard: { bets: 30, clockMs: 12 * 60_000 },
  short: { bets: 10, clockMs: 4 * 60_000 },
} as const;
type FairStakeMode = keyof typeof FAIR_STAKE_MODES;

const FAIR_STAKE_MAX_BETS = 30;

export const fairStakeMode = (mode: string) =>
  FAIR_STAKE_MODES[mode as FairStakeMode] ?? FAIR_STAKE_MODES.standard;

export const FAIR_STAKE_FAMILIES = [
  'one-die',
  'two-dice',
  'one-card',
  'two-cards',
  'coins',
] as const;
export type FairStakeFamily = (typeof FAIR_STAKE_FAMILIES)[number];

const FAIR_STAKE_MAX_ANSWERS_PER_SEC = 2;

const FAIR_STAKE_PAYOUT_MAX = 1000;
const FAIR_STAKE_EVENT_MAX = 80;
export const FAIR_STAKE_ANSWER_MAX = 20;

export function fairStakeCents(payout: number, num: number, den: number): number | null {
  if (!(num > 0 && num < den)) return null;
  const top = payout * num * 100;
  const bottom = den - num;
  return top % bottom === 0 ? top / bottom : null;
}

export function fairStakeText(cents: number): string {
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);
}

export function fairStakeParse(text: string): NumericValue | null {
  const s = text.trim().replace(/^\$\s*/, '');
  if (s.includes('%')) return null;
  return parseNumeric(s);
}

type FairStakeMark = 'right' | 'wrong' | 'skipped';

export function fairStakeMark(bet: { stake: string; given: string | null }): FairStakeMark {
  if (bet.given === null) return 'skipped';
  const given = fairStakeParse(bet.given);
  const stake = parseNumeric(bet.stake);
  if (!given || !stake) return 'wrong';
  return numericMatches(stake, given, { abs: 0 }) ? 'right' : 'wrong';
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

const PROBABILITY = /^([1-9]\d{0,3})\/([1-9]\d{0,3})$/;
const FairStakeProbability = z
  .string()
  .regex(PROBABILITY)
  .refine((p) => {
    const [n = 0, d = 0] = p.split('/').map(Number);
    return n < d && gcd(n, d) === 1;
  }, 'a probability between 0 and 1 in lowest terms');

export function fairStakeProbability(p: string): [number, number] {
  const [n = 0, d = 1] = p.split('/').map(Number);
  return [n, d];
}

export const FairStakeBet = z.object({
  family: z.enum(FAIR_STAKE_FAMILIES),
  event: z.string().min(3).max(FAIR_STAKE_EVENT_MAX),
  p: FairStakeProbability,
  payout: z.int().min(1).max(FAIR_STAKE_PAYOUT_MAX),
  stake: z.string().regex(/^\d{1,7}(?:\.\d\d)?$/),
  given: z
    .string()
    .min(1)
    .max(FAIR_STAKE_ANSWER_MAX)
    .refine((g) => fairStakeParse(g) !== null, 'not a stake')
    .nullable(),
  ms: z.int().min(0).max(FAIR_STAKE_MODES.standard.clockMs),
});
export type FairStakeBet = z.infer<typeof FairStakeBet>;

export const FairStakeResult = z
  .object({
    bets: z.array(FairStakeBet).min(1).max(FAIR_STAKE_MAX_BETS),
    endedBy: z.enum(['done', 'time', 'stop']),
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

interface FairStakeTotals {
  right: number;
  wrong: number;
  skipped: number;
  total: number;
}

export function fairStakeTotals(r: Pick<FairStakeResult, 'bets'>): FairStakeTotals {
  const t = { right: 0, wrong: 0, skipped: 0, total: r.bets.length };
  for (const b of r.bets) t[fairStakeMark(b)]++;
  return t;
}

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
