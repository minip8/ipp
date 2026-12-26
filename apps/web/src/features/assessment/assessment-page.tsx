'use client';
import type { Assessment, AssessmentOutcome } from '@ipp/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BookOpenIcon,
  CircleCheckIcon,
  CircleDashedIcon,
  CircleIcon,
  FileQuestionIcon,
  FlagIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { DifficultyBadge } from '@/components/domain';
import { TAB_PAGE } from '@/components/page-header';
import { EmptyState, ErrorState, InlineError } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { ConfirmDialog } from '@/features/interview-builder/confirm-dialog';
import { timerView } from '@/features/pad/timer';
import { ApiRequestError, api } from '@/lib/api';
import { formatDuration, formatRelative, plural } from '@/lib/format';
import { hasNothingToShow, qk } from '@/lib/queries';
import { ASSESSMENT_HREF, problemHref } from '@/lib/track';
import { cn } from '@/lib/utils';

const OUTCOME: Record<AssessmentOutcome, { label: string; Icon: typeof CircleIcon; tone: string }> =
  {
    solved: { label: 'Solved', Icon: CircleCheckIcon, tone: 'text-ok-text' },
    late: { label: 'Solved after the time', Icon: CircleCheckIcon, tone: 'text-warn-text' },
    attempted: { label: 'Attempted', Icon: CircleDashedIcon, tone: 'text-warn-text' },
    untouched: { label: 'Not started', Icon: CircleIcon, tone: 'text-fg-muted' },
  };

export function AssessmentPage({ id }: { id: string }) {
  const q = useQuery({
    queryKey: qk.assessment(id),
    queryFn: () => api.assessment(id),
    // The pads change it, not this page.
    staleTime: 0,
  });
  return (
    <div className={TAB_PAGE}>
      <Link
        href={ASSESSMENT_HREF}
        className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg"
      >
        <ArrowLeftIcon className="size-3.5 shrink-0" aria-hidden /> Mock assessments
      </Link>
      {q.isPending ? (
        <div role="status" aria-busy="true" aria-label="Loading the assessment" className="mt-3">
          <Skeleton className="h-7 w-64" />
          <Skeleton className="mt-6 h-48 w-full" />
        </div>
      ) : hasNothingToShow(q) ? (
        <Card className="mt-4">
          {q.error instanceof ApiRequestError && q.error.isNotFound ? (
            <EmptyState
              icon={FileQuestionIcon}
              title="There is no such assessment"
              action={
                <Button asChild size="sm">
                  <Link href={ASSESSMENT_HREF}>Your mock assessments</Link>
                </Button>
              }
            >
              It is gone once every attempt of it is deleted.
            </EmptyState>
          ) : (
            <ErrorState error={q.error} onRetry={() => q.refetch()} />
          )}
        </Card>
      ) : (
        <Results a={q.data} />
      )}
    </div>
  );
}

function Results({ a }: { a: Assessment }) {
  const qc = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const active = a.status === 'active';
  const end = useMutation({
    mutationFn: () => api.endAssessment(a.id),
    onSuccess: (ended) => {
      qc.setQueryData(qk.assessment(a.id), ended);
      void qc.invalidateQueries({ queryKey: qk.assessments, exact: true });
      void qc.invalidateQueries({ queryKey: qk.pads });
      for (const p of ended.problems) void qc.invalidateQueries({ queryKey: qk.pad(p.padId) });
    },
  });
  const solved = a.problems.filter((p) => p.outcome === 'solved').length;
  return (
    <>
      <header className="mt-2 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight">Mock assessment</h1>
          <p className="mt-1 text-sm text-fg-muted">
            {plural(a.problems.length, 'problem')} in {a.durationMin} min, started{' '}
            {formatRelative(a.startedAt)}
          </p>
        </div>
        {active ? (
          <Clock a={a} />
        ) : (
          <p className="text-lg font-semibold" data-testid="assessment-result">
            {solved} of {a.problems.length} solved in time
          </p>
        )}
      </header>
      <Card className="mt-6">
        <ul className="divide-y divide-border">
          {a.problems.map((p) => {
            const { label, Icon, tone } = OUTCOME[p.outcome];
            return (
              <li
                key={p.padId}
                data-testid="assessment-problem"
                className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3"
              >
                <div className="min-w-0 flex-1 max-sm:basis-full">
                  <p className="flex items-center gap-2">
                    <span className="truncate font-medium">{p.title}</span>
                    <DifficultyBadge difficulty={p.difficulty} />
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                    <span className={cn('inline-flex items-center gap-1.5', tone)}>
                      <Icon className="size-4" aria-hidden /> {label}
                    </span>
                    {p.spentSec > 0 && (
                      <span className="text-fg-muted tabular">
                        about {formatDuration(p.spentSec)} spent
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2 max-sm:w-full">
                  {!active && (
                    <Button asChild variant="ghost" className="max-sm:h-10 max-sm:flex-1">
                      <Link href={problemHref(p.slug)}>
                        <BookOpenIcon /> Problem
                      </Link>
                    </Button>
                  )}
                  <Button
                    asChild
                    variant={p.status === 'active' ? 'primary' : 'secondary'}
                    className="max-sm:h-10 max-sm:flex-1"
                  >
                    <Link href={`/pads/${p.padId}`} aria-label={`Open ${p.title}`}>
                      {p.status === 'active' ? 'Open' : 'Your code'} <ArrowRightIcon />
                    </Link>
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      </Card>
      <p className="mt-2 text-xs text-fg-muted">
        Time spent is worked out from your edits and runs, up to the end of the clock.
      </p>
      {active && (
        <div className="mt-4 space-y-2">
          <InlineError error={end.error} />
          <Button
            className="max-sm:h-10 max-sm:w-full"
            disabled={end.isPending}
            onClick={() => setConfirming(true)}
          >
            {end.isPending ? <Spinner /> : <FlagIcon />} Finish the assessment
          </Button>
        </div>
      )}
      <ConfirmDialog
        open={confirming}
        title="Finish the assessment?"
        confirm="Finish"
        cancel="Keep going"
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          end.mutate();
        }}
      >
        Every problem becomes read-only, and is kept in your Practice history.
      </ConfirmDialog>
    </>
  );
}

function Clock({ a }: { a: Assessment }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (now === null) return null;
  const { label, over, warn } = timerView({ ...a, endedAt: null }, now);
  return (
    <p
      data-testid="assessment-clock"
      className={cn(
        'text-lg font-semibold tabular',
        over ? 'text-bad-text' : warn && 'text-warn-text',
      )}
    >
      {over ? `Time is up, ${label.slice(1)} ago` : `${label} left`}
    </p>
  );
}
