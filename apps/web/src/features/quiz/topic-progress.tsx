import type { QuizTopicStats } from '@ipp/contracts';
import { formatPercent, plural } from '@/lib/format';
import { cn } from '@/lib/utils';
import { counted } from './roadmap-logic';

function ProgressBar({ value, className }: { value: number; className?: string }) {
  return (
    <span
      className={cn('block h-1.5 w-full overflow-hidden rounded-full bg-surface-3', className)}
      aria-hidden
    >
      <span
        data-bar
        className="block h-full rounded-full bg-accent"
        style={{ width: `${Math.round(Math.min(1, value) * 100)}%` }}
      />
    </span>
  );
}

export function TopicProgress({
  t,
  accuracy = false,
  className,
}: {
  t: Pick<QuizTopicStats, 'questionCount' | 'shortCount' | 'answered' | 'accuracy' | 'practice'>;
  accuracy?: boolean;
  className?: string;
}) {
  const c = counted(t);
  const coverage = c.questionCount ? c.answered / c.questionCount : 0;
  return (
    <span className={cn('block', className)}>
      <span className="block text-xs text-fg-muted tabular">
        {c.answered} of {plural(c.questionCount, 'question')} answered
        {accuracy && c.answered > 0 && c.accuracy !== null && (
          <> · {formatPercent(c.accuracy)} accuracy</>
        )}
      </span>
      <span className="mt-2 block">
        <ProgressBar value={coverage} />
      </span>
    </span>
  );
}
