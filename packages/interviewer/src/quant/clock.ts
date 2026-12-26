/**
 * The quant round's clock as the interviewer acts on it. The server owns the clock
 * (`quantClock` in @ipp/contracts); the interviewer keeps a mirror of it, refreshed from every
 * context load and every step result, and checks it on each pass of the pad's pump (ticks arrive
 * every ~5 s, so no timers are needed).
 */
import { isPaused, QUANT_BUDGET_MIN_SEC, type QuantClock, roundNow } from '@ipp/contracts';

export type QuantDue = 'nudge' | 'timeout' | 'round_time';

export function quantDue(clock: QuantClock | null, now: number): QuantDue | null {
  if (!clock || isPaused(clock.pause, now)) return null;
  const at = roundNow(clock.pause, now);
  if (at >= clock.roundEndsAt) return 'round_time';
  const up = clock.posedAt + clock.budgetMs;
  if (at >= up + clock.graceMs) return 'timeout';
  if (at >= up && !clock.nudged) return 'nudge';
  return null;
}

export const budgetUp = (clock: QuantClock | null, now: number): boolean =>
  clock !== null && roundNow(clock.pause, now) >= clock.posedAt + clock.budgetMs;

export function closingEndsRound(clock: QuantClock | null, total: number, now: number): boolean {
  if (!clock) return true;
  const left = clock.roundEndsAt - roundNow(clock.pause, now);
  return clock.index + 1 >= total || left < QUANT_BUDGET_MIN_SEC * 1000;
}

export const QUANT_RETRY_MS = 30_000;
