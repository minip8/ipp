'use client';
import type { AnswerFeedback, PublicQuizQuestion, QuizResponse } from '@ipp/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FlagIcon,
  ListChecksIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { MathMarkdown } from '@/components/math-markdown';
import { ErrorState, InlineError, useRetryCountdown } from '@/components/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Kbd } from '@/components/ui/kbd';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { AiKeyPrompt } from '@/features/ai-key/ai-key-prompt';
import { rejectedTitle } from '@/features/ai-key/logic';
import { DeleteAttemptButton } from '@/features/delete-history/delete-attempt-button';
import { Note } from '@/features/marks/note';
import { StarButton } from '@/features/marks/star-button';
import { ApiRequestError, api, errorMessage } from '@/lib/api';
import { plural } from '@/lib/format';
import { usePageTitle } from '@/lib/page-title';
import { hasNothingToShow, qk, useAiKey, useMe } from '@/lib/queries';
import type { TimedQuizAttempt } from '@/lib/schemas';
import { practiceHref } from '@/lib/track';
import { useTrack } from '@/lib/track-hooks';
import { cn } from '@/lib/utils';
import { DiscussionFlow } from './discussion';
import { attemptDrafts, attemptMarks, forgetAttemptDrafts } from './drafts';
import { ExamClock } from './exam-clock';
import {
  type Draft,
  draftForKey,
  draftFromResponse,
  isEmptyDraft,
  isUnsendable,
  newsIn,
  outcomeOf,
  quizTitle,
  resumeIndex,
  toResponse,
  type UnsavedAnswer,
  unsavedAnswers,
} from './logic';
import { useQuizPlace } from './place';
import { ProgressSegments, type SegState } from './progress';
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
import { QuizResults } from './results';

function AttemptSkeleton() {
  return (
    <div
      role="status"
      className="mx-auto max-w-3xl px-4 py-6 sm:px-6"
      aria-busy="true"
      aria-label="Loading quiz"
    >
      <Skeleton className="h-4 w-24" />
      <div className="mt-5 flex gap-1.5">
        {Array.from({ length: 8 }, (_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: placeholders
          <Skeleton key={i} className="size-7" />
        ))}
      </div>
      <Skeleton className="mt-8 h-3 w-48" />
      <Skeleton className="mt-3 h-6 w-full" />
      <Skeleton className="mt-2 h-6 w-2/3" />
      <div className="mt-6 space-y-2">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
      </div>
    </div>
  );
}

export function QuizAttemptView({ id }: { id: string }) {
  const attempt = useQuery({ queryKey: qk.attempt(id), queryFn: () => api.attempt(id) });
  const bank = useQuery({
    queryKey: qk.quizTopics,
    queryFn: api.quizTopics,
    staleTime: 5 * 60_000,
  });
  usePageTitle(attempt.data && bank.data && quizTitle(attempt.data.topics, bank.data));
  const back = practiceHref(useTrack());
  // Whose drafts to restore, which happens once, when the quiz opens.
  const me = useMe();
  const finished = attempt.data?.status === 'finished';
  useEffect(() => {
    if (finished) forgetAttemptDrafts(id);
  }, [finished, id]);
  if (attempt.isPending || me.isPending) return <AttemptSkeleton />;
  if (hasNothingToShow(attempt)) {
    const notFound = attempt.error instanceof ApiRequestError && attempt.error.isNotFound;
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <ErrorState
          error={attempt.error}
          title={notFound ? 'This quiz does not exist' : undefined}
          onRetry={notFound ? undefined : () => attempt.refetch()}
        />
        <div className="text-center">
          <Button asChild variant="ghost" size="sm">
            <Link href={back}>
              <ArrowLeftIcon /> Back to practice
            </Link>
          </Button>
        </div>
      </div>
    );
  }
  if (attempt.data.status === 'finished') return <QuizResults attempt={attempt.data} />;
  if (attempt.data.mode === 'discussion')
    return <DiscussionFlow key={attempt.data.id} attempt={attempt.data} />;
  return <QuizFlow key={attempt.data.id} attempt={attempt.data} userId={me.data?.id} />;
}

export function isTyping(el: EventTarget | null) {
  if (!(el instanceof HTMLElement)) return false;
  return (
    el.isContentEditable ||
    el.tagName === 'TEXTAREA' ||
    (el.tagName === 'INPUT' && (el as HTMLInputElement).type !== 'checkbox')
  );
}

/** The server has an answer, or an end, that this page does not know of. */
const isBehind = (e: unknown) =>
  e instanceof ApiRequestError && (e.code === 'already_answered' || e.code === 'attempt_finished');

function QuizFlow({ attempt, userId }: { attempt: TimedQuizAttempt; userId: string | undefined }) {
  const qc = useQueryClient();
  const { topicLine, back } = useQuizPlace(attempt);
  const aiKey = useAiKey();
  const exam = attempt.mode === 'exam';
  const qs = attempt.questions;
  const [responses, setResponses] = useState<Record<string, QuizResponse>>(attempt.responses);
  const [feedback, setFeedback] = useState<Record<string, AnswerFeedback>>(() =>
    Object.fromEntries(attempt.feedback.map((f) => [f.questionId, f])),
  );
  const kept = useMemo(() => attemptDrafts(userId, attempt.id), [userId, attempt.id]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() =>
    Object.fromEntries(
      qs.map((q) => {
        const r = attempt.responses[q.id];
        // Practice takes one answer to a question: with one recorded there is nothing left to send.
        const unsent = r && !exam ? null : kept.load(q, r);
        return [q.id, unsent ?? draftFromResponse(q, r)];
      }),
    ),
  );
  const [index, setIndex] = useState(() =>
    resumeIndex(qs, attempt.responses, attempt.feedback, attempt.mode),
  );
  const [confirmOpen, setConfirmOpen] = useState(false);
  const marks = useMemo(() => attemptMarks(userId, attempt.id), [userId, attempt.id]);
  const [marked, setMarked] = useState<ReadonlySet<string>>(
    () => new Set(exam ? marks.load() : []),
  );
  const toggleMark = (id: string) => {
    const next = new Set(marked);
    if (!next.delete(id)) next.add(id);
    setMarked(next);
    marks.save([...next]);
  };
  /** The exam's time is over: nothing can be changed any more, and what is chosen is sent. */
  const [timeUp, setTimeUp] = useState(false);
  const [grading, setGrading] = useState<number | null>(null);
  const mainRef = useRef<HTMLHeadingElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);

  const q = qs[index] as PublicQuizQuestion;
  const draft = drafts[q.id] as Draft;
  const fb = feedback[q.id];
  const settled = !exam && Boolean(fb && !fb.needsSelfGrade);
  const locked = timeUp || (!exam && Boolean(fb));
  const response = toResponse(draft);
  // A typed number that cannot be sent: Submit explains why instead of sending it.
  const unsendable = isUnsendable(draft);
  const unsaved = useMemo(
    () => (exam ? unsavedAnswers(qs, drafts, responses) : []),
    [exam, qs, drafts, responses],
  );
  const savedSame = exam && response !== null && !unsaved.some((u) => u.question.id === q.id);
  /** Left behind on another question, so nothing on screen offers to save them. */
  const leftUnsaved = unsaved.filter((u) => u.question.id !== q.id).length;

  const stateOf = useCallback(
    (qq: PublicQuizQuestion): SegState => {
      if (exam) return responses[qq.id] ? 'answered' : 'empty';
      return outcomeOf(feedback[qq.id]) ?? (responses[qq.id] ? 'answered' : 'empty');
    },
    [exam, responses, feedback],
  );
  const counts = useMemo(() => {
    const c = { correct: 0, partial: 0, incorrect: 0, answered: 0 };
    for (const qq of qs) {
      const s = stateOf(qq);
      if (s === 'correct' || s === 'partial' || s === 'incorrect') c[s]++;
      if (s !== 'empty') c.answered++;
    }
    return c;
  }, [qs, stateOf]);
  const unanswered = qs.length - counts.answered;
  // Finishing saves what was chosen, so only the rest is really left out.
  const blank = unanswered - unsaved.filter((u) => !responses[u.question.id]).length;
  const allSettled = exam
    ? unanswered === 0
    : qs.every((qq) => feedback[qq.id] && !feedback[qq.id]?.needsSelfGrade);

  const resetFinish = useRef(() => {});
  const go = useCallback(
    (i: number) => {
      const next = Math.max(0, Math.min(qs.length - 1, i));
      setIndex(next);
      setGrading(null);
      resetFinish.current();
      requestAnimationFrame(() => mainRef.current?.focus({ preventScroll: false }));
    },
    [qs.length],
  );

  // Answers recorded somewhere else (another tab, or a submission whose reply was lost) arrive with
  // the attempt when it is read again. What this page already has stays: it may be newer.
  useEffect(() => {
    const news = newsIn(attempt, { responses, feedback });
    if (!news) return;
    setResponses((all) => ({ ...all, ...news.responses }));
    setFeedback((all) => ({ ...all, ...news.feedback }));
    setDrafts((all) => {
      const next = { ...all };
      for (const qq of qs) {
        const r = news.responses[qq.id];
        // An exam's answer can still be changed, so one being typed here is left alone.
        if (r && (!exam || isEmptyDraft(qq, all[qq.id]))) next[qq.id] = draftFromResponse(qq, r);
      }
      return next;
    });
    if (!exam) for (const id of Object.keys(news.responses)) kept.drop(id);
  }, [attempt, responses, feedback, qs, exam, kept]);

  /** Whether `e` said that this page is behind, and it has caught up. */
  const caughtUp = async (e: unknown) => {
    if (!isBehind(e)) return false;
    try {
      const now = await qc.fetchQuery({
        queryKey: qk.attempt(attempt.id),
        queryFn: () => api.attempt(attempt.id),
        staleTime: 0,
      });
      if (now.status === 'finished') void qc.invalidateQueries({ queryKey: qk.attempts });
      return true;
    } catch {
      return false;
    }
  };

  const recordResponse = (question: PublicQuizQuestion, r: QuizResponse) => {
    const id = question.id;
    if (exam) kept.sent(question, r);
    else kept.drop(id);
    setResponses((all) => ({ ...all, [id]: r }));
    qc.setQueryData<TimedQuizAttempt>(qk.attempt(attempt.id), (old) =>
      old ? { ...old, responses: { ...old.responses, [id]: r } } : old,
    );
  };

  // An exam's answers can be changed until it is finished, so a chosen one is saved whenever its
  // question is left. One at a time: a changed answer must not arrive before the one it replaces.
  const autosave = useMutation({
    scope: { id: `quiz-answers-${attempt.id}` },
    mutationFn: ({ question, response: r }: UnsavedAnswer) =>
      api.submitAnswer(attempt.id, { questionId: question.id, response: r }),
    onSuccess: (_, { question, response: r }) => recordResponse(question, r),
    onError: (e) => void caughtUp(e),
  });
  const leaveFor = (i: number) => {
    const here = unsaved.find((u) => u.question.id === q.id);
    if (here) autosave.mutate(here);
    go(i);
  };
  const onScreen = useRef<string | null>(q.id);
  onScreen.current = q.id;
  const leaving = useRef(unsaved);
  leaving.current = unsaved;
  useEffect(
    () => () => {
      // Left through a link: nobody is here to retry, so say when it did not work.
      for (const u of leaving.current)
        void api
          .submitAnswer(attempt.id, { questionId: u.question.id, response: u.response })
          .then(() => qc.invalidateQueries({ queryKey: qk.attempt(attempt.id) }))
          .catch((e) => {
            // The attempt was deleted or finished: there is nothing left to save it to.
            if (e instanceof ApiRequestError && (e.isNotFound || e.status === 409)) return;
            toast.error('An answer of your exam was not saved', { description: errorMessage(e) });
          });
    },
    [attempt.id, qc],
  );

  const submit = useMutation({
    mutationFn: (vars: { question: PublicQuizQuestion; response: QuizResponse }) =>
      api.submitAnswer(attempt.id, { questionId: vars.question.id, response: vars.response }),
    onSuccess: (res, { question, response: r }) => {
      if (question.type === 'short') void qc.invalidateQueries({ queryKey: qk.aiKey });
      const nextResponses = { ...responses, [question.id]: r };
      recordResponse(question, r);
      if ('recorded' in res) {
        if (onScreen.current !== question.id) return;
        const after = qs.findIndex((qq, i) => i > index && !nextResponses[qq.id]);
        const before = qs.findIndex((qq) => !nextResponses[qq.id]);
        const target = after !== -1 ? after : before;
        if (target !== -1) go(target);
      } else {
        setFeedback((all) => ({ ...all, [question.id]: res }));
        qc.setQueryData<TimedQuizAttempt>(qk.attempt(attempt.id), (old) =>
          old
            ? {
                ...old,
                feedback: [...old.feedback.filter((f) => f.questionId !== question.id), res],
              }
            : old,
        );
      }
      setGrading(null);
    },
    onError: async (e) => {
      setGrading(null);
      if (await caughtUp(e)) submit.reset();
    },
  });
  // Another question's failure would read as this one's.
  const submitError = submit.variables?.question.id === q.id ? submit.error : null;
  const submitWait = useRetryCountdown(submit.error);

  const finish = useMutation({
    mutationFn: async () => {
      for (const u of unsaved) {
        try {
          await autosave.mutateAsync(u);
        } catch (e) {
          // Finished somewhere else already: finishing again answers with its results.
          if (isBehind(e)) break;
          // Out of time, an answer the server will not take must not keep the results back.
          if (!(timeUp && e instanceof ApiRequestError && e.status !== 0)) throw e;
        }
      }
      return api.finishAttempt(attempt.id);
    },
    onSuccess: (a) => {
      qc.setQueryData(qk.attempt(a.id), a);
      qc.invalidateQueries({ queryKey: qk.attempts });
      qc.invalidateQueries({ queryKey: qk.quizTopics });
      window.scrollTo({ top: 0 });
    },
  });

  resetFinish.current = () => {
    if (finish.isError) finish.reset();
  };

  const finishNow = useRef(() => {});
  finishNow.current = () => {
    if (!finish.isPending) finish.mutate();
  };
  useEffect(() => {
    if (!timeUp) return;
    setConfirmOpen(false);
    finishNow.current();
  }, [timeUp]);

  const setDraft = (d: Draft) => {
    setDrafts((all) => ({ ...all, [q.id]: d }));
    kept.save(q, d, responses[q.id]);
  };

  const fbKey = fb ? String(fb.needsSelfGrade) : '';
  const seenFb = useRef({ id: q.id, key: fbKey });
  useEffect(() => {
    const was = seenFb.current;
    seenFb.current = { id: q.id, key: fbKey };
    if (was.id === q.id && fbKey && was.key !== fbKey) revealOnNarrow(feedbackRef.current);
  }, [q.id, fbKey]);

  const primary = useCallback(() => {
    if (timeUp || submit.isPending || finish.isPending || submitWait > 0) return;
    if (settled) {
      if (index < qs.length - 1) go(index + 1);
      else if (allSettled) finish.mutate();
      else go(qs.findIndex((qq) => !feedback[qq.id] || feedback[qq.id]?.needsSelfGrade));
      return;
    }
    if (locked) return;
    if (response) submit.mutate({ question: q, response });
    else if (unsendable && draft.type === 'numeric')
      setDrafts((all) => ({ ...all, [q.id]: { ...draft, checked: true } }));
    else if (exam && index === qs.length - 1) setConfirmOpen(true);
  }, [
    timeUp,
    submit,
    finish,
    submitWait,
    settled,
    index,
    qs,
    allSettled,
    go,
    feedback,
    locked,
    response,
    unsendable,
    draft,
    q,
    exam,
  ]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (confirmOpen || e.defaultPrevented || e.altKey) return;
      const typing = isTyping(e.target);
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        primary();
        return;
      }
      if (typing || e.metaKey || e.ctrlKey) return;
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
        leaveFor(e.key === 'ArrowRight' || e.key === 'j' ? index + 1 : index - 1);
        return;
      }
      if (locked || typesNumber(q, e.key)) return;
      const next = draftForKey(q, draft, e.key);
      if (next) {
        e.preventDefault();
        setDraft(next);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const last = index === qs.length - 1;
  let primaryLabel: string;
  if (settled) primaryLabel = last ? (allSettled ? 'See results' : 'Next unanswered') : 'Continue';
  else if (locked && !exam) primaryLabel = 'Grade to continue';
  else if (exam)
    primaryLabel = savedSame
      ? last
        ? 'Saved'
        : 'Saved · next'
      : last
        ? 'Save answer'
        : 'Save and next';
  else primaryLabel = 'Submit answer';
  const primaryDisabled =
    submit.isPending ||
    finish.isPending ||
    submitWait > 0 ||
    (!settled && (locked || (!response && !unsendable) || (exam && savedSame && last)));

  const markedNumbers = qs.flatMap((qq, i) => (marked.has(qq.id) ? [i + 1] : []));

  return (
    <div className={cn('mx-auto max-w-3xl px-4 py-6 sm:px-6 max-sm:pt-3', PHONE_FIT)}>
      <div className="flex items-center gap-3">
        <Link
          href={back.href}
          className="inline-flex min-w-0 items-center gap-1 text-sm text-fg-muted hover:text-fg max-sm:min-h-10"
        >
          <ArrowLeftIcon className="size-3.5 shrink-0" />
          <span className="truncate">{back.label}</span>
        </Link>
        <span className="shrink-0 text-xs text-fg-subtle">
          {autosave.isPending ? 'Saving…' : leftUnsaved > 0 ? null : 'Progress is saved'}
        </span>
        <DeleteAttemptButton
          attempt={attempt}
          topics={topicLine}
          answered={counts.answered}
          className="ml-auto"
        />
        <Button
          variant={exam && unanswered === 0 ? 'primary' : 'ghost'}
          size="sm"
          className="max-sm:h-10"
          onClick={() => setConfirmOpen(true)}
        >
          <ListChecksIcon /> Finish quiz
        </Button>
      </div>

      <div className="mt-4 rounded-lg border border-border bg-surface px-4 py-3 max-sm:mt-2 max-sm:px-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Badge tone={exam ? 'warn' : 'accent'}>{exam ? 'Exam' : 'Practice'}</Badge>
          <span className="min-w-0 flex-1 truncate text-sm font-medium" title={topicLine}>
            {topicLine}
          </span>
          {attempt.endsAt !== null && (
            <ExamClock endsAt={attempt.endsAt} onEnd={() => setTimeUp(true)} />
          )}
          <span className="text-sm text-fg-muted tabular" data-testid="quiz-counter">
            Question {index + 1} of {qs.length}
          </span>
        </div>
        <div className="mt-3">
          <ProgressSegments
            questions={qs}
            index={index}
            stateOf={stateOf}
            marked={marked}
            onJump={leaveFor}
          />
        </div>
        <p className="mt-2.5 text-xs text-fg-muted tabular">
          {exam
            ? `${counts.answered} answered · ${plural(unanswered, 'question')} left. Feedback comes when you finish.`
            : `${counts.correct} correct · ${counts.partial ? `${counts.partial} partly correct · ` : ''}${counts.incorrect} incorrect · ${unanswered} to go`}
        </p>
      </div>

      <article className="mt-6 max-sm:mt-5" aria-labelledby={`q-${q.id}`}>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <QuestionHeader q={q} />
          <div className="ml-auto flex items-center">
            <StarButton kind="question" id={q.id} className={exam ? undefined : '-mr-2'} />
            {exam && (
              <Button
                variant="ghost"
                size="sm"
                className="-mr-2 max-sm:h-10"
                aria-pressed={marked.has(q.id)}
                onClick={() => toggleMark(q.id)}
              >
                <FlagIcon className={cn(marked.has(q.id) && 'fill-warn text-warn-text')} />
                {marked.has(q.id) ? 'Marked for review' : 'Mark for review'}
              </Button>
            )}
          </div>
        </div>
        <h1 ref={mainRef} tabIndex={-1} className="sr-only">
          Question {index + 1} of {qs.length}
        </h1>
        <div id={`q-${q.id}`} className="mt-2">
          <MathMarkdown className="text-md text-fg">{q.prompt}</MathMarkdown>
        </div>
        {q.code && (
          <div className="mt-4">
            <QuestionCode q={q} />
          </div>
        )}
        <div className="mt-5">
          <AnswerInput
            q={q}
            draft={draft}
            setDraft={setDraft}
            feedback={fb}
            locked={locked}
            onSubmit={primary}
          />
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
                ? `${rejectedTitle(aiKey.data.provider)}, so you will grade this answer yourself`
                : 'AI grading runs on your own AI API key'
            }
          >
            Without one you compare your answer with the reference and grade it yourself. Your
            answer stays as you typed it.
          </AiKeyPrompt>
        )}

        {fb && !exam && (
          <div ref={feedbackRef} className="mt-5 max-lg:scroll-mb-24">
            <FeedbackPanel
              q={q}
              feedback={fb}
              grading={grading}
              onSelfGrade={(g) => {
                const r = toResponse(draft);
                if (r?.type !== 'short') return;
                setGrading(g);
                submit.mutate({ question: q, response: { ...r, selfGrade: g } });
              }}
            />
            <div className="mt-3">
              <Note kind="question" id={q.id} />
            </div>
          </div>
        )}

        {timeUp && (
          <div
            role="alert"
            className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border border-warn/40 bg-warn-soft px-3 py-2 text-sm text-warn-text"
          >
            <span className="min-w-0 flex-1">
              Time is up. {finish.isPending ? 'Finishing…' : 'Your results are not here yet.'}
            </span>
            {!finish.isPending && (
              <Button size="sm" variant="secondary" onClick={() => finish.mutate()}>
                Get my results
              </Button>
            )}
          </div>
        )}
        <InlineError error={submitError ?? finish.error} className="mt-4" />
        {!timeUp && leftUnsaved > 0 && !autosave.isPending && (
          <div
            role="alert"
            className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border border-bad/30 bg-bad-soft px-3 py-2 text-sm text-bad-text"
          >
            <span className="min-w-0 flex-1">
              {plural(leftUnsaved, 'answer')} on other questions could not be saved.
            </span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                for (const u of unsaved) autosave.mutate(u);
              }}
            >
              Save now
            </Button>
          </div>
        )}

        <div className={cn('mt-6 flex items-center gap-2 border-t border-border pt-4', ACTION_BAR)}>
          <Button
            variant="ghost"
            size="sm"
            className="max-sm:h-10 max-sm:px-3"
            onClick={() => leaveFor(index - 1)}
            disabled={index === 0}
            aria-label="Previous question"
          >
            <ChevronLeftIcon /> <span className="hidden sm:inline">Previous</span>
          </Button>
          {!settled && !locked && !exam && !last && (
            <Button
              variant="ghost"
              size="sm"
              className="max-sm:h-10 max-sm:px-3"
              onClick={() => go(index + 1)}
            >
              Skip
            </Button>
          )}
          {exam && !last && (
            <Button
              variant="ghost"
              size="sm"
              className="max-sm:h-10 max-sm:px-3"
              onClick={() => leaveFor(index + 1)}
              aria-label="Next question"
            >
              <span className="hidden sm:inline">Next</span> <ChevronRightIcon />
            </Button>
          )}
          <span
            className={cn(
              'ml-auto hidden items-center gap-1.5 text-xs text-fg-subtle',
              !(locked && !settled) && 'md:inline-flex',
              'pointer-coarse:hidden!',
            )}
          >
            {q.type === 'short' || (draft.type === 'output' && draft.kind === 'output') ? (
              <>
                <Kbd keys="Mod+Enter" /> to {settled ? 'continue' : 'submit'}
              </>
            ) : (
              <>
                {!locked && (q.type === 'single' || q.type === 'multiple') && (
                  <>
                    <Kbd keys="A" />–
                    <Kbd keys={String.fromCharCode(64 + (q.choices?.length ?? 4))} /> choose ·
                  </>
                )}
                <Kbd keys="Enter" /> {settled ? 'continue' : exam ? 'save' : 'submit'}
              </>
            )}
          </span>
          <Button
            variant="primary"
            className="ml-auto md:ml-2 max-sm:h-10 max-sm:flex-1"
            onClick={primary}
            disabled={primaryDisabled}
            data-testid="quiz-primary"
          >
            {(submit.isPending && grading === null) || finish.isPending ? (
              <Spinner />
            ) : savedSame ? (
              <CheckIcon />
            ) : null}
            {submitWait > 0 ? `Try again in ${submitWait}s` : primaryLabel}
            {!submit.isPending && !finish.isPending && !savedSame && submitWait === 0 && (
              <ArrowRightIcon />
            )}
          </Button>
        </div>
        {exam && last && unanswered === 0 && (
          <p className="mt-3 text-right text-sm text-fg-muted max-sm:text-center">
            All questions answered.{' '}
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="font-medium text-accent-text hover:underline"
            >
              Finish and see results
            </button>
          </p>
        )}
      </article>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Finish this quiz?</DialogTitle>
            <DialogDescription>
              {blank > 0
                ? `You have ${plural(blank, 'unanswered question')}. Unanswered questions count as incorrect.`
                : exam
                  ? 'You have answered every question. You will see your score and the explanations next.'
                  : 'You will see your score and a review of every answer.'}
              {markedNumbers.length > 0 &&
                ` You marked ${markedNumbers.length === 1 ? 'question' : 'questions'} ${markedNumbers.join(', ')} for review.`}
            </DialogDescription>
          </DialogHeader>
          {finish.error ? (
            <DialogBody>
              <InlineError error={finish.error} />
            </DialogBody>
          ) : null}
          <DialogFooter className="max-sm:[&_button]:h-10">
            <Button variant="ghost" onClick={() => setConfirmOpen(false)}>
              Keep going
            </Button>
            <Button
              variant="primary"
              disabled={finish.isPending}
              onClick={() => finish.mutate(undefined, { onSuccess: () => setConfirmOpen(false) })}
            >
              {finish.isPending && <Spinner />}
              Finish quiz
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
