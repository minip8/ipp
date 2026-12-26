import { type Pad, type QuantRoundView, roundNow } from '@ipp/contracts';
import { formatClock } from '@/lib/format';

interface TimerView {
  label: string;
  elapsed: boolean;
  over: boolean;
  warn: boolean;
  /** Seconds left of a running clock; null when there is no limit or it is not running. */
  left: number | null;
}

export function timerView(
  pad: Pick<Pad, 'startedAt' | 'endedAt' | 'durationMin' | 'status' | 'clockWaiting'>,
  now: number,
): TimerView {
  const running = pad.status === 'active' && !pad.clockWaiting;
  const start = Date.parse(pad.startedAt);
  const at = pad.clockWaiting
    ? start
    : pad.status === 'ended' && pad.endedAt
      ? Date.parse(pad.endedAt)
      : now;
  if (pad.durationMin === null) {
    const sec = Math.max(0, Math.round((at - start) / 1000));
    return { label: formatClock(sec), elapsed: true, over: false, warn: false, left: null };
  }
  const left = Math.round((start + pad.durationMin * 60_000 - at) / 1000);
  const over = left < 0;
  return {
    label: over ? `+${formatClock(-left)}` : formatClock(left),
    elapsed: false,
    over,
    warn: !over && left <= 5 * 60,
    left: running ? left : null,
  };
}

/** The time to judge a quant pad's limit by: its round's clock can have stood still. */
export const padNow = (round: Pick<QuantRoundView, 'pause' | 'pausedMs'>, now: number): number =>
  roundNow(round.pause, now) - round.pausedMs;

/** What to say as the time left goes from `before` to `left`; each is said once on the way down. */
export function clockNews(before: number | null, left: number | null): string | null {
  if (before === null || left === null) return null;
  if (before > 0 && left <= 0) return 'Time is up';
  if (before > 5 * 60 && left <= 5 * 60) return '5 minutes left';
  return null;
}
