'use client';
import type { ProblemStatus } from '@ipp/contracts';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeftIcon, FileQuestionIcon } from 'lucide-react';
import Link from 'next/link';
import { TAB_PAGE } from '@/components/page-header';
import { EmptyState, ErrorState } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiRequestError, api } from '@/lib/api';
import { hasNothingToShow, qk, useProblemProgress } from '@/lib/queries';
import { libraryHref } from '@/lib/track';
import { Attempts } from './attempts';
import { LocalRuns } from './local-runs';
import { OpenInEditor } from './open-in-editor';
import { SolveActions, StatusLine } from './solve';
import { ProblemBadges, ProblemStatement } from './statement';

export function ProblemPage({ slug }: { slug: string }) {
  const problem = useQuery({ queryKey: qk.problem(slug), queryFn: () => api.problem(slug) });
  const progress = useProblemProgress();
  const status: ProblemStatus | null = progress.data
    ? (progress.data.find((p) => p.slug === slug)?.status ?? 'new')
    : null;
  return (
    <div className={TAB_PAGE}>
      <Link
        href={libraryHref(problem.data?.slug)}
        className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg"
      >
        <ArrowLeftIcon className="size-3.5 shrink-0" aria-hidden /> Problems
      </Link>
      {problem.isPending ? (
        <div role="status" aria-busy="true" aria-label="Loading the problem" className="mt-3">
          <Skeleton className="h-7 w-64" />
          <Skeleton className="mt-6 h-96 w-full" />
        </div>
      ) : hasNothingToShow(problem) ? (
        <Card className="mt-4">
          {problem.error instanceof ApiRequestError && problem.error.isNotFound ? (
            <EmptyState
              icon={FileQuestionIcon}
              title="This problem is not in the library"
              action={
                <Button asChild size="sm">
                  <Link href={libraryHref()}>Browse the problems</Link>
                </Button>
              }
            >
              It may have been removed since you worked on it.
            </EmptyState>
          ) : (
            <ErrorState error={problem.error} onRetry={() => problem.refetch()} />
          )}
        </Card>
      ) : (
        <>
          <header className="mt-2">
            <h1 className="text-xl font-semibold tracking-tight">{problem.data.title}</h1>
            <ProblemBadges problem={problem.data} className="mt-2" />
          </header>
          <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
            <Card className="min-w-0 p-4 sm:p-6" data-testid="problem-statement">
              <ProblemStatement problem={problem.data} />
            </Card>
            <div className="min-w-0 space-y-4 lg:sticky lg:top-20">
              <Card className="space-y-4 p-4">
                {status && <StatusLine status={status} />}
                <SolveActions problem={problem.data} />
              </Card>
              <OpenInEditor slug={problem.data.slug} />
              <Attempts slug={slug} />
              <LocalRuns slug={slug} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
