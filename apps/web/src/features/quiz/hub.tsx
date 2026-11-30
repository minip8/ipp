'use client';
/**
 * The Practice tab, the same page in both tracks: the track's quiz topics as one grid (its own
 * topics, then those shared into it, each in study order) with the quiz setup beside it, and the
 * history of attempts that include a topic of the track. Software also has the problem library
 * (`?view=problems`, problems-view.tsx), where a session on one problem starts; Quant has the
 * games (`?view=games`: the mental math drill and the assessment games, minigames/shell/lobby.tsx).
 * The setup is remembered per track in this browser.
 *
 * A quiz (practice or exam) draws only questions graded automatically. Open questions are talked
 * through with the AI interviewer in an interview instead: the line under Start leads to the
 * Interviews tab's builder with the selected topics (an old discussion attempt still opens from
 * the history).
 */
import type { QuizAttemptSummary, QuizTopicStats, Track } from '@ipp/contracts';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRightIcon,
  CheckIcon,
  HistoryIcon,
  LibraryIcon,
  ListChecksIcon,
  MessagesSquareIcon,
  PlayIcon,
  Trash2Icon,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { PageHeader } from '@/components/page-header';
import { PageTabPanel, PageTabs, usePageView } from '@/components/page-tabs';
import { EmptyState, ErrorState, InlineError, useRetryCountdown } from '@/components/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { Switch } from '@/components/ui/switch';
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
import { MinigameLobby } from '@/features/minigames/shell/lobby';
import { api } from '@/lib/api';
import { formatPercent, formatRelative, plural } from '@/lib/format';
import { useOnScreen } from '@/lib/layout-hooks';
import { qk } from '@/lib/queries';
import { storage } from '@/lib/storage';
import {
  interviewsHref,
  misplacedTopic,
  PRACTICE_VIEWS,
  type PracticeView,
  tabHref,
  topicsOf,
} from '@/lib/track';
import { cn } from '@/lib/utils';
import { bankHref } from './bank-logic';
import {
  attemptsInTrack,
  interviewTopics,
  LEGACY_SETUP_STORAGE_KEY,
  MODE_LABEL,
  modeHint,
  parseSetup,
  QUIZ_COUNTS,
  type QuizSetup,
  quizQuestionCount,
  SETUP_MODES,
  setupStorageKey,
} from './logic';
import { ProblemsView } from './problems-view';
import { useStartAttempt } from './start';
import { TopicProgress } from './topic-progress';

const BLURB: Record<Track, string> = {
  software: 'Short quizzes on the fundamentals developer interviewers like to probe.',
  quant: 'Probability, markets and statistics, with numeric answers marked as you go.',
};

/** Phones: segmented controls at a size a finger can hit (desktop keeps the compact size). */
const TOUCH_SEGMENTS = 'max-sm:[&>*]:h-9';

function TopicCard({
  t,
  selected,
  onToggle,
}: {
  t: QuizTopicStats;
  selected: boolean;
  onToggle: () => void;
}) {
  return (
    <div
      className={cn(
        'group relative flex flex-col rounded-lg border bg-surface transition-[border-color,box-shadow,background-color]',
        selected
          ? 'border-accent bg-accent-soft/30 ring-1 ring-accent'
          : 'border-border hover:border-border-strong hover:shadow-pop',
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={selected}
        className="flex flex-1 flex-col rounded-t-lg p-4 text-left focus-visible:outline-offset-[-2px]"
      >
        <span className="flex items-start gap-3">
          <span className="min-w-0 flex-1">
            <span className="block font-medium">{t.title}</span>
            <span className="mt-1 line-clamp-2 block text-sm text-fg-muted">{t.description}</span>
          </span>
          <span
            aria-hidden
            className={cn(
              'mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors',
              selected
                ? 'border-accent bg-accent text-accent-fg'
                : 'border-border-strong bg-surface',
            )}
          >
            {selected && <CheckIcon className="size-3" strokeWidth={3} />}
          </span>
        </span>
        <TopicProgress t={t} className="mt-4" />
      </button>
      <Link
        href={bankHref(t.slug)}
        aria-label={`Browse ${t.title} questions`}
        className="flex items-center gap-1.5 rounded-b-lg border-t border-border px-4 py-2 text-sm font-medium text-accent-text transition-colors hover:bg-surface-2 focus-visible:outline-offset-[-2px] max-sm:py-3"
      >
        <LibraryIcon className="size-3.5" />
        Browse {plural(t.questionCount, 'question')}
        <ArrowRightIcon className="ml-auto size-3.5" />
      </Link>
    </div>
  );
}

function TopicGridSkeleton() {
  return (
    <div
      role="status"
      className="grid gap-3 sm:grid-cols-2"
      aria-busy="true"
      aria-label="Loading topics"
    >
      {Array.from({ length: 6 }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: placeholders
        <div key={i} className="rounded-lg border border-border bg-surface p-4">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="mt-2 h-3 w-full" />
          <Skeleton className="mt-1.5 h-3 w-2/3" />
          <Skeleton className="mt-5 h-1.5 w-full" />
        </div>
      ))}
    </div>
  );
}

function SetupPanel({
  track,
  topics,
  setup,
  update,
}: {
  track: Track;
  topics: QuizTopicStats[];
  setup: QuizSetup;
  update: (patch: Partial<QuizSetup>) => void;
}) {
  const { mode, difficulty, focusWeak, count } = setup;
  const selected = setup.topics;
  const start = useStartAttempt();
  const wait = useRetryCountdown(start.error);
  const chosen = topics.filter((t) => selected.includes(t.slug));
  const available = chosen.reduce((n, t) => n + quizQuestionCount(t), 0);
  // Open questions are not quizzed: they are talked through in an interview on these topics.
  const interview = interviewTopics(chosen);

  return (
    <section aria-labelledby="setup-heading" className="rounded-lg border border-border bg-surface">
      <div className="space-y-5 p-4">
        <div className="space-y-1.5">
          <h2 id="setup-heading" className="scroll-mt-20 text-sm font-medium">
            Mode
          </h2>
          <Segmented
            aria-label="Mode"
            className={cn('flex w-full', TOUCH_SEGMENTS)}
            value={mode}
            onValueChange={(m) => update({ mode: m })}
            options={SETUP_MODES.map((m) => ({ value: m, label: MODE_LABEL[m] }))}
          />
          <p className="text-xs text-fg-muted">{modeHint(mode, track)}</p>
        </div>
        <div className="space-y-1.5">
          <Label>Difficulty</Label>
          <Segmented
            aria-label="Difficulty"
            className={cn('flex w-full', TOUCH_SEGMENTS)}
            value={difficulty}
            onValueChange={(d) => update({ difficulty: d })}
            options={[
              { value: 'any', label: 'Any' },
              { value: 'easy', label: 'Easy' },
              { value: 'medium', label: 'Medium' },
              { value: 'hard', label: 'Hard' },
            ]}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Questions</Label>
          <Segmented
            aria-label="Number of questions"
            className={cn('flex w-full', TOUCH_SEGMENTS)}
            value={count}
            onValueChange={(c) => update({ count: c })}
            options={QUIZ_COUNTS.map((c) => ({ value: c, label: c }))}
          />
        </div>
        <div className="flex items-center gap-3">
          <label htmlFor="focus-weak" className="min-w-0 flex-1 text-sm font-medium">
            Prefer questions I missed or haven&apos;t seen
          </label>
          <Switch
            id="focus-weak"
            checked={focusWeak}
            onCheckedChange={(v) => update({ focusWeak: v })}
          />
        </div>
        <InlineError error={start.error} />
        <div>
          <Button
            variant="primary"
            size="lg"
            className="w-full"
            disabled={selected.length === 0 || start.isPending || wait > 0}
            onClick={() =>
              start.mutate({
                topics: selected,
                mode,
                difficulty: difficulty === 'any' ? undefined : difficulty,
                count: Number(count),
                focusWeak,
              })
            }
          >
            {start.isPending ? <Spinner /> : <PlayIcon />}
            {wait > 0 ? `Try again in ${wait}s` : 'Start quiz'}
          </Button>
          <p className="mt-2 text-center text-xs text-fg-muted" data-testid="setup-summary">
            {selected.length === 0
              ? 'Select one or more topics first.'
              : `${chosen.map((t) => t.title).join(', ')} · ${plural(available, 'question')} to draw from`}
          </p>
        </div>
      </div>
      <div className="border-t border-border px-4 py-3" data-testid="setup-interview">
        <Link
          href={interviewsHref(track, { topics: interview })}
          className="inline-flex items-start gap-1.5 text-sm font-medium text-accent-text hover:underline max-sm:min-h-10 max-sm:items-center"
        >
          <MessagesSquareIcon className="mt-[3px] size-3.5 shrink-0 max-sm:mt-0" />
          Talk open questions through in an interview
        </Link>
        <p className="mt-0.5 text-xs text-fg-muted">
          {interview.length > 0
            ? 'On the topics you selected. It runs on your AI key; quizzes do not.'
            : 'On the topics you choose. It runs on your AI key; quizzes do not.'}
        </p>
      </div>
    </section>
  );
}

function scoreTone(score: number) {
  return score >= 0.8 ? 'text-ok-text' : score >= 0.5 ? 'text-warn-text' : 'text-bad-text';
}

function HistoryList({
  track,
  topics,
  pending,
}: {
  track: Track;
  /** every topic: an attempt shows the titles of all of its topics */
  topics: QuizTopicStats[];
  /** the topics are still loading, so which attempts are this track's is not known yet */
  pending: boolean;
}) {
  // The same query as the page's tab count, so one request.
  const attempts = useQuery({ queryKey: qk.attempts, queryFn: api.attempts });
  const title = (slug: string) => topics.find((t) => t.slug === slug)?.title ?? slug;
  const all = attempts.data ?? [];
  const items = attemptsInTrack(all, topics, track);
  const [toDelete, setToDelete] = useState<AttemptTarget | null>(null);
  const [clearing, setClearing] = useState(false);
  const { remove } = useDeleteAttempt();
  const clearAll = useClearQuizHistory();
  return (
    <Card aria-labelledby="quiz-history-heading">
      <CardHeader>
        <CardTitle id="quiz-history-heading">Past quizzes</CardTitle>
        {items.length > 0 && (
          <span className="ml-auto flex items-center gap-2">
            <span className="text-xs text-fg-subtle tabular">
              {plural(items.length, 'attempt')}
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
      {attempts.isPending || pending ? (
        <div role="status" className="space-y-3 p-4" aria-busy="true" aria-label="Loading history">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : attempts.isError ? (
        <ErrorState error={attempts.error} onRetry={() => attempts.refetch()} compact />
      ) : items.length === 0 ? (
        <EmptyState icon={HistoryIcon} title="No quizzes yet">
          Quizzes you take on these topics show up here with their scores.
        </EmptyState>
      ) : (
        <ul className="divide-y divide-border">
          {items.map((a: QuizAttemptSummary) => {
            const target = attemptTarget(a, a.topics.map(title).join(', '));
            return (
              <li key={a.id} className="flex items-center transition-colors hover:bg-surface-2">
                <Link
                  href={`/quiz/${a.id}`}
                  className="flex min-w-0 flex-1 items-center gap-4 py-3 pl-4 pr-2 focus-visible:outline-offset-[-2px]"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {a.topics.map(title).join(', ')}
                    </span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-muted">
                      <Badge tone="outline">{MODE_LABEL[a.mode]}</Badge>
                      <span>{plural(a.questionCount, 'question')}</span>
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
        copy={clearing ? clearQuizHistoryCopy(all.length, all.length - items.length) : null}
        confirmKey={clearing ? 'all' : null}
        onConfirm={clearAll}
        onClose={() => setClearing(false)}
      />
    </Card>
  );
}

export function QuizHub({ track }: { track: Track }) {
  const views: readonly [PracticeView, ...PracticeView[]] = PRACTICE_VIEWS[track];
  const [view, setView] = usePageView(views);
  // The library loads the first time its view is shown, then stays mounted (its filters too).
  const [problemsSeen, setProblemsSeen] = useState(view === 'problems');
  if (view === 'problems' && !problemsSeen) setProblemsSeen(true);
  const topics = useQuery({ queryKey: qk.quizTopics, queryFn: api.quizTopics });
  const attempts = useQuery({ queryKey: qk.attempts, queryFn: api.attempts });
  const params = useSearchParams();
  const router = useRouter();
  // The choices are remembered in this browser, one setup per track, so leaving the page and
  // coming back keeps them. "Take a quiz instead" in the question bank links here with its topic
  // preselected.
  const [setup, setSetup] = useState<QuizSetup>(() => {
    const stored = parseSetup(
      storage.get<unknown>(setupStorageKey(track), null) ??
        storage.get<unknown>(LEGACY_SETUP_STORAGE_KEY, null),
    );
    const t = params.get('topic');
    return t ? { ...stored, topics: [t] } : stored;
  });
  useEffect(() => storage.set(setupStorageKey(track), setup), [setup, track]);
  const update = (patch: Partial<QuizSetup>) => setSetup((s) => ({ ...s, ...patch }));
  const selected = setup.topics;
  const mine = useMemo(() => topicsOf(topics.data ?? [], track), [topics.data, track]);
  // A preselected topic of the other track only: that track's Practice has it.
  const elsewhere = misplacedTopic(params.get('topic'), topics.data ?? [], track);
  useEffect(() => {
    if (elsewhere)
      router.replace(`${tabHref(elsewhere, 'practice')}${window.location.search}`, {
        scroll: false,
      });
  }, [elsewhere, router]);
  // Ignore a remembered or preselected slug that is not a topic of this track.
  if (topics.data && !elsewhere && selected.some((s) => !mine.some((t) => t.slug === s)))
    update({ topics: selected.filter((s) => mine.some((t) => t.slug === s)) });
  const toggle = (slug: string) =>
    update({
      topics: selected.includes(slug) ? selected.filter((x) => x !== slug) : [...selected, slug],
    });
  const totals = useMemo(() => {
    const answered = mine.reduce((s, t) => s + t.answered, 0);
    const weighted = mine.reduce((s, t) => s + (t.accuracy ?? 0) * t.answered, 0);
    return { answered, accuracy: answered ? weighted / answered : null };
  }, [mine]);
  const history =
    attempts.data && topics.data ? attemptsInTrack(attempts.data, topics.data, track) : null;
  const card = (t: QuizTopicStats) => (
    <TopicCard
      key={t.slug}
      t={t}
      selected={selected.includes(t.slug)}
      onToggle={() => toggle(t.slug)}
    />
  );
  // Phones: the bar that leads to the setup gives way once the setup itself is in view.
  const setupColumn = useRef<HTMLDivElement>(null);
  const setupOnScreen = useOnScreen(setupColumn);
  const showBar = view === 'start' && selected.length > 0 && !setupOnScreen;

  return (
    <div
      className={cn(
        'mx-auto max-w-6xl px-4 pt-8 sm:px-6 lg:pb-8',
        // Room for the bar fixed to the bottom of phones (the quizzes and the library).
        view === 'history' || view === 'games'
          ? 'pb-[calc(2rem_+_env(safe-area-inset-bottom))]'
          : 'pb-[calc(6rem_+_env(safe-area-inset-bottom))]',
      )}
    >
      <PageHeader
        title="Practice"
        description={BLURB[track]}
        stats={
          mine.length > 0
            ? [
                { label: 'Answered', value: totals.answered },
                { label: 'Accuracy', value: formatPercent(totals.accuracy) },
              ]
            : null
        }
      />

      <PageTabs
        className="mt-6"
        label="Practice"
        value={view}
        onValueChange={setView}
        tabs={[
          { value: 'start', label: 'Quizzes' },
          ...(track === 'software'
            ? [{ value: 'problems' as const, label: 'Problems' }]
            : [{ value: 'games' as const, label: 'Games' }]),
          { value: 'history', label: 'History', count: history?.length ?? null },
        ]}
      >
        {/* Kept mounted while hidden, like the setup on the Interviews page. */}
        <PageTabPanel value="start" keepMounted className="mt-5">
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="min-w-0 space-y-3">
              <h2 className="sr-only">Topics</h2>
              {topics.isPending || elsewhere ? (
                <TopicGridSkeleton />
              ) : topics.isError ? (
                <Card>
                  <ErrorState error={topics.error} onRetry={() => topics.refetch()} />
                </Card>
              ) : mine.length === 0 ? (
                <Card>
                  <EmptyState icon={ListChecksIcon} title="No quiz topics yet">
                    The question bank has not been loaded on this server.
                  </EmptyState>
                </Card>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2" data-testid="topic-grid">
                  {mine.map(card)}
                </div>
              )}
            </div>
            <div className="min-w-0 space-y-4 lg:sticky lg:top-20">
              <div ref={setupColumn}>
                {mine.length > 0 ? (
                  <SetupPanel track={track} topics={mine} setup={setup} update={update} />
                ) : (
                  topics.isPending && <Skeleton className="h-96 w-full rounded-lg" />
                )}
              </div>
            </div>
          </div>
        </PageTabPanel>
        {track === 'software' && (
          <PageTabPanel value="problems" keepMounted={problemsSeen} className="mt-5">
            <ProblemsView />
          </PageTabPanel>
        )}
        {track === 'quant' && (
          <PageTabPanel value="games" className="mt-5">
            <MinigameLobby />
          </PageTabPanel>
        )}
        <PageTabPanel value="history" className="mt-5">
          <HistoryList track={track} topics={topics.data ?? []} pending={topics.isPending} />
        </PageTabPanel>
      </PageTabs>
      {showBar && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 px-4 pt-2 pb-[calc(0.5rem_+_env(safe-area-inset-bottom))] backdrop-blur-sm lg:hidden">
          <div className="mx-auto flex max-w-6xl items-center gap-3">
            <span className="min-w-0 flex-1 truncate text-sm">
              <span className="font-medium">{plural(selected.length, 'topic')}</span> selected
            </span>
            <Button
              variant="primary"
              size="lg"
              onClick={() =>
                document
                  .getElementById('setup-heading')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }
            >
              Choose mode
            </Button>
          </div>
        </div>
      )}
      <p className="sr-only" aria-live="polite">
        {selected.length ? `${plural(selected.length, 'topic')} selected` : ''}
      </p>
    </div>
  );
}
