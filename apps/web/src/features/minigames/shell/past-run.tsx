'use client';
import type { UseQueryResult } from '@tanstack/react-query';
import { ChevronLeftIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { ErrorState } from '@/components/states';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatTimeOfDay } from '@/lib/format';
import { hasNothingToShow } from '@/lib/queries';
import { RunLink } from './run-link';

const DATE = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' });

export function RunDate({ at }: { at: string }) {
  return (
    <p className="text-sm text-fg-muted">
      <time dateTime={at}>
        Played {DATE.format(new Date(at))} at {formatTimeOfDay(at)}
      </time>
    </p>
  );
}

export function BackToSetup({ href, children }: { href: string; children: ReactNode }) {
  return (
    <RunLink
      href={href}
      className="-ml-1 inline-flex items-center gap-0.5 rounded-sm text-sm text-fg-muted transition-colors hover:text-fg"
    >
      <ChevronLeftIcon className="size-4" aria-hidden />
      {children}
    </RunLink>
  );
}

/** Finds a run of the loaded history and shows it, or says why it cannot. */
export function PastRun<R extends { id: string }>({
  id,
  history,
  children,
}: {
  id: string;
  history: UseQueryResult<{ runs: R[] }>;
  children: (run: R) => ReactNode;
}) {
  if (hasNothingToShow(history))
    return (
      <Card>
        <ErrorState error={history.error} onRetry={() => history.refetch()} />
      </Card>
    );
  if (!history.data)
    return (
      <div role="status" aria-busy="true" aria-label="Loading the run">
        <Skeleton className="h-28 w-full max-w-3xl" />
        <Skeleton className="mt-4 h-64 w-full max-w-3xl" />
      </div>
    );
  const run = history.data.runs.find((r) => r.id === id);
  if (run) return children(run);
  return (
    <p className="text-sm text-fg-muted">
      That run is not among your latest here. It may have been deleted.
    </p>
  );
}
