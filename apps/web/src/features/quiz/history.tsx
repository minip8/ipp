'use client';
import type { QuizAttemptSummary, QuizHistoryQuery, QuizTopicStats, Track } from '@ipp/contracts';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { ArrowRightIcon, HistoryIcon, PlayIcon, SearchXIcon, Trash2Icon } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { EmptyState, ErrorState, InlineError } from '@/components/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import {
  ConfirmDeleteDialog,
  DeleteRowButton,
} from '@/features/delete-history/confirm-delete-dialog';
import { useClearQuizHistory, useDeleteAttempt } from '@/features/delete-history/hooks';
import {
  type AttemptTarget,
  attemptDeleteCopy,
  attemptTarget,
  clearQuizHistoryCopy,
} from '@/features/delete-history/logic';
import { api } from '@/lib/api';
import { formatPercent, formatRelative, humanize, plural } from '@/lib/format';
import { hasNothingToShow, qk } from '@/lib/queries';
import { cn } from '@/lib/utils';
import { MODE_LABEL } from './logic';
import { quizHref } from './origin';

type HistoryFilter = Pick<QuizHistoryQuery, 'topic' | 'status'>;

const ANY = 'any';

export function useQuizHistory(track: Track, filter: HistoryFilter = {}) {
  const query = { track, ...filter };
  return useInfiniteQuery({
    queryKey: qk.quizHistory(query),
    queryFn: ({ pageParam }) => api.quizHistory({ ...query, cursor: pageParam ?? undefined }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    placeholderData: keepPreviousData,
  });
}

const titlesOf = (a: QuizAttemptSummary, topics: readonly QuizTopicStats[]) =>
  a.topics.map((slug) => topics.find((t) => t.slug === slug)?.title ?? humanize(slug)).join(', ');

const progressOf = (a: QuizAttemptSummary) => `${a.answeredCount} of ${a.questionCount} answered`;

/** The latest quiz on this track that was left before the end. */
export function ContinueQuiz({ track, topics }: { track: Track; topics: QuizTopicStats[] }) {
  const unfinished = useQuizHistory(track, { status: 'active' });
  const a = unfinished.data?.pages[0]?.items[0];
  if (!a || topics.length === 0) return null;
  return (
    <section
      aria-label="Unfinished quiz"
      data-testid="continue-quiz"
      className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-lg border border-accent/40 bg-accent-soft/30 px-4 py-3"
    >
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">
          Continue: {titlesOf(a, topics)} {MODE_LABEL[a.mode].toLowerCase()}
        </p>
        <p className="mt-0.5 text-sm text-fg-muted">
          {progressOf(a)} · started {formatRelative(a.startedAt)}
          {a.timeLimitSec !== null && ' · the clock is running'}
        </p>
      </div>
      <Button asChild variant="primary" size="sm" className="max-sm:h-10 max-sm:w-full">
        <Link href={`/quiz/${a.id}`}>
          <PlayIcon /> Resume
        </Link>
      </Button>
    </section>
  );
}

function scoreTone(score: number) {
  return score >= 0.8 ? 'text-ok-text' : score >= 0.5 ? 'text-warn-text' : 'text-bad-text';
}

export function QuizHistory({ track, topics }: { track: Track; topics: QuizTopicStats[] }) {
  const [filter, setFilter] = useState<HistoryFilter>({});
  const history = useQuizHistory(track, filter);
  const pages = history.data?.pages ?? [];
  const items = pages.flatMap((p) => p.items);
  const { matching = 0, inTrack = 0, all = 0 } = pages[0] ?? {};
  const filtered = filter.topic !== undefined || filter.status !== undefined;
  const [toDelete, setToDelete] = useState<AttemptTarget | null>(null);
  const [clearing, setClearing] = useState(false);
  const { remove } = useDeleteAttempt();
  const clearAll = useClearQuizHistory();
  return (
    <Card aria-labelledby="quiz-history-heading">
      <CardHeader>
        <CardTitle id="quiz-history-heading">Past quizzes</CardTitle>
        {inTrack > 0 && (
          <span className="ml-auto flex items-center gap-2">
            <span className="text-xs text-fg-subtle tabular" data-testid="quiz-history-count">
              {filtered ? `${matching} of ${inTrack}` : plural(inTrack, 'attempt')}
            </span>
            <Button
              variant="ghost"
              size="xs"
              className="hover:bg-bad-soft hover:text-bad-text max-sm:h-9"
              onClick={() => setClearing(true)}
            >
              <Trash2Icon /> Clear history
            </Button>
          </span>
        )}
      </CardHeader>
      {inTrack > 0 && (
        <div className="flex gap-2 border-b border-border px-4 py-2.5">
          <Select
            value={filter.topic ?? ANY}
            onValueChange={(v) => setFilter((f) => ({ ...f, topic: v === ANY ? undefined : v }))}
          >
            <SelectTrigger className="max-sm:h-10 max-sm:flex-1 sm:w-48" aria-label="Topic">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY}>All topics</SelectItem>
              {topics.map((t) => (
                <SelectItem key={t.slug} value={t.slug}>
                  {t.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={filter.status ?? ANY}
            onValueChange={(v) =>
              setFilter((f) => ({ ...f, status: v === 'active' ? v : undefined }))
            }
          >
            <SelectTrigger className="max-sm:h-10 max-sm:flex-1 sm:w-40" aria-label="Status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY}>All quizzes</SelectItem>
              <SelectItem value="active">Unfinished</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}
      {history.isPending ? (
        <div role="status" className="space-y-3 p-4" aria-busy="true" aria-label="Loading history">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : hasNothingToShow(history) ? (
        <ErrorState error={history.error} onRetry={() => history.refetch()} compact />
      ) : items.length === 0 ? (
        filtered ? (
          <EmptyState
            icon={SearchXIcon}
            title="No quizzes match"
            action={
              <Button size="sm" onClick={() => setFilter({})}>
                Show all quizzes
              </Button>
            }
          />
        ) : (
          <EmptyState icon={HistoryIcon} title="No quizzes yet">
            Quizzes you take on these topics show up here with their scores.
          </EmptyState>
        )
      ) : (
        <ul className="divide-y divide-border">
          {items.map((a) => {
            const target = attemptTarget(a, titlesOf(a, topics));
            return (
              <li key={a.id} className="flex items-center transition-colors hover:bg-surface-2">
                <Link
                  href={quizHref(a.id, { from: 'history' })}
                  className="flex min-w-0 flex-1 items-center gap-4 py-3 pl-4 pr-2 focus-visible:outline-offset-[-2px]"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{target.topics}</span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-muted">
                      <Badge tone="outline">{MODE_LABEL[a.mode]}</Badge>
                      <span>
                        {a.status === 'active'
                          ? progressOf(a)
                          : plural(a.questionCount, 'question')}
                      </span>
                      <span aria-hidden>·</span>
                      <span>{formatRelative(a.startedAt)}</span>
                    </span>
                  </span>
                  {a.status === 'active' ? (
                    <span className="inline-flex items-center gap-1 text-sm font-medium text-accent-text">
                      Resume <ArrowRightIcon className="size-3.5" />
                    </span>
                  ) : (
                    <span className="text-right">
                      <span
                        className={cn(
                          'block text-base font-semibold tabular',
                          a.score !== null && scoreTone(a.score),
                        )}
                      >
                        {formatPercent(a.score)}
                      </span>
                      <span className="block text-2xs text-fg-subtle">score</span>
                    </span>
                  )}
                </Link>
                <DeleteRowButton
                  action={attemptDeleteCopy(target).action}
                  name={target.topics}
                  onClick={() => setToDelete(target)}
                  className="mr-3 shrink-0 max-sm:size-10 max-sm:[&_svg]:size-4"
                />
              </li>
            );
          })}
        </ul>
      )}
      {history.hasNextPage && !hasNothingToShow(history) && (
        <div className="space-y-2 border-t border-border p-3 text-center">
          {history.isFetchNextPageError && <InlineError error={history.error} />}
          <Button
            size="sm"
            className="max-sm:h-10 max-sm:w-full"
            disabled={history.isFetchingNextPage}
            onClick={() => history.fetchNextPage()}
          >
            {history.isFetchingNextPage && <Spinner />}
            Show older quizzes
          </Button>
        </div>
      )}
      <ConfirmDeleteDialog
        copy={toDelete ? attemptDeleteCopy(toDelete) : null}
        confirmKey={toDelete?.id ?? null}
        toastDetail={toDelete?.topics}
        onConfirm={async () => {
          if (toDelete) await remove(toDelete.id);
        }}
        onClose={() => setToDelete(null)}
      />
      <ConfirmDeleteDialog
        copy={clearing ? clearQuizHistoryCopy(all, all - inTrack) : null}
        confirmKey={clearing ? 'all' : null}
        onConfirm={clearAll}
        onClose={() => setClearing(false)}
      />
    </Card>
  );
}
