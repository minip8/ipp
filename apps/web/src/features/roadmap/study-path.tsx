'use client';
import { QUANT_PATH_INFO, type QuantPath, type QuizTopicStats, type Track } from '@ipp/contracts';
import { useQuery } from '@tanstack/react-query';
import {
  CheckIcon,
  CircleCheckIcon,
  LibraryIcon,
  MapIcon,
  MessagesSquareIcon,
  PlayIcon,
  RouteIcon,
} from 'lucide-react';
import Link from 'next/link';
import { type ReactNode, useMemo } from 'react';
import { EmptyState, InlineError, useRetryCountdown } from '@/components/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { DrillCard } from '@/features/drill/drill-card';
import { progressMap } from '@/features/new/logic';
import { PATHS } from '@/features/quant/logic';
import { QuantPathPicker } from '@/features/quant/path-picker';
import { interviewLabel, PRACTICE_ROUND, quizQuestionCount } from '@/features/quiz/logic';
import { COMPLETE_ACCURACY, counted, openCounts } from '@/features/quiz/roadmap-logic';
import { useStartAttempt } from '@/features/quiz/start';
import { TopicProgress } from '@/features/quiz/topic-progress';
import { api } from '@/lib/api';
import { formatPercent, plural } from '@/lib/format';
import { isOpening, qk, useProblemProgress } from '@/lib/queries';
import { interviewsHref, libraryHref } from '@/lib/track';
import { cn } from '@/lib/utils';
import { codingSteps } from './coding';
import { CodingPath } from './coding-path';
import {
  interviewPool,
  type PathStep,
  pathComplete,
  pathSteps,
  pathTopicSlugs,
  pickPath,
  type StudyPath,
  topicBankHref,
  topicRoadmapHref,
} from './logic';
import type { useQuantPath } from './use-quant-path';

type Start = ReturnType<typeof useStartAttempt>;

const ACTION = 'max-sm:h-9 max-sm:w-full max-sm:px-2';

function StepMarker({ step }: { step: PathStep }) {
  const complete = step.state === 'complete';
  return (
    <span
      aria-hidden
      className={cn(
        'relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular',
        complete
          ? 'border-ok bg-ok text-white dark:text-[oklch(0.17_0.03_152)]'
          : step.next
            ? 'border-accent bg-accent text-accent-fg'
            : 'border-border-strong bg-surface text-fg-muted',
      )}
    >
      {complete ? <CheckIcon className="size-3.5" strokeWidth={3} /> : step.position}
    </span>
  );
}

function TopicStep({
  track,
  step,
  last,
  start,
  blocked,
}: {
  track: Track;
  step: PathStep;
  last: boolean;
  start: Start;
  blocked: boolean;
}) {
  const t = step.topic;
  const auto = quizQuestionCount(t);
  const c = counted(t);
  const open = openCounts(t).questionCount;
  const busy = isOpening(start) && start.variables?.topics[0] === t.slug;
  const titleId = `path-step-${t.slug}`;
  return (
    <li className="relative flex gap-3 sm:gap-4" aria-labelledby={titleId}>
      {!last && (
        <span
          aria-hidden
          className="absolute top-8 bottom-0 left-3.5 w-px -translate-x-1/2 bg-border"
        />
      )}
      <div className="pt-4">
        <StepMarker step={step} />
      </div>
      <article
        data-testid="path-step"
        aria-labelledby={titleId}
        className={cn(
          'mb-3 min-w-0 flex-1 rounded-lg border bg-surface p-4',
          step.next ? 'border-accent/60 ring-1 ring-accent/30' : 'border-border',
        )}
      >
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h3 id={titleId} className="font-medium">
            <span className="sr-only">Step {step.position}: </span>
            {t.title}
          </h3>
          {step.next && <Badge tone="accent">Next up</Badge>}
          {step.state === 'complete' && <Badge tone="ok">Complete</Badge>}
        </div>
        <p className="mt-1 text-sm text-fg-muted">{t.description}</p>
        <TopicProgress t={t} accuracy className="mt-4 max-w-md" />
        {step.state !== 'complete' && c.questionCount > 0 && c.answered >= c.questionCount && (
          <p className="mt-2 text-xs text-fg-muted">
            Every question answered: get to {formatPercent(COMPLETE_ACCURACY)} accuracy to complete
            it.
          </p>
        )}
        {open > 0 && (
          <p className="mt-2 text-xs text-fg-muted">
            <Link
              href={topicBankHref(t.slug, 'short')}
              className="font-medium text-accent-text hover:underline"
            >
              {plural(open, 'open question')}
            </Link>
            , optional
          </p>
        )}
        <div className="mt-4 grid grid-cols-3 gap-1.5 max-[360px]:grid-cols-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2">
          <Button
            variant={step.next ? 'primary' : 'secondary'}
            size="sm"
            className={ACTION}
            pending={busy}
            aria-disabled={blocked}
            disabled={auto === 0}
            aria-label={`Practise ${t.title}`}
            onClick={() =>
              start.mutate({
                topics: [t.slug],
                mode: 'practice',
                count: PRACTICE_ROUND,
                focusWeak: true,
              })
            }
          >
            <PlayIcon />
            Practise
          </Button>
          <Button asChild variant="ghost" size="sm" className={ACTION}>
            <Link href={topicBankHref(t.slug)} aria-label={`Browse ${t.title} questions`}>
              <LibraryIcon />
              Browse<span className="max-sm:hidden"> questions</span>
            </Link>
          </Button>
          <Button asChild variant="ghost" size="sm" className={ACTION}>
            <Link href={topicRoadmapHref(track, t.slug)} aria-label={`${t.title} topic map`}>
              <MapIcon />
              Topic map
            </Link>
          </Button>
        </div>
      </article>
    </li>
  );
}

function InterviewCard({ track, steps }: { track: Track; steps: PathStep[] }) {
  const pool = interviewPool(steps);
  return (
    <Card aria-labelledby="path-interview-heading" className="space-y-3 p-4">
      <div className="space-y-1">
        <h2 id="path-interview-heading" className="text-sm font-semibold">
          Talk it through with the interviewer
        </h2>
        {pool.topics.length === 0 && (
          <p className="text-sm text-fg-muted">None of these topics has open questions yet.</p>
        )}
      </div>
      {pool.topics.length > 0 && (
        <Button asChild variant="secondary" className="w-full max-sm:h-10">
          <Link href={interviewsHref(track, { topics: pool.topics })}>
            <MessagesSquareIcon />
            {interviewLabel(pool.topics.length)}
          </Link>
        </Button>
      )}
    </Card>
  );
}

function PathView({
  track,
  path,
  steps,
  intro,
}: {
  track: Track;
  path: StudyPath;
  steps: PathStep[];
  intro: ReactNode;
}) {
  const start = useStartAttempt();
  const wait = useRetryCountdown(start.error);
  const blocked = isOpening(start) || wait > 0;
  if (steps.length === 0)
    return (
      <>
        {intro}
        <Card>
          <EmptyState icon={RouteIcon} title="No topics on this path yet">
            The {path.label.toLowerCase()} path&apos;s question banks have not been loaded on this
            server.
          </EmptyState>
        </Card>
      </>
    );
  return (
    <div className="grid items-start gap-x-6 gap-y-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <section aria-labelledby="path-heading" className="min-w-0">
        <h2 id="path-heading" className="sr-only">
          {path.label} path
        </h2>
        {intro}
        <InlineError error={start.error} className="mb-3" />
        <ol className="list-none" data-testid="path-steps">
          {steps.map((s, i) => (
            <TopicStep
              key={s.topic.slug}
              track={track}
              step={s}
              last={i === steps.length - 1}
              start={start}
              blocked={blocked}
            />
          ))}
        </ol>
      </section>
      <div className="min-w-0 space-y-4 lg:sticky lg:top-20">
        <InterviewCard track={track} steps={steps} />
        {track === 'quant' && <DrillCard />}
      </div>
    </div>
  );
}

export function PathSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading topics" className="space-y-3">
      <Skeleton className="h-4 w-2/3" />
      {Array.from({ length: 4 }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: placeholders
        <div key={i} className="flex gap-4">
          <Skeleton className="mt-4 size-7 rounded-full" />
          <div className="flex-1 rounded-lg border border-border bg-surface p-4">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="mt-2 h-3 w-full max-w-lg" />
            <Skeleton className="mt-5 h-1.5 w-full max-w-md" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** What to do once a path is finished; `then` leads on from it. */
function PathDone({ track, steps, then }: { track: Track; steps: PathStep[]; then: ReactNode }) {
  return (
    <Card aria-labelledby="path-done-heading" className="mb-4 p-4" data-testid="path-done">
      <h2 id="path-done-heading" className="flex items-center gap-2 font-medium">
        <CircleCheckIcon className="size-4 text-ok" aria-hidden /> Path complete
      </h2>
      <p className="mt-1 text-sm text-fg-muted">
        You have done every step of it. Next, use it in an interview.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button asChild variant="primary" className="max-sm:h-10 max-sm:w-full">
          <Link href={interviewsHref(track, { topics: interviewPool(steps).topics })}>
            <MessagesSquareIcon /> Interview on these topics
          </Link>
        </Button>
        {then}
      </div>
    </Card>
  );
}

export function QuantStudyPath({
  topics,
  path,
  setPath,
}: { topics: QuizTopicStats[] } & ReturnType<typeof useQuantPath>) {
  const stepsOf = (p: QuantPath) =>
    pathSteps(pathTopicSlugs(pickPath('quant', p), topics, 'quant'), topics);
  const steps = stepsOf(path);
  const other = PATHS.find((p) => p !== path && !pathComplete(stepsOf(p)));
  return (
    <PathView
      track="quant"
      path={pickPath('quant', path)}
      steps={steps}
      intro={
        <>
          <div className="mb-4">
            <QuantPathPicker value={path} onValueChange={setPath} />
          </div>
          {pathComplete(steps) && (
            <PathDone
              track="quant"
              steps={steps}
              then={
                other && (
                  <Button className="max-sm:h-10 max-sm:w-full" onClick={() => setPath(other)}>
                    <RouteIcon /> Go on to the {QUANT_PATH_INFO[other].label} path
                  </Button>
                )
              }
            />
          )}
        </>
      }
    />
  );
}

export function SoftwareStudyPath({ topics }: { topics: QuizTopicStats[] }) {
  const problems = useQuery({ queryKey: qk.problems({}), queryFn: () => api.problems() });
  const progress = useProblemProgress();
  const known = progress.data !== undefined;
  const coding = useMemo(
    () => codingSteps(problems.data ?? [], progressMap(progress.data)),
    [problems.data, progress.data],
  );
  const path = pickPath('software', null);
  const steps = pathSteps(pathTopicSlugs(path, topics, 'software'), topics);
  const codingDone = known && coding.length > 0 && coding.every((s) => s.done);
  return (
    <PathView
      track="software"
      path={path}
      steps={steps}
      intro={
        <>
          {codingDone && pathComplete(steps) && (
            <PathDone
              track="software"
              steps={steps}
              then={
                <Button asChild className="max-sm:h-10 max-sm:w-full">
                  <Link href={libraryHref()}>
                    <LibraryIcon /> More problems
                  </Link>
                </Button>
              }
            />
          )}
          {(problems.isPending || coding.length > 0) && (
            <div className="mb-6">
              {problems.isPending ? (
                <Skeleton className="h-64 w-full rounded-lg" />
              ) : (
                <CodingPath steps={coding} known={known} />
              )}
            </div>
          )}
          {coding.length > 0 && <h2 className="mb-2 text-sm font-semibold">Topics</h2>}
        </>
      }
    />
  );
}
