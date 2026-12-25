'use client';
import { type QuizTopicStats, REVIEW_MAX, type Track } from '@ipp/contracts';
import { HistoryIcon } from 'lucide-react';
import { InlineError, useRetryCountdown } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { isOpening } from '@/lib/queries';
import { useOpenAttempt } from './start';

export function ReviewQueue({ track, topics }: { track: Track; topics: QuizTopicStats[] }) {
  const start = useOpenAttempt<{ review: Track }>();
  const wait = useRetryCountdown(start.error);
  const due = topics.reduce((n, t) => n + (t.due ?? 0), 0);
  if (due === 0) return null;
  return (
    <Card aria-labelledby="review-queue-heading" className="p-4" data-testid="review-queue">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1">
          <h2 id="review-queue-heading" className="text-sm font-semibold tabular">
            Review: {due} due
          </h2>
          <p className="mt-0.5 text-sm text-fg-muted">
            Questions you missed, and ones you got right over three weeks ago
            {due > REVIEW_MAX && `, ${REVIEW_MAX} at a time`}.
          </p>
        </div>
        <Button
          className="max-sm:h-10 max-sm:w-full"
          disabled={isOpening(start) || wait > 0}
          onClick={() => start.mutate({ review: track })}
        >
          {isOpening(start) ? <Spinner /> : <HistoryIcon />}
          {wait > 0 ? `Try again in ${wait}s` : 'Start review'}
        </Button>
      </div>
      <InlineError error={start.error} className="mt-3" />
    </Card>
  );
}
