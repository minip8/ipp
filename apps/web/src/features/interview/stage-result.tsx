'use client';
import {
  type InterviewStageView,
  QUANT_REPORT_DIMENSIONS,
  REPORT_DIMENSIONS,
  type Report,
  STAGE_KIND_INFO,
  type StageStatus,
} from '@ipp/contracts';
import { useQuery } from '@tanstack/react-query';
import {
  BotOffIcon,
  CircleAlertIcon,
  FileBarChartIcon,
  GaugeIcon,
  PlayIcon,
  RotateCwIcon,
} from 'lucide-react';
import Link from 'next/link';
import { LazyMathMarkdown } from '@/components/lazy-math-markdown';
import { Markdown } from '@/components/markdown';
import { SourceLink } from '@/components/source-link';
import { ErrorState } from '@/components/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { questionHref } from '@/features/quiz/bank-logic';
import {
  LIMIT_RESETS,
  PendingHint,
  RecommendationBadge,
  ScoreBars,
  useRequestAssessment,
} from '@/features/report/scorecard';
import { api } from '@/lib/api';
import { formatSince } from '@/lib/format';
import { hasNothingToShow, qk } from '@/lib/queries';
import { problemHref } from '@/lib/track';
import { cn } from '@/lib/utils';
import { type Names, STAGE_STATUS_LABEL, stageDetail, timeSpent } from './logic';
import { STAGE_ICON } from './stage-icon';

const STATUS_TONE: Record<StageStatus, 'accent' | 'ok' | 'neutral' | 'outline'> = {
  upcoming: 'outline',
  active: 'accent',
  done: 'ok',
  skipped: 'neutral',
};

function Note({
  icon,
  title,
  children,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3" data-testid="stage-report-note">
      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-surface-2 text-fg-subtle">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{title}</p>
        {children && <p className="mt-0.5 text-sm text-fg-muted">{children}</p>}
        {action && <div className="mt-2">{action}</div>}
      </div>
    </div>
  );
}

function Brief({ report }: { report: Report }) {
  const ask = useRequestAssessment(report.padId);
  if (report.status === 'pending')
    return (
      <Note icon={<Spinner className="text-accent-text" />} title="Writing the assessment…">
        The interviewer is reviewing this stage. <PendingHint />
      </Note>
    );
  if (report.assessmentLimit)
    return (
      <Note
        icon={<GaugeIcon className="size-4" />}
        title="No assessment yet: your daily AI limit is reached"
        action={
          <Button size="sm" onClick={() => ask.mutate()} disabled={ask.isPending}>
            {ask.isPending ? <Spinner /> : <RotateCwIcon />} Try again
          </Button>
        }
      >
        {report.assessmentLimit} {LIMIT_RESETS}
      </Note>
    );
  if (report.status === 'failed' && report.assessmentUnavailable === 'failed')
    return (
      <Note
        icon={<CircleAlertIcon className="size-4 text-bad" />}
        title="The assessment could not be generated"
        action={
          <Button size="sm" onClick={() => ask.mutate()} disabled={ask.isPending}>
            {ask.isPending ? <Spinner /> : <RotateCwIcon />} Try again
          </Button>
        }
      >
        The stage’s stats, transcript and playback are in its full report.
      </Note>
    );
  const a = report.assessment;
  if (!a)
    return (
      <Note icon={<BotOffIcon className="size-4" />} title="No AI assessment for this stage">
        {report.assessmentUnavailable === 'no_key' ||
        report.assessmentUnavailable === 'key_rejected'
          ? 'The assessment runs on your own AI API key. Open the full report to add one and have it written.'
          : 'No assessment was produced for this stage. Its stats, transcript and playback are in the full report.'}
      </Note>
    );
  const quant = report.quant !== null;
  const Summary = quant ? LazyMathMarkdown : Markdown;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <RecommendationBadge value={a.recommendation} className="h-6 px-2 text-xs" />
      </div>
      <Summary className="text-sm leading-relaxed text-fg-muted">{a.summary}</Summary>
      <ScoreBars
        scores={a.scores}
        dimensions={quant ? QUANT_REPORT_DIMENSIONS : REPORT_DIMENSIONS}
      />
    </div>
  );
}

function QuestionLinks({ report }: { report: Report }) {
  const questions = report.quant?.questions.filter((q) => q.type !== 'game') ?? [];
  if (questions.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm" aria-label="Questions of this stage">
      {questions.map((q) => (
        <li key={q.index}>
          <SourceLink href={questionHref(q.topic, q.questionId)}>
            Question {q.index + 1}: {q.topicTitle}
          </SourceLink>
        </li>
      ))}
    </ul>
  );
}

function StageReport({ padId }: { padId: string }) {
  const report = useQuery({
    queryKey: qk.report(padId),
    queryFn: () => api.report(padId),
    refetchInterval: (q) => (q.state.data?.status === 'pending' ? 3000 : false),
  });
  if (report.isPending)
    return (
      <div className="space-y-2" role="status" aria-label="Loading the stage’s report">
        <Skeleton className="h-6 w-24" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
      </div>
    );
  if (hasNothingToShow(report))
    return (
      <ErrorState
        error={report.error}
        onRetry={() => report.refetch()}
        title="The report could not be loaded"
        compact
      />
    );
  return (
    <div className="space-y-4">
      <Brief report={report.data} />
      <QuestionLinks report={report.data} />
    </div>
  );
}

export function StageResult({ view, names }: { view: InterviewStageView; names: Names }) {
  const Icon = STAGE_ICON[view.stage.kind];
  const number = view.index + 1;
  const summary = stageDetail(view.stage, names, view.pad?.problemTitle);
  const upcoming =
    !(view.pad && (view.status === 'done' || view.status === 'active')) &&
    view.status !== 'skipped';
  return (
    <li
      className={cn(
        'rounded-lg border bg-surface',
        view.status === 'active' ? 'border-accent/50' : 'border-border',
      )}
      data-testid="interview-stage"
      data-status={view.status}
      aria-labelledby={`stage-${number}-title`}
    >
      <div
        className={cn(
          'flex items-center gap-3 px-4 py-3 max-sm:flex-wrap',
          !upcoming && 'border-b border-border',
        )}
      >
        <span
          className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-3 text-2xs font-semibold text-fg-muted tabular"
          aria-hidden
        >
          {number}
        </span>
        <span
          className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface-2 text-accent-text"
          aria-hidden
        >
          <Icon className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 id={`stage-${number}-title`} className="text-sm font-medium">
            <span className="sr-only">Stage {number}: </span>
            {STAGE_KIND_INFO[view.stage.kind].label}
          </h3>
          <p className="truncate text-xs text-fg-muted" data-testid="interview-stage-summary">
            {view.status === 'done' && view.pad?.problemSlug ? (
              <SourceLink href={problemHref(view.pad.problemSlug)}>{summary}</SourceLink>
            ) : (
              summary
            )}
          </p>
        </div>
        <Badge tone={STATUS_TONE[view.status]} data-testid="stage-status">
          {STAGE_STATUS_LABEL[view.status]}
        </Badge>
      </div>
      {!upcoming && (
        <div className="px-4 py-3.5">
          {view.status === 'done' && view.pad ? (
            <div className="space-y-3">
              <StageReport padId={view.pad.id} />
              <Button asChild size="sm" variant="ghost" className="-ml-2">
                <Link href={`/pads/${view.pad.id}/report`}>
                  <FileBarChartIcon /> Full report
                  <span className="sr-only"> of stage {number}</span>
                </Link>
              </Button>
            </div>
          ) : view.status === 'active' && view.pad ? (
            <div className="flex flex-wrap items-center gap-3">
              <p className="min-w-0 flex-1 text-sm text-fg-muted">
                Under way since {formatSince(view.pad.startedAt)}
                {timeSpent({ stages: [view] }).past && `, past its ${view.stage.durationMin} min`}.
              </p>
              <Button asChild size="sm" variant="primary">
                <Link href={`/pads/${view.pad.id}`}>
                  <PlayIcon /> Continue
                </Link>
              </Button>
            </div>
          ) : (
            <p className="text-sm text-fg-muted">This stage was not taken.</p>
          )}
        </div>
      )}
    </li>
  );
}
