'use client';
import type { ProblemDetail, ProblemStatus } from '@ipp/contracts';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeftIcon, ArrowRightIcon, FileQuestionIcon } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { TAB_PAGE } from '@/components/page-header';
import { EmptyState, ErrorState } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Note } from '@/features/marks/note';
import { StarButton } from '@/features/marks/star-button';
import { useMarks } from '@/features/marks/use-marks';
import {
  ALL,
  activityMap,
  type LibraryAddress,
  type LibraryFilters,
  libraryParams,
  loadLibraryList,
  loadShowCompanies,
  loadShowTopics,
  loadSort,
  nextProblem,
  type ProblemSort,
  progressMap,
} from '@/features/new/logic';
import { ApiRequestError, api } from '@/lib/api';
import { useOnScreen } from '@/lib/layout-hooks';
import { usePageTitle } from '@/lib/page-title';
import { hasNothingToShow, qk, useProblemProgress } from '@/lib/queries';
import { libraryHref, problemHref } from '@/lib/track';
import { cn } from '@/lib/utils';
import { Attempts } from './attempts';
import { LocalRuns } from './local-runs';
import { OpenInEditor } from './open-in-editor';
import { SolveActions, SolveBar, StatusLine, useSolve } from './solve';
import { ProblemBadges, ProblemStatement } from './statement';

const NAV_LINK = 'inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg';

/** The list this tab's library last showed, if any, and what comes after the problem in it. */
function useLibraryList(slug: string, progress: ReturnType<typeof useProblemProgress>) {
  const problems = useQuery({ queryKey: qk.problems({}), queryFn: () => api.problems() });
  const marks = useMarks('problem');
  const waiting = progress.isLoading || marks.query.isLoading;
  const [list, setList] = useState<
    { address: LibraryAddress; filters: LibraryFilters; sort: ProblemSort } | null | undefined
  >();
  useEffect(() => {
    const address = loadLibraryList();
    setList(
      address && {
        address,
        filters: { ...address, showTopics: loadShowTopics(), showCompanies: loadShowCompanies() },
        sort: address.sort ?? loadSort(),
      },
    );
  }, []);
  const next = useMemo(() => {
    if (list === undefined || !problems.data || waiting) return null;
    return nextProblem(
      problems.data,
      slug,
      progressMap(progress.data),
      list && {
        // Without the progress there is no telling which problems a status means.
        filters: {
          ...list.filters,
          ...(progress.data ? {} : { status: ALL }),
          only: list.address.starred ? marks.starred : undefined,
        },
        sort: list.sort,
        activity: activityMap(progress.data),
      },
    );
  }, [list, problems.data, waiting, progress.data, marks.starred, slug]);
  return { address: list?.address, next };
}

function Problem({ problem, status }: { problem: ProblemDetail; status: ProblemStatus | null }) {
  const solve = useSolve(problem);
  const actions = useRef<HTMLDivElement>(null);
  const actionsOnScreen = useOnScreen(actions);
  return (
    <>
      <header className="mt-2">
        <div className="flex items-start justify-between gap-2 lg:justify-start">
          <h1 className="min-w-0 text-xl font-semibold tracking-tight">{problem.title}</h1>
          <StarButton kind="problem" id={problem.slug} className="-my-0.5 max-sm:-mt-1.5" />
        </div>
        <ProblemBadges problem={problem} className="mt-2" />
      </header>
      <div className="mt-6 grid items-start gap-6 max-lg:pb-16 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="min-w-0 p-4 sm:p-6" data-testid="problem-statement">
          <ProblemStatement problem={problem} />
        </Card>
        <div className="min-w-0 space-y-4 lg:sticky lg:top-20">
          <div ref={actions}>
            <Card className="space-y-4 p-4">
              {status && <StatusLine status={status} />}
              <SolveActions problem={problem} solve={solve} />
            </Card>
          </div>
          <Card className="p-4 empty:hidden">
            <Note kind="problem" id={problem.slug} />
          </Card>
          <OpenInEditor slug={problem.slug} />
          <Attempts slug={problem.slug} />
          <LocalRuns slug={problem.slug} />
        </div>
      </div>
      {!actionsOnScreen && <SolveBar title={problem.title} solve={solve} />}
    </>
  );
}

export function ProblemPage({ slug }: { slug: string }) {
  const problem = useQuery({ queryKey: qk.problem(slug), queryFn: () => api.problem(slug) });
  usePageTitle(problem.data?.title);
  const progress = useProblemProgress();
  const status: ProblemStatus | null = progress.data
    ? (progress.data.find((p) => p.slug === slug)?.status ?? 'new')
    : null;
  const { address, next } = useLibraryList(slug, progress);
  return (
    <div className={TAB_PAGE}>
      <div className="flex items-center justify-between gap-4">
        <Link
          href={libraryHref(problem.data?.slug, address && libraryParams(address))}
          className={cn(NAV_LINK, 'shrink-0')}
        >
          <ArrowLeftIcon className="size-3.5 shrink-0" aria-hidden /> Problems
        </Link>
        {next && (
          <Link href={problemHref(next.slug)} className={cn(NAV_LINK, 'min-w-0')}>
            <span className="truncate">Next: {next.title}</span>
            <ArrowRightIcon className="size-3.5 shrink-0" aria-hidden />
          </Link>
        )}
      </div>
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
        <Problem problem={problem.data} status={status} />
      )}
    </div>
  );
}
