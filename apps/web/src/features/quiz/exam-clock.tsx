'use client';
import { TimerIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatClock } from '@/lib/format';
import { cn } from '@/lib/utils';

const LOW_SEC = 60;
/** Said aloud when passed; the clock itself would never stop talking. */
const SPOKEN = [
  [LOW_SEC, '1 minute left'],
  [5 * LOW_SEC, '5 minutes left'],
] as const;

/** Reads the time each tick, so a computer that slept is right again when it wakes. */
export function ExamClock({ endsAt, onEnd }: { endsAt: number; onEnd: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const id = setInterval(tick, 500);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  const left = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const over = left === 0;
  useEffect(() => {
    if (over) onEnd();
  }, [over, onEnd]);
  const low = left <= LOW_SEC;
  return (
    <span
      role="timer"
      aria-label={`Time left: ${formatClock(left)}`}
      data-testid="exam-clock"
      className={cn(
        'inline-flex items-center gap-1 text-sm font-medium tabular',
        low ? 'text-bad-text' : 'text-fg',
      )}
    >
      <TimerIcon className="size-3.5" aria-hidden />
      <span aria-hidden>{formatClock(left)}</span>
      <span className="sr-only" aria-live="polite">
        {SPOKEN.find(([sec]) => left <= sec)?.[1]}
      </span>
    </span>
  );
}
