'use client';
import type { AnswerFeedback, QuizBankItem, QuizBankQuestion, QuizResponse } from '@ipp/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  LayoutGridIcon,
  ListChecksIcon,
  ListIcon,
  PlayIcon,
  RotateCcwIcon,
  SearchXIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackLink, NAV_LINK } from '@/components/back-link';
import { MathMarkdown } from '@/components/math-markdown';
import { RelativeTime } from '@/components/relative-time';
import { EmptyState, ErrorState, InlineError, useRetryCountdown } from '@/components/states';
import { StatusIcon } from '@/components/status-icon';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { AiKeyPrompt } from '@/features/ai-key/ai-key-prompt';
import { Note } from '@/features/marks/note';
import { StarButton } from '@/features/marks/star-button';
import { useMarks } from '@/features/marks/use-marks';
import { ApiRequestError, api, retryLabel } from '@/lib/api';
import { humanize, plural } from '@/lib/format';
import { usePageTitle } from '@/lib/page-title';
import { hasNothingToShow, qk, useAiKey, useMe } from '@/lib/queries';
import { useSearchText } from '@/lib/search-text';
import { practiceHref, topicsOf, trackForTopic } from '@/lib/track';
import { useTrack } from '@/lib/track-hooks';
import { cn } from '@/lib/utils';
import { isTyping } from './attempt';
import { BankToolbar, isPlainClick, ProgressBar, SubtopicGrid, SubtopicPanel } from './bank-browse';
import {
  type BankFilters,
  bankHref,
  bankSearch,
  bankWithFeedback,
  companyOptions,
  DEFAULT_FILTERS,
  entryQuestion,
  filterItems,
  itemWithFeedback,
  neighbours,
  nextToPractise,
  normalizeQuery,
  parseFilters,
  SEARCH_PARAM,
  STATUS_LABEL,
  statusCounts,
  subtopicNeighbours,
  summariseSubtopics,
} from './bank-logic';
import { bankDrafts, type DraftStore } from './drafts';
import {
  type Draft,
  draftForKey,
  draftFromResponse,
  emptyDraft,
  isUnsendable,
  toResponse,
} from './logic';
import {
  ACTION_BAR,
  AnswerInput,
  FeedbackPanel,
  PHONE_FIT,
  QuestionCode,
  QuestionHeader,
  revealOnNarrow,
  takesEnter,
  typesNumber,
} from './question';

interface Local {
  draft?: Draft;
  feedback?: AnswerFeedback;
  retry?: boolean;
}

const SIDE_BY_SIDE = '(min-width: 1024px)';

function OverviewSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading questions" className="mt-6">
      <Skeleton className="h-8 w-full max-w-2xl" />
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 9 }, (_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: placeholders
          <Skeleton key={i} className="h-[5.5rem] w-full" />
        ))}
      </div>
    </div>
  );
}

function PaneSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading questions"
      className="mt-4 grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)]"
    >
      <div className="space-y-2">
        <Skeleton className="h-12 w-full" />
        {Array.from({ length: 6 }, (_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: placeholders
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
      <div className="hidden space-y-3 lg:block">
        <Skeleton className="h-3 w-48" />
        <Skeleton className="h-6 w-full" />
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="mt-6 h-14 w-full" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
      </div>
    </div>
  );
}

export function QuestionBank({ topic }: { topic: string }) {
  const router = useRouter();
  const qc = useQueryClient();
  const params = useSearchParams();
  const search = useSearchText(SEARCH_PARAM);
  const query = search.text;
  const { difficulty, type, company, status, starred } = parseFilters(params);
  const filters = { difficulty, type, company, status, starred, q: query.trim() };
  const selected = params.get('question');
  const subtopicParam = params.get('subtopic');
  const bank = useQuery({ queryKey: qk.quizBank(topic), queryFn: () => api.quizBank(topic) });
  const topics = useQuery({ queryKey: qk.quizTopics, queryFn: api.quizTopics, staleTime: 60_000 });
  const current = useTrack();
  const here = topics.data?.find((t) => t.slug === topic);
  usePageTitle(here && `${here.title} questions`);
  const track = here ? trackForTopic(here, current) : current;
  const pickable = useMemo(() => topicsOf(topics.data ?? [], track), [topics.data, track]);
  const [keep, setKeep] = useState<Set<string>>(() => new Set(selected ? [selected] : []));
  const [session, setSession] = useState<Record<string, Local>>({});
  const me = useMe();
  const kept = useMemo(() => bankDrafts(me.data?.id), [me.data?.id]);

  const marks = useMarks('question');
  // Without them there is no telling which questions these are.
  const only = starred ? marks.starred : undefined;
  const pending = bank.isPending || (starred && marks.query.isLoading);

  const items = bank.data?.items ?? [];
  const list = useMemo(
    () => filterItems(items, { difficulty, type, company, status, q: query }, keep, only),
    [items, difficulty, type, company, status, keep, query, only],
  );
  const counts = useMemo(
    () =>
      statusCounts(
        filterItems(items, { difficulty, type, company, status: 'all', q: query }, undefined, only),
      ),
    [items, difficulty, type, company, query, only],
  );
  const starredCount = useMemo(
    () =>
      filterItems(items, { difficulty, type, company, status, q: query }, undefined, marks.starred)
        .length,
    [items, difficulty, type, company, status, query, marks.starred],
  );
  const overall = useMemo(() => statusCounts(items), [items]);
  const companies = useMemo(() => companyOptions(items, company), [items, company]);
  const summaries = useMemo(() => summariseSubtopics(items, list), [items, list]);
  const item = selected ? items.find((i) => i.question.id === selected) : undefined;
  const nav = neighbours(list, selected);

  // Where the page is. An open question decides the subtopic; otherwise the URL may name one.
  const subtopic = item
    ? item.question.subtopic
    : !selected && subtopicParam && items.some((i) => i.question.subtopic === subtopicParam)
      ? subtopicParam
      : null;
  const view = item ? 'question' : subtopic ? 'subtopic' : 'overview';
  const inSubtopic = useMemo(
    () => (subtopic === null ? [] : items.filter((i) => i.question.subtopic === subtopic)),
    [items, subtopic],
  );
  const listed = summaries.find((s) => s.subtopic === subtopic)?.items ?? [];
  const around = subtopicNeighbours(summaries, subtopic);
  const [lastOpened, setLastOpened] = useState<string | null>(null);
  if (subtopic !== null && subtopic !== lastOpened) setLastOpened(subtopic);
  if (!selected && subtopic === null && keep.size > 0) setKeep(new Set());

  const { write } = search;
  const navigate = useCallback(
    (
      next: {
        filters?: Omit<BankFilters, 'q'>;
        q?: string;
        question?: string | null;
        subtopic?: string | null;
      },
      mode: 'push' | 'replace',
    ) => {
      // The place being left keeps its own search, for Back.
      if (mode === 'push') write(query);
      const q = (next.q ?? query).trim();
      const address = bankSearch(
        { ...(next.filters ?? { difficulty, type, company, status, starred }), q },
        next.question === undefined ? selected : next.question,
        next.subtopic === undefined ? subtopicParam : next.subtopic,
      );
      const url = `${window.location.pathname}${address}`;
      if (mode === 'push') window.history.pushState(null, '', url);
      else window.history.replaceState(null, '', url);
      write(q);
    },
    [difficulty, type, company, status, starred, selected, subtopicParam, query, write],
  );
  const setFilters = ({ q, ...patch }: Partial<BankFilters>) => {
    setKeep(new Set(selected ? [selected] : []));
    navigate({ filters: { difficulty, type, company, status, starred, ...patch }, q }, 'replace');
  };
  const searchFor = (text: string) => {
    search.setText(text);
    if (normalizeQuery(text) === normalizeQuery(query)) return;
    if (view !== 'overview' && normalizeQuery(text))
      navigate({ q: text, question: null, subtopic: null }, 'push');
    else setKeep(new Set(selected ? [selected] : []));
  };
  const narrowed =
    difficulty !== 'all' ||
    type !== 'all' ||
    company !== 'all' ||
    status !== 'all' ||
    only !== undefined ||
    normalizeQuery(query) !== '';
  const clear = narrowed
    ? () => {
        search.setText('');
        setFilters(DEFAULT_FILTERS);
      }
    : undefined;

  const [focusId, setFocusId] = useState<string | null>(null);
  const open = (id: string, mode: 'push' | 'replace') => {
    setKeep((k) => (k.has(id) ? k : new Set([...k, id])));
    setFocusId(id);
    navigate({ question: id }, mode);
  };
  const enterSubtopic = (name: string) => {
    const first = entryQuestion(summaries.find((s) => s.subtopic === name)?.items ?? []);
    if (first && window.matchMedia(SIDE_BY_SIDE).matches) open(first, 'push');
    else navigate({ question: null, subtopic: name }, 'push');
  };
  const toOverview = () => navigate({ question: null, subtopic: null }, 'push');

  const pane = useRef<HTMLElement>(null);
  const place = `${view}:${selected ?? subtopic ?? ''}`;
  const placed = useRef<string | null>(null);
  useEffect(() => {
    const moved = placed.current !== null && placed.current !== place;
    placed.current = place;
    if (!moved || place.startsWith('overview:')) return;
    window.scrollTo({ top: 0 });
    pane.current?.scrollTo({ top: 0 });
  }, [place]);

  const onAnswered = useCallback(
    (questionId: string, response: QuizResponse, feedback: AnswerFeedback) => {
      const at = new Date().toISOString();
      setKeep((k) => new Set([...k, questionId]));
      setSession((s) => ({ ...s, [questionId]: { ...s[questionId], feedback, retry: false } }));
      qc.setQueryData(qk.quizBank(topic), (old: typeof bank.data) =>
        old ? bankWithFeedback(old, feedback, at) : old,
      );
      qc.setQueryData(qk.quizBankQuestion(questionId), (old: QuizBankQuestion | undefined) =>
        old ? { ...itemWithFeedback(old, feedback, at), response, feedback } : old,
      );
      void qc.invalidateQueries({ queryKey: qk.quizTopics });
    },
    [qc, topic],
  );

  const title = bank.data?.topic.title ?? humanize(topic);
  const loaded = bank.isSuccess && !pending && items.length > 0;
  const missing = loaded && Boolean(selected) && !item;
  // Beside-the-list layout: the list and the question each scroll, the page itself does not.
  const split = pending ? Boolean(selected || subtopicParam) : loaded && view !== 'overview';
  const firstOpen = nextToPractise(list, null);

  return (
    <div
      className={cn(
        'mx-auto max-w-6xl px-4 pt-6 pb-16 sm:px-6 max-sm:pt-3',
        split && 'lg:flex lg:h-[calc(100dvh-3.25rem-1px)] lg:flex-col lg:pt-4 lg:pb-0',
        view === 'question' && loaded && 'max-lg:pb-0',
        PHONE_FIT,
      )}
    >
      <div className="flex min-h-7 shrink-0 items-center gap-3">
        {loaded && view !== 'overview' ? (
          <>
            <BackLink
              as="a"
              href={bankHref(topic, filters)}
              onClick={(e) => {
                if (!isPlainClick(e)) return;
                e.preventDefault();
                toOverview();
              }}
              className={cn('shrink-0', view === 'question' && 'hidden lg:inline-flex')}
            >
              All subtopics
            </BackLink>
            {view === 'question' && subtopic !== null && (
              <a
                href={bankHref(topic, filters, null, subtopic)}
                onClick={(e) => {
                  if (!isPlainClick(e)) return;
                  e.preventDefault();
                  navigate({ question: null, subtopic }, 'replace');
                }}
                className={cn(NAV_LINK, 'lg:hidden')}
              >
                <ListIcon className="size-3.5 shrink-0" />
                <span className="truncate">{subtopic}</span>
              </a>
            )}
            <h1 className="truncate border-l border-border-strong pl-3 text-sm font-medium text-fg max-lg:sr-only">
              {title}
            </h1>
          </>
        ) : (
          <BackLink href={practiceHref(track)}>Practice</BackLink>
        )}
        <span
          className={cn(
            'ml-auto shrink-0 text-xs text-fg-subtle',
            view === 'question' && 'max-sm:hidden',
          )}
        >
          Answers are saved as you go
        </span>
      </div>

      {!split && (
        <header className="mt-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="text-2xs font-medium tracking-wider text-fg-subtle uppercase">
                Question bank
              </p>
              <h1 className="mt-1 text-xl font-semibold tracking-tight">{title}</h1>
              <p className="mt-1 max-w-xl text-sm text-fg-muted">
                Pick a subtopic and answer its questions right away. Come back to the ones you
                missed any time.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
              {pickable.length > 1 && (
                <Select
                  value={topic}
                  onValueChange={(t) => router.push(bankHref(t, { ...filters, status: 'all' }))}
                >
                  <SelectTrigger
                    className="max-sm:h-10 max-sm:w-auto max-sm:min-w-32 max-sm:flex-1 sm:w-48"
                    aria-label="Topic"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {pickable.map((t) => (
                      <SelectItem key={t.slug} value={t.slug}>
                        {t.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              <Button asChild size="md" className="max-sm:h-10">
                <Link href={practiceHref(track, { topic })}>
                  <PlayIcon /> Take a quiz instead
                </Link>
              </Button>
            </div>
          </div>
          {bank.data && overall.total > 0 && (
            <div className="mt-4 max-w-xl">
              <ProgressBar counts={overall} />
              <p className="mt-1.5 text-xs text-fg-muted tabular" data-testid="bank-progress">
                {overall.correct} correct · {overall.missed} to revisit · {overall.new} not answered
                yet, of {plural(overall.total, 'question')}
              </p>
            </div>
          )}
        </header>
      )}

      {pending ? (
        split ? (
          <PaneSkeleton />
        ) : (
          <OverviewSkeleton />
        )
      ) : hasNothingToShow(bank) ? (
        <div className="mt-6 rounded-lg border border-border bg-surface">
          <ErrorState
            error={bank.error}
            title={
              bank.error instanceof ApiRequestError && bank.error.isNotFound
                ? 'This topic does not exist'
                : undefined
            }
            onRetry={
              bank.error instanceof ApiRequestError && bank.error.isNotFound
                ? undefined
                : () => bank.refetch()
            }
          />
        </div>
      ) : items.length === 0 ? (
        <div className="mt-6 rounded-lg border border-border bg-surface">
          <EmptyState icon={ListChecksIcon} title="No questions in this topic yet">
            The question bank has not been loaded for this topic.
          </EmptyState>
        </div>
      ) : missing ? (
        <div className="mt-6 rounded-lg border border-border bg-surface">
          <EmptyState
            icon={SearchXIcon}
            title="This question is not in the bank"
            action={
              <Button size="sm" onClick={toOverview}>
                <LayoutGridIcon /> Show all subtopics
              </Button>
            }
          >
            It may have been removed or belong to another topic.
          </EmptyState>
        </div>
      ) : (
        <>
          <BankToolbar
            className={cn(
              'shrink-0',
              split ? 'mt-3' : 'mt-6',
              view === 'question' && 'hidden lg:flex',
            )}
            filters={filters}
            query={query}
            counts={counts}
            companies={companies}
            starredCount={marks.starred && starredCount}
            onChange={setFilters}
            onQuery={searchFor}
            onSubmit={
              view === 'overview'
                ? () => {
                    const first = entryQuestion(list);
                    if (first && normalizeQuery(query)) open(first, 'push');
                  }
                : undefined
            }
            onClear={clear}
          />
          {view === 'overview' || subtopic === null ? (
            list.length === 0 ? (
              <div className="mt-4 rounded-lg border border-border bg-surface">
                <EmptyState
                  icon={SearchXIcon}
                  title="No questions match"
                  action={
                    clear && (
                      <Button size="sm" onClick={clear}>
                        Clear filters
                      </Button>
                    )
                  }
                >
                  {only?.size === 0
                    ? 'Star a question to keep it here.'
                    : normalizeQuery(query)
                      ? 'Try other words, or clear the search and filters.'
                      : status === 'missed'
                        ? 'Nothing to revisit with these filters.'
                        : status === 'new'
                          ? 'You have answered every question that matches.'
                          : 'Try a different difficulty or question type.'}
                </EmptyState>
              </div>
            ) : (
              <>
                <div className="mt-5 mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                  <p className="text-sm text-fg-muted tabular" data-testid="bank-summary">
                    {plural(summaries.length, 'subtopic')} · {plural(list.length, 'question')}
                    {narrowed && (list.length === 1 ? ' matches' : ' match')}
                  </p>
                  {firstOpen && (
                    <Button
                      variant="primary"
                      className="max-sm:h-10 max-sm:w-full"
                      onClick={() => open(firstOpen, 'push')}
                    >
                      Start with the first open question <ArrowRightIcon />
                    </Button>
                  )}
                </div>
                <SubtopicGrid
                  topic={topic}
                  filters={filters}
                  summaries={summaries}
                  narrowed={narrowed}
                  lastOpened={lastOpened}
                  onEnter={enterSubtopic}
                />
              </>
            )
          ) : (
            <div className="mt-4 grid items-start gap-6 lg:min-h-0 lg:flex-1 lg:grid-cols-[340px_minmax(0,1fr)] lg:items-stretch">
              <aside
                aria-label="Questions"
                className={cn(
                  'flex min-w-0 flex-col lg:min-h-0 lg:pb-4',
                  view === 'question' && 'hidden lg:flex',
                )}
              >
                <SubtopicPanel
                  topic={topic}
                  filters={filters}
                  subtopic={subtopic}
                  items={listed}
                  overall={statusCounts(inSubtopic)}
                  index={around.index}
                  count={summaries.length}
                  prev={around.prev?.subtopic ?? null}
                  next={around.next?.subtopic ?? null}
                  selected={selected}
                  onOpen={(id) => open(id, 'push')}
                  onSubtopic={enterSubtopic}
                  onClear={clear}
                />
              </aside>
              <section
                ref={pane}
                aria-label="Question"
                className={cn(
                  'stable-gutter min-w-0 lg:-mx-1 lg:min-h-0 lg:overflow-y-auto lg:px-1',
                  view === 'subtopic' && 'hidden lg:block',
                )}
              >
                {item ? (
                  <QuestionPane
                    key={item.question.id}
                    item={item}
                    position={nav.index}
                    total={list.length}
                    prev={nav.prev}
                    next={nav.next}
                    practise={nextToPractise(list, selected)}
                    local={session[item.question.id] ?? {}}
                    setLocal={(patch) =>
                      setSession((s) => ({
                        ...s,
                        [item.question.id]: { ...s[item.question.id], ...patch },
                      }))
                    }
                    kept={kept}
                    focus={focusId === item.question.id}
                    onGo={(id) => open(id, 'replace')}
                    onAnswered={onAnswered}
                  />
                ) : (
                  <div className="rounded-lg border border-dashed border-border-strong">
                    <EmptyState
                      icon={ListChecksIcon}
                      title="Pick a question"
                      action={
                        entryQuestion(listed) && (
                          <Button
                            variant="primary"
                            onClick={() => {
                              const id = entryQuestion(listed);
                              if (id) open(id, 'push');
                            }}
                          >
                            Start this subtopic <ArrowRightIcon />
                          </Button>
                        )
                      }
                    >
                      Choose any question on the left. You get the answer and the explanation as
                      soon as you respond, and you can move on with <Kbd keys="J" /> and{' '}
                      <Kbd keys="K" />.
                    </EmptyState>
                  </div>
                )}
              </section>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function QuestionPane({
  item,
  position,
  total,
  prev,
  next,
  practise,
  local,
  setLocal,
  kept,
  focus,
  onGo,
  onAnswered,
}: {
  item: QuizBankItem;
  position: number;
  total: number;
  prev: string | null;
  next: string | null;
  practise: string | null;
  local: Local;
  setLocal: (patch: Local) => void;
  kept: DraftStore;
  focus: boolean;
  onGo: (id: string) => void;
  onAnswered: (questionId: string, response: QuizResponse, feedback: AnswerFeedback) => void;
}) {
  const q = item.question;
  const qc = useQueryClient();
  const aiKey = useAiKey();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const [grading, setGrading] = useState<number | null>(null);
  const detail = useQuery({
    queryKey: qk.quizBankQuestion(q.id),
    queryFn: () => api.quizBankQuestion(q.id),
  });
  const waitingForPrior =
    item.status !== 'unanswered' && detail.isPending && !local.feedback && !local.retry;

  // What a draft would replace; undefined until that is known.
  const recorded = detail.data
    ? detail.data.response
    : item.status === 'unanswered'
      ? null
      : undefined;
  const untouched = !local.draft && !local.feedback && local.retry === undefined;
  const restored = useMemo(
    () => (untouched && recorded !== undefined ? kept.load(q, recorded) : null),
    [untouched, recorded, kept, q],
  );
  // An unsent draft on a question answered before was a second go at it.
  const retry = local.retry || Boolean(restored && recorded);

  const prior = retry ? undefined : detail.data;
  const feedback = local.feedback ?? prior?.feedback ?? undefined;
  const draft =
    local.draft ??
    restored ??
    (prior?.response ? draftFromResponse(q, prior.response) : emptyDraft(q));
  const locked = Boolean(feedback);
  const settled = Boolean(feedback && !feedback.needsSelfGrade);
  const response = toResponse(draft);
  // A typed number that cannot be sent: Submit explains why instead of sending it.
  const unsendable = isUnsendable(draft);

  useEffect(() => {
    for (const id of [next, prev])
      if (id)
        void qc.prefetchQuery({
          queryKey: qk.quizBankQuestion(id),
          queryFn: () => api.quizBankQuestion(id),
          staleTime: 30_000,
        });
  }, [qc, next, prev]);

  const submit = useMutation({
    mutationFn: (r: QuizResponse) => api.answerQuestion(q.id, r),
    onSuccess: (fb, r) => {
      if (q.type === 'short') void qc.invalidateQueries({ queryKey: qk.aiKey });
      kept.drop(q.id);
      onAnswered(q.id, r, fb);
      setGrading(null);
      requestAnimationFrame(() => revealOnNarrow(feedbackRef.current));
    },
    onError: () => setGrading(null),
  });
  const wait = useRetryCountdown(submit.error);

  const go = (id: string | null) => {
    if (id) onGo(id);
  };
  useEffect(() => {
    if (focus) headingRef.current?.focus({ preventScroll: true });
  }, [focus]);
  const setDraft = (d: Draft) => {
    setLocal({ draft: d, retry: retry || undefined });
    if (recorded !== undefined) kept.save(q, d, recorded);
  };
  const again = () => {
    submit.reset();
    setLocal({ retry: true, feedback: undefined, draft: emptyDraft(q) });
  };
  const forward = next ?? practise;

  const primary = () => {
    if (submit.isPending || wait > 0 || waitingForPrior) return;
    if (settled) return go(forward);
    if (locked) return;
    if (response) {
      // A restored draft is this visit's answer from here on.
      if (!local.draft) setLocal({ draft });
      submit.mutate(response);
    } else if (unsendable && draft.type === 'numeric') setDraft({ ...draft, checked: true });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey) return;
      if (document.querySelector('[role="dialog"], [role="listbox"]')) return;
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        primary();
        return;
      }
      if (isTyping(e.target) || e.metaKey || e.ctrlKey) return;
      const target = e.target as HTMLElement | null;
      if (e.key === 'Enter') {
        if (takesEnter(target)) return;
        e.preventDefault();
        primary();
        return;
      }
      if (
        target?.getAttribute('role') === 'radio' &&
        target.closest('[data-radix-collection-item]') &&
        e.key.startsWith('Arrow')
      )
        return;
      if (e.key === 'ArrowRight' || e.key === 'j' || e.key === 'ArrowLeft' || e.key === 'k') {
        e.preventDefault();
        go(e.key === 'ArrowRight' || e.key === 'j' ? next : prev);
        return;
      }
      if (locked && e.key === 'r' && !submit.isPending) {
        e.preventDefault();
        again();
        return;
      }
      if (locked || waitingForPrior || typesNumber(q, e.key)) return;
      const d = draftForKey(q, draft, e.key);
      if (d) {
        e.preventDefault();
        setDraft(d);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  let primaryLabel = 'Submit answer';
  if (settled) primaryLabel = next ? 'Next question' : practise ? 'Next open question' : 'All done';
  else if (locked) primaryLabel = 'Grade to continue';
  const primaryHeld = submit.isPending || wait > 0;
  const primaryDisabled =
    primaryHeld || waitingForPrior || (settled ? !forward : locked || (!response && !unsendable));

  return (
    <article aria-labelledby={`bank-q-${q.id}`}>
      <div className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 max-sm:gap-1 max-sm:px-1.5 max-sm:py-1">
        <Button
          variant="ghost"
          size="icon-sm"
          className="max-sm:size-9"
          onClick={() => go(prev)}
          disabled={!prev}
          aria-label="Previous question"
        >
          <ChevronLeftIcon />
        </Button>
        <span className="text-sm text-fg-muted tabular" data-testid="bank-counter">
          {position >= 0 ? `Question ${position + 1} of ${total}` : 'Question'}
        </span>
        <Button
          variant="ghost"
          size="icon-sm"
          className="max-sm:size-9"
          onClick={() => go(next)}
          disabled={!next}
          aria-label="Next question"
        >
          <ChevronRightIcon />
        </Button>
        <span
          className="ml-auto inline-flex items-center gap-1.5 text-xs text-fg-muted max-sm:pr-1.5 max-sm:text-right"
          data-testid="bank-status"
        >
          <StatusIcon status={item.status} className="size-3.5" />
          {STATUS_LABEL[item.status]}
          {item.answeredAt && item.status !== 'unanswered' && (
            <span className="hidden text-fg-subtle sm:inline">
              · <RelativeTime iso={item.answeredAt} />
            </span>
          )}
        </span>
        <StarButton kind="question" id={q.id} className="max-sm:size-9" />
      </div>

      <div className="mt-5">
        <QuestionHeader q={q} />
        <h2 ref={headingRef} tabIndex={-1} className="sr-only">
          {position >= 0 ? `Question ${position + 1} of ${total}` : 'Question'}
        </h2>
        <div id={`bank-q-${q.id}`} className="mt-2">
          <MathMarkdown className="text-md text-fg">{q.prompt}</MathMarkdown>
        </div>
        {q.code && (
          <div className="mt-4">
            <QuestionCode q={q} />
          </div>
        )}
        <div className="mt-5">
          {waitingForPrior ? (
            <div
              role="status"
              aria-busy="true"
              aria-label="Loading your answer"
              className="space-y-2"
            >
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : hasNothingToShow(detail) &&
            item.status !== 'unanswered' &&
            !local.feedback &&
            !local.retry ? (
            <ErrorState error={detail.error} onRetry={() => detail.refetch()} compact />
          ) : (
            <AnswerInput
              q={q}
              draft={draft}
              setDraft={setDraft}
              feedback={feedback}
              locked={locked}
              onSubmit={primary}
            />
          )}
        </div>
        {q.type === 'short' && !locked && aiKey.data && aiKey.data.state !== 'active' && (
          <AiKeyPrompt
            className="mt-3"
            size="sm"
            testId="quiz-key-prompt"
            quiet
            state={aiKey.data.state}
            title={
              aiKey.data.state === 'rejected'
                ? 'Your API key was rejected, so you will grade this answer yourself'
                : 'AI grading runs on your own API key'
            }
          >
            Without one you compare your answer with the reference and grade it yourself.
          </AiKeyPrompt>
        )}

        {feedback && (
          <div ref={feedbackRef} className="mt-5 space-y-2 max-lg:scroll-mb-24">
            {!local.feedback && item.answeredAt && (
              <p className="text-xs text-fg-muted">
                Your previous answer, <RelativeTime iso={item.answeredAt} />.
              </p>
            )}
            <FeedbackPanel
              q={q}
              feedback={feedback}
              grading={grading}
              onSelfGrade={(g) => {
                const r = toResponse(draft);
                if (r?.type !== 'short') return;
                setGrading(g);
                submit.mutate({ ...r, selfGrade: g });
              }}
            />
            <Note kind="question" id={q.id} />
          </div>
        )}

        <InlineError error={submit.error} className="mt-4" />

        <div
          className={cn(
            'mt-6 border-t border-border bg-bg pt-4 lg:sticky lg:bottom-0 lg:z-10 lg:-mx-1 lg:px-1 lg:pb-4',
            ACTION_BAR,
          )}
        >
          <div className="flex flex-wrap items-center gap-2">
            {locked && (
              <Button
                variant="ghost"
                size="sm"
                className="max-sm:h-10 max-sm:px-3"
                onClick={again}
                aria-disabled={submit.isPending}
              >
                <RotateCcwIcon /> Answer again
              </Button>
            )}
            {!locked && next && (
              <Button
                variant="ghost"
                size="sm"
                className="max-sm:h-10 max-sm:px-3"
                onClick={() => go(next)}
              >
                Skip
              </Button>
            )}
            <span className="ml-auto hidden items-center gap-1.5 text-xs text-fg-subtle md:inline-flex pointer-coarse:hidden!">
              <Kbd keys="J" />/<Kbd keys="K" /> move ·{' '}
              {q.type === 'short' || (draft.type === 'output' && draft.kind === 'output') ? (
                <>
                  <Kbd keys="Mod+Enter" /> {settled ? 'next' : 'submit'}
                </>
              ) : (
                <>
                  <Kbd keys="Enter" /> {settled ? 'next' : 'submit'}
                </>
              )}
              {settled && (
                <>
                  {' '}
                  · <Kbd keys="R" /> again
                </>
              )}
            </span>
            <Button
              variant="primary"
              className="ml-auto md:ml-2 max-sm:h-10 max-sm:flex-1"
              onClick={primary}
              pending={submit.isPending && grading === null}
              aria-disabled={primaryHeld}
              disabled={primaryDisabled && !primaryHeld}
              data-testid="bank-primary"
            >
              {wait > 0 ? retryLabel(wait) : primaryLabel}
              {!submit.isPending && wait === 0 && (settled ? Boolean(forward) : true) && (
                <ArrowRightIcon />
              )}
            </Button>
          </div>
          {settled && !next && (
            <p className="mt-3 text-right text-sm text-fg-muted max-sm:mt-2 max-sm:text-center">
              {practise
                ? 'That was the last question in this list.'
                : 'Every question in this list is answered correctly.'}
            </p>
          )}
        </div>
      </div>
    </article>
  );
}
