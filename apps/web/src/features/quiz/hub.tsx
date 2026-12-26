'use client';
import {
  LOCAL_RUN_DAYS_SHOWN,
  PADS_LIST_MAX,
  type QuizTopicStats,
  type Track,
} from '@ipp/contracts';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRightIcon,
  CheckIcon,
  LibraryIcon,
  ListChecksIcon,
  MessagesSquareIcon,
  PlayIcon,
  TimerIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { PageHeader } from '@/components/page-header';
import { PageTabPanel, PageTabs, usePageView } from '@/components/page-tabs';
import {
  EmptyState,
  ErrorState,
  InlineError,
  LoadErrorLine,
  useRetryCountdown,
} from '@/components/states';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { Switch } from '@/components/ui/switch';
import { DeletePadDialog } from '@/features/delete-pad/delete-pad-dialog';
import type { DeleteTarget } from '@/features/delete-pad/logic';
import { soloHistory, soloRows } from '@/features/interviews/logic';
import { ActiveRows, SoloHistory } from '@/features/interviews/pad-lists';
import { MinigameLobby } from '@/features/minigames/shell/lobby';
import { api } from '@/lib/api';
import { formatPercent, plural } from '@/lib/format';
import { useOnScreen } from '@/lib/layout-hooks';
import { usePageTitle } from '@/lib/page-title';
import { hasNothingToShow, isOpening, qk } from '@/lib/queries';
import { useSearchText } from '@/lib/search-text';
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
import { ContinueQuiz, QuizHistory, useQuizHistory } from './history';
import {
  interviewTopics,
  LEGACY_SETUP_STORAGE_KEY,
  MODE_LABEL,
  matchingCount,
  modeHint,
  PACE_OPTIONS,
  parseSetup,
  QUIZ_COUNTS,
  type QuizSetup,
  SETUP_MODES,
  setupMinutes,
  setupRequest,
  setupStorageKey,
  setupSummary,
  TIMED_PRESET,
} from './logic';
import { ProblemsView } from './problems-view';
import { isSearch, QuestionSearchBox, QuestionSearchResults } from './question-search';
import { ReviewQueue } from './review-queue';
import { useStartAttempt } from './start';
import { TopicProgress } from './topic-progress';
import { WeakestAreas } from './weakest-areas';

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
        <TopicProgress t={t} accuracy className="mt-4" />
      </button>
      <Link
        href={bankHref(t.slug)}
        aria-label={`Browse ${t.title} questions`}
        className="flex items-center gap-1.5 rounded-b-lg border-t border-border px-4 py-2 text-sm font-medium text-accent-text transition-colors hover:bg-surface-2 focus-visible:outline-offset-[-2px] max-sm:py-3"
      >
        <LibraryIcon className="size-3.5" />
        Browse all {plural(t.questionCount, 'question')}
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
  const matching = matchingCount(chosen, difficulty);
  const interview = interviewTopics(chosen);
  const minutes = setupMinutes(matching, setup);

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
          <p className="text-xs text-fg-muted">{modeHint(mode)}</p>
        </div>
        {mode === 'exam' && (
          <div className="space-y-1.5">
            <Label>Time limit</Label>
            <Segmented
              aria-label="Time limit"
              className={cn('flex w-full', TOUCH_SEGMENTS)}
              value={setup.pace}
              onValueChange={(pace) => update({ pace })}
              options={PACE_OPTIONS}
            />
            <p className="text-xs text-fg-muted">
              For each question. At zero the exam ends, and it cannot be paused.
            </p>
          </div>
        )}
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
            disabled={matching === 0 || isOpening(start) || wait > 0}
            onClick={() => start.mutate(setupRequest(setup))}
          >
            {isOpening(start) ? <Spinner /> : <PlayIcon />}
            {wait > 0 ? `Try again in ${wait}s` : 'Start quiz'}
          </Button>
          <p className="mt-2 text-center text-xs text-fg-muted" data-testid="setup-summary">
            {selected.length === 0
              ? 'Select one or more topics first.'
              : `${chosen.map((t) => t.title).join(', ')} · ${setupSummary(matching, setup)}${minutes ? ` · ${minutes} min` : ''}`}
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
      </div>
    </section>
  );
}

/** A set in the format of an assessment, ready to start. */
function TimedPreset() {
  const start = useStartAttempt();
  const wait = useRetryCountdown(start.error);
  const { count, minutesPerQuestion } = TIMED_PRESET;
  return (
    <Card aria-labelledby="timed-preset-heading" className="p-4" data-testid="timed-preset">
      <h2 id="timed-preset-heading" className="text-sm font-semibold">
        Timed probability set
      </h2>
      <p className="mt-0.5 text-sm text-fg-muted">
        {count} numeric questions in {count * minutesPerQuestion} minutes, with the answers at the
        end.
      </p>
      <Button
        className="mt-3 w-full max-sm:h-10"
        disabled={isOpening(start) || wait > 0}
        onClick={() => start.mutate(TIMED_PRESET)}
      >
        {isOpening(start) ? <Spinner /> : <TimerIcon />}
        {wait > 0 ? `Try again in ${wait}s` : 'Start the clock'}
      </Button>
      <InlineError error={start.error} className="mt-3" />
    </Card>
  );
}

/** Not `q`: the address of the other Practice views is the same page's. */
const SEARCH_PARAM = 'search';

const VIEW_TITLE: Record<PracticeView, string | null> = {
  start: null,
  problems: 'Problems',
  games: 'Games',
  history: 'Practice history',
};

export function QuizHub({ track }: { track: Track }) {
  const views: readonly [PracticeView, ...PracticeView[]] = PRACTICE_VIEWS[track];
  const [view, setView] = usePageView(views);
  usePageTitle(VIEW_TITLE[view]);
  const [problemsSeen, setProblemsSeen] = useState(view === 'problems');
  if (view === 'problems' && !problemsSeen) setProblemsSeen(true);
  const topics = useQuery({ queryKey: qk.quizTopics, queryFn: api.quizTopics });
  const quizzes = useQuizHistory(track);
  const pads = useQuery({ queryKey: qk.pads, queryFn: api.pads, enabled: track === 'software' });
  const solo = useMemo(() => soloRows(pads.data ?? []), [pads.data]);
  const editorDays = useQuery({
    queryKey: qk.localRunDays,
    queryFn: api.localRunDays,
    enabled: track === 'software',
    // The list waits for it, and can do without it.
    retry: false,
  });
  const onOwn = useMemo(
    () => soloHistory(solo.ended, editorDays.data ?? []),
    [solo.ended, editorDays.data],
  );
  const [padToDelete, setPadToDelete] = useState<DeleteTarget | null>(null);
  const params = useSearchParams();
  const router = useRouter();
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
  const elsewhere = misplacedTopic(params.get('topic'), topics.data ?? [], track);
  useEffect(() => {
    if (elsewhere)
      router.replace(`${tabHref(elsewhere, 'practice')}${window.location.search}`, {
        scroll: false,
      });
  }, [elsewhere, router]);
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
  const quizCount = quizzes.data?.pages[0]?.inTrack;
  const historyCount =
    quizCount !== undefined && (track === 'quant' || (pads.data && !editorDays.isPending))
      ? quizCount + onOwn.length
      : null;
  const card = (t: QuizTopicStats) => (
    <TopicCard
      key={t.slug}
      t={t}
      selected={selected.includes(t.slug)}
      onToggle={() => toggle(t.slug)}
    />
  );
  const search = useSearchText(SEARCH_PARAM);
  const searching = isSearch(search.settled);
  const setupColumn = useRef<HTMLDivElement>(null);
  const setupOnScreen = useOnScreen(setupColumn);
  const showBar = view === 'start' && selected.length > 0 && !setupOnScreen;

  return (
    <div
      className={cn(
        'mx-auto max-w-6xl px-4 pt-8 sm:px-6 lg:pb-8',
        view === 'history' || view === 'games'
          ? 'pb-[calc(2rem_+_env(safe-area-inset-bottom))]'
          : 'pb-[calc(6rem_+_env(safe-area-inset-bottom))]',
      )}
    >
      <PageHeader
        title="Practice"
        stats={
          mine.length > 0
            ? [
                { label: 'Answered', value: totals.answered },
                { label: 'Accuracy', value: formatPercent(totals.accuracy) },
              ]
            : null
        }
      />

      {track === 'software' && <ActiveRows rows={solo.active} onDelete={setPadToDelete} />}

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
          { value: 'history', label: 'History', count: historyCount },
        ]}
      >
        <PageTabPanel value="start" keepMounted className="mt-5">
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="min-w-0 space-y-3">
              {mine.length > 0 && (
                <QuestionSearchBox value={search.text} onChange={search.setText} />
              )}
              {!searching && (
                <>
                  <ContinueQuiz track={track} topics={mine} />
                  <ReviewQueue track={track} topics={mine} />
                  <WeakestAreas track={track} />
                  <h2 className="sr-only">Topics</h2>
                </>
              )}
              {topics.isPending || elsewhere ? (
                <TopicGridSkeleton />
              ) : hasNothingToShow(topics) ? (
                <Card>
                  <ErrorState error={topics.error} onRetry={() => topics.refetch()} />
                </Card>
              ) : mine.length === 0 ? (
                <Card>
                  <EmptyState icon={ListChecksIcon} title="No quiz topics yet">
                    The question bank has not been loaded on this server.
                  </EmptyState>
                </Card>
              ) : searching ? (
                <QuestionSearchResults
                  track={track}
                  q={search.settled}
                  onClear={() => search.setText('')}
                />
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
              {TIMED_PRESET.topics.every((slug) => mine.some((t) => t.slug === slug)) &&
                track === 'quant' && <TimedPreset />}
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
        <PageTabPanel value="history" className="mt-5 space-y-6">
          {track === 'software' &&
            (hasNothingToShow(pads) ? (
              <Card>
                <ErrorState error={pads.error} onRetry={() => pads.refetch()} compact />
              </Card>
            ) : pads.isPending || editorDays.isPending ? (
              <div role="status" aria-busy="true" aria-label="Loading your problems">
                <Skeleton className="h-40 w-full" />
              </div>
            ) : (
              <SoloHistory
                rows={onOwn}
                truncated={
                  solo.ended.length >= PADS_LIST_MAX ||
                  (editorDays.data?.length ?? 0) >= LOCAL_RUN_DAYS_SHOWN
                }
                onDelete={setPadToDelete}
                note={
                  hasNothingToShow(editorDays) && (
                    <LoadErrorLine onRetry={() => editorDays.refetch()} className="m-3">
                      Could not load the runs from your editor.
                    </LoadErrorLine>
                  )
                }
              />
            ))}
          <QuizHistory track={track} topics={mine} />
        </PageTabPanel>
      </PageTabs>
      <DeletePadDialog target={padToDelete} onClose={() => setPadToDelete(null)} />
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
