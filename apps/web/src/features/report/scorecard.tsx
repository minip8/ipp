'use client';
import {
  type PadDetail,
  type QuantReport,
  REPORT_DIMENSIONS,
  type Report,
  type ReportAssessment,
  type ReportDimension,
} from '@ipp/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  BotOffIcon,
  CheckIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  CircleDashedIcon,
  GaugeIcon,
  MinusIcon,
  PlusIcon,
  RotateCwIcon,
  SparklesIcon,
} from 'lucide-react';
import Link from 'next/link';
import { type ComponentType, type ReactNode, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Markdown } from '@/components/markdown';
import { SourceLink } from '@/components/source-link';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { AiKeyPrompt } from '@/features/ai-key/ai-key-prompt';
import { ApiRequestError, api, errorMessage } from '@/lib/api';
import { formatDuration, plural } from '@/lib/format';
import { qk, useAiKey } from '@/lib/queries';
import { problemHref } from '@/lib/track';
import { cn } from '@/lib/utils';
import { answeredDetail, hostedAskedDetail, roundFigures, scoreView } from './quant-logic';

type Recommendation = ReportAssessment['recommendation'];
type Dimension = ReportDimension;

const RECOMMENDATIONS: { value: Recommendation; label: string; tone: 'bad' | 'warn' | 'ok' }[] = [
  { value: 'no_hire', label: 'No hire', tone: 'bad' },
  { value: 'lean_no_hire', label: 'Lean no hire', tone: 'bad' },
  { value: 'lean_hire', label: 'Lean hire', tone: 'warn' },
  { value: 'hire', label: 'Hire', tone: 'ok' },
  { value: 'strong_hire', label: 'Strong hire', tone: 'ok' },
];

export const DIMENSION_LABEL: Record<Dimension, string> = {
  problem_solving: 'Problem solving',
  coding: 'Coding',
  communication: 'Communication',
  testing: 'Testing',
  complexity_analysis: 'Complexity analysis',
  structuring: 'Structuring',
  correctness: 'Correctness',
  speed: 'Speed',
  independence: 'Independence',
};

export const SCORE_WORD = ['', 'Weak', 'Mixed', 'Good', 'Strong'] as const;

const toneFill = { bad: 'bg-bad', warn: 'bg-warn', ok: 'bg-ok' } as const;
const toneText = { bad: 'text-bad-text', warn: 'text-warn-text', ok: 'text-ok-text' } as const;
const toneSelected = {
  bad: 'border-bad/60 bg-bad-soft text-bad-text',
  warn: 'border-warn/60 bg-warn-soft text-warn-text',
  ok: 'border-ok/60 bg-ok-soft text-ok-text',
} as const;

export function RecommendationBadge({
  value,
  className,
  prefix,
}: {
  value: Recommendation;
  className?: string;
  prefix?: string;
}) {
  const r = RECOMMENDATIONS.find((x) => x.value === value) ?? RECOMMENDATIONS[2];
  return (
    <span
      data-testid="recommendation"
      className={cn(
        'inline-flex h-5 items-center gap-1 rounded-[4px] border px-1.5 text-2xs font-medium whitespace-nowrap',
        r && toneSelected[r.tone],
        className,
      )}
    >
      {prefix && <span className="font-normal opacity-80">{prefix} </span>}
      {r?.label}
    </span>
  );
}

export function ScoreBars({
  scores,
  dimensions,
}: {
  scores: ReportAssessment['scores'];
  dimensions: readonly Dimension[];
}) {
  const rows = dimensions.flatMap((d) => {
    const s = scores.find((x) => x.dimension === d);
    return s ? [s] : [];
  });
  return (
    <ul className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2" data-testid="score-bars">
      {rows.map((s) => {
        const tone = s.score >= 3 ? 'ok' : s.score === 2 ? 'warn' : 'bad';
        return (
          <li key={s.dimension}>
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="font-medium">{DIMENSION_LABEL[s.dimension]}</span>
              <span className="text-fg-muted tabular">
                <span className="font-semibold text-fg">{s.score}</span>/4
              </span>
            </div>
            <meter
              className="sr-only"
              min={1}
              max={4}
              value={s.score}
              aria-label={`${DIMENSION_LABEL[s.dimension]}: ${s.score} of 4, ${SCORE_WORD[s.score] ?? ''}`}
            />
            <div className="mt-1 grid grid-cols-4 gap-1" aria-hidden>
              {[1, 2, 3, 4].map((i) => (
                <span
                  key={i}
                  className={cn('h-1 rounded-full', i <= s.score ? toneFill[tone] : 'bg-surface-3')}
                />
              ))}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function RecommendationScale({ value }: { value: Recommendation }) {
  const current = RECOMMENDATIONS.find((r) => r.value === value) ?? RECOMMENDATIONS[2];
  return (
    <div>
      <p className="text-2xs font-medium tracking-wider text-fg-subtle uppercase">Recommendation</p>
      <p
        className={cn(
          'mt-1 text-xl font-semibold tracking-tight',
          current && toneText[current.tone],
        )}
      >
        {current?.label}
      </p>
      <ol
        className="mt-3 grid grid-cols-5 gap-1"
        aria-label="Recommendation scale, from no hire to strong hire"
      >
        {RECOMMENDATIONS.map((r) => {
          const selected = r.value === value;
          return (
            <li
              key={r.value}
              aria-current={selected ? 'true' : undefined}
              className={cn(
                'flex min-h-9 items-center justify-center gap-1 rounded-md border px-1 text-center text-2xs leading-tight font-medium max-sm:flex-col max-sm:gap-0.5 max-sm:py-1 sm:text-xs',
                selected ? toneSelected[r.tone] : 'border-border bg-surface-2 text-fg-subtle',
              )}
            >
              {selected && (
                <CheckIcon className="size-3.5 shrink-0" strokeWidth={2.5} aria-hidden />
              )}
              <span>{r.label}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

type ItemText = ComponentType<{ children: string; className?: string }>;

function DimensionMeter({
  dimension,
  score,
  evidence,
  Text,
}: {
  dimension: Dimension;
  score: number;
  evidence: string;
  Text: ItemText;
}) {
  const tone = score >= 3 ? 'ok' : score === 2 ? 'warn' : 'bad';
  return (
    <li className="grid gap-x-6 gap-y-1.5 py-3.5 sm:grid-cols-[200px_minmax(0,1fr)]">
      <div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-sm font-medium">{DIMENSION_LABEL[dimension]}</span>
          <span className="text-xs text-fg-muted tabular">
            <span className="font-semibold text-fg">{score}</span>/4 · {SCORE_WORD[score] ?? ''}
          </span>
        </div>
        <meter
          className="sr-only"
          min={1}
          max={4}
          value={score}
          aria-label={`${DIMENSION_LABEL[dimension]}: ${score} of 4, ${SCORE_WORD[score] ?? ''}`}
        />
        <div className="mt-2 grid grid-cols-4 gap-1" aria-hidden>
          {[1, 2, 3, 4].map((i) => (
            <span
              key={i}
              className={cn('h-1.5 rounded-full', i <= score ? toneFill[tone] : 'bg-surface-3')}
            />
          ))}
        </div>
      </div>
      <Text className="text-sm leading-relaxed text-fg-muted">{evidence}</Text>
    </li>
  );
}

function ListBlock({
  title,
  items,
  kind,
  Text,
}: {
  title: string;
  items: string[];
  kind: 'plus' | 'minus';
  Text: ItemText;
}) {
  const Icon = kind === 'plus' ? PlusIcon : MinusIcon;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      {items.length === 0 ? (
        <p className="px-4 py-3 text-sm text-fg-muted">Nothing noted.</p>
      ) : (
        <ul className="space-y-2.5 px-4 py-3.5">
          {items.map((s) => (
            <li key={s} className="flex gap-2.5 text-sm leading-relaxed">
              <span
                className={cn(
                  'mt-0.5 flex size-4.5 shrink-0 items-center justify-center rounded-full',
                  kind === 'plus' ? 'bg-ok-soft text-ok-text' : 'bg-warn-soft text-warn-text',
                )}
                aria-hidden
              >
                <Icon className="size-3" strokeWidth={2.5} />
              </span>
              <Text className="min-w-0 [&>p]:inline">{s}</Text>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function plannedTime({ plannedMin, addedMin }: Report['stats']): string | undefined {
  if (!plannedMin) return undefined;
  return addedMin
    ? `${plannedMin} min planned, ${addedMin} min added`
    : `${plannedMin} min planned`;
}

/**
 * Stats strip; works for any report status because stats are always present. `room`: read by
 * the host, so the interviewer's messages are the reader's own. The run figures are null for a
 * quant pad (whose report normally gets `QuantStatsStrip`); their tiles are left out then.
 */
export function StatsStrip({
  stats,
  room,
  problems = [],
}: {
  stats: Report['stats'];
  room?: boolean;
  problems?: Report['problems'];
}) {
  const runTiles = stats.runs !== null;
  const tiles: { label: string; value: ReactNode; sub?: string }[] = [
    { label: 'Duration', value: formatDuration(stats.durationSec), sub: plannedTime(stats) },
    ...(runTiles ? codingTiles(stats, problems) : []),
    {
      label: 'Messages',
      value: stats.candidateMessages + stats.interviewerMessages,
      sub: room
        ? `${stats.candidateMessages} candidate · ${stats.interviewerMessages} you`
        : `${stats.candidateMessages} you · ${stats.interviewerMessages} interviewer`,
    },
  ];
  return (
    <dl
      className={cn(
        'grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-3',
        runTiles && 'lg:grid-cols-5',
      )}
    >
      {tiles.map((t, i) => (
        <div
          key={t.label}
          className={cn(
            'bg-surface px-4 py-3',
            i === tiles.length - 1 && 'col-span-2 sm:col-span-1',
          )}
        >
          <dt className="text-xs text-fg-muted">{t.label}</dt>
          <dd className="mt-1 text-lg font-semibold tabular">{t.value}</dd>
          {t.sub && (
            <dd className="mt-0.5 truncate text-2xs text-fg-subtle tabular" title={t.sub}>
              {t.sub}
            </dd>
          )}
        </div>
      ))}
    </dl>
  );
}

/** The problems of a room that used several, each with its own result. */
export function ProblemsUsed({ problems }: { problems: Report['problems'] }) {
  if (problems.length === 0) return null;
  return (
    <section aria-labelledby="problems-used-heading" data-testid="problems-used">
      <h2 id="problems-used-heading" className="text-sm font-semibold">
        Problems in this interview
      </h2>
      <ol className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
        {problems.map((p) => (
          <li key={p.slug} className="flex min-w-0 items-center gap-1.5">
            {p.solved ? (
              <CircleCheckIcon className="size-4 shrink-0 text-ok" aria-hidden />
            ) : (
              <CircleDashedIcon className="size-4 shrink-0 text-fg-subtle" aria-hidden />
            )}
            <SourceLink href={problemHref(p.slug)}>{p.title}</SourceLink>
            <span className={cn('text-xs', p.solved ? 'text-ok-text' : 'text-fg-muted')}>
              {p.solved ? 'Solved' : 'Not solved'}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function codingTiles(
  stats: Report['stats'],
  problems: Report['problems'],
): { label: string; value: ReactNode; sub?: string }[] {
  const over = problems.length > 1 ? `over ${problems.length} problems` : undefined;
  return [
    {
      label: 'Result',
      sub: over && stats.accepted !== null ? 'of the last problem' : undefined,
      value:
        stats.accepted === null ? (
          '—'
        ) : stats.accepted ? (
          <span className="inline-flex items-center gap-1.5 text-ok-text">
            <CircleCheckIcon className="size-4.5 text-ok" aria-hidden /> Solved
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-fg-muted">
            <CircleDashedIcon className="size-4.5 text-fg-subtle" aria-hidden /> Not solved
          </span>
        ),
    },
    { label: 'Runs', value: stats.runs, sub: over },
    { label: 'Submissions', value: stats.submissions, sub: over },
  ];
}

export function QuantStatsStrip({ stats, quant }: { stats: Report['stats']; quant: QuantReport }) {
  const f = roundFigures(quant);
  const hosted = quant.mode === 'hosted';
  const tiles: { label: string; value: ReactNode; sub?: string }[] = [
    { label: 'Duration', value: formatDuration(stats.durationSec) },
    hosted
      ? { label: 'Asked', value: f.posed, sub: hostedAskedDetail(f) }
      : {
          label: 'Answered',
          value: `${f.answered} of ${f.total}`,
          sub: answeredDetail(f),
        },
    {
      label: 'Mean score',
      value: f.meanScore === null ? '—' : scoreView(f.meanScore).label,
      sub: hosted
        ? f.judged
          ? `over ${plural(f.judged, 'verdict')} of yours`
          : 'no verdict given'
        : f.judged
          ? `over ${plural(f.judged, 'judged answer')}`
          : 'no answer judged',
    },
    {
      label: hosted ? 'Hints given' : 'Hints used',
      value: f.hintsGiven,
      sub: f.hintsAvailable ? `${f.hintsAvailable} written for these questions` : undefined,
    },
    {
      label: 'Messages',
      value: stats.candidateMessages + stats.interviewerMessages,
      sub: hosted
        ? `${stats.candidateMessages} candidate · ${stats.interviewerMessages} you`
        : `${stats.candidateMessages} you · ${stats.interviewerMessages} interviewer`,
    },
  ];
  return (
    <dl
      className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-3 lg:grid-cols-5"
      data-testid="quant-stats"
    >
      {tiles.map((t, i) => (
        <div
          key={t.label}
          className={cn(
            'bg-surface px-4 py-3',
            i === tiles.length - 1 && 'col-span-2 sm:col-span-1',
          )}
        >
          <dt className="text-xs text-fg-muted">{t.label}</dt>
          <dd className="mt-1 text-lg font-semibold tabular">{t.value}</dd>
          {t.sub && (
            <dd className="mt-0.5 line-clamp-2 text-2xs text-fg-subtle tabular" title={t.sub}>
              {t.sub}
            </dd>
          )}
        </div>
      ))}
    </dl>
  );
}

function Notice({
  icon,
  title,
  children,
  action,
}: {
  icon: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <Card className="flex items-start gap-3 px-4 py-5 sm:px-5">
      <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface-2 text-fg-subtle">
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-medium">{title}</p>
        {children && <div className="mt-0.5 text-sm text-fg-muted">{children}</div>}
        {action && <div className="mt-3">{action}</div>}
      </div>
    </Card>
  );
}

export const LIMIT_RESETS = 'It resets at midnight UTC.';

const isNothingToAssess = (e: unknown) =>
  e instanceof ApiRequestError && e.code === 'nothing_to_assess';

export function useRequestAssessment(padId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.requestAssessment(padId),
    onSuccess: (r) => {
      qc.setQueryData(qk.report(padId), r);
      // A stage's interview page shows the state of its report too.
      void qc.invalidateQueries({ queryKey: ['interview'] });
    },
    onError: (e) => {
      if (isNothingToAssess(e)) return;
      if (e instanceof ApiRequestError && e.code === 'ai_limit_reached')
        void qc.invalidateQueries({ queryKey: qk.report(padId) });
      toast.error('Could not start the assessment', { description: errorMessage(e) });
    },
  });
}

function RoomAssessmentOffer({ pad }: { pad: PadDetail }) {
  const padId = pad.pad.id;
  const ask = useRequestAssessment(padId);
  const key = useAiKey();
  const state = key.data?.state;
  const quant = pad.pad.format === 'quant';
  const body = quant
    ? 'The AI reads the chat, the scratchpad, the questions you asked with your verdicts, and your notes, and writes its own assessment of the candidate. It never changes your verdicts. It is a second opinion for you: nobody else sees it.'
    : 'The AI reads the chat, the code history, the runs and your notes, and writes its own assessment of the candidate. It is a second opinion for you: nobody else sees it.';
  if (isNothingToAssess(ask.error))
    return (
      <Notice icon={<BotOffIcon className="size-4" />} title="Nothing to assess">
        No question was asked, the candidate wrote nothing in the chat and the scratchpad is empty,
        so there is nothing for the AI to read.
      </Notice>
    );
  if (state && state !== 'active')
    return (
      <AiKeyPrompt
        testId="assessment-key-prompt"
        state={state}
        title="Want a second opinion on this interview?"
        onSaved={() => ask.mutate()}
        className="bg-surface px-5 py-5"
      >
        {body} It runs on your own AI API key.
      </AiKeyPrompt>
    );
  return (
    <Notice
      icon={<SparklesIcon className="size-4" />}
      title="Want a second opinion on this interview?"
      action={
        <Button
          size="sm"
          variant="primary"
          onClick={() => ask.mutate()}
          disabled={ask.isPending}
          data-testid="request-assessment"
        >
          {ask.isPending ? <Spinner /> : <SparklesIcon />} Write an AI assessment
        </Button>
      }
    >
      {body}
    </Notice>
  );
}

function NoAssessment({ report, pad }: { report: Report; pad: PadDetail }) {
  const owner = pad.role === 'owner';
  const ask = useRequestAssessment(pad.pad.id);
  const why =
    report.assessmentUnavailable ?? (pad.pad.interviewer.enabled ? 'failed' : 'interviewer_off');
  const below = 'Stats, transcript and playback are below.';
  if (report.assessmentLimit)
    return (
      <Notice
        icon={<GaugeIcon className="size-4" />}
        title="Your daily AI limit is reached, so there is no assessment yet"
        action={
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="primary">
              <Link href="/settings/ai-key">Open the AI key settings</Link>
            </Button>
            <Button size="sm" onClick={() => ask.mutate()} disabled={ask.isPending}>
              {ask.isPending ? <Spinner /> : <RotateCwIcon />} Try again
            </Button>
          </div>
        }
      >
        {report.assessmentLimit} {LIMIT_RESETS} {below}
      </Notice>
    );
  if (why === 'not_requested') return <RoomAssessmentOffer pad={pad} />;
  if (why === 'interviewer_off')
    return (
      <Notice icon={<BotOffIcon className="size-4" />} title="No AI assessment">
        The AI interviewer was off, so there is no written assessment. {below}
      </Notice>
    );
  if (why === 'failed')
    return (
      <Notice
        icon={
          report.status === 'failed' ? (
            <CircleAlertIcon className="size-4 text-bad" />
          ) : (
            <BotOffIcon className="size-4" />
          )
        }
        title={
          report.status === 'failed' ? 'The assessment could not be generated' : 'No AI assessment'
        }
        action={
          owner && (
            <Button
              size="sm"
              variant="primary"
              onClick={() => ask.mutate()}
              disabled={ask.isPending}
            >
              {ask.isPending ? <Spinner /> : <RotateCwIcon />}{' '}
              {report.status === 'failed' ? 'Try again' : 'Write the assessment'}
            </Button>
          )
        }
      >
        {report.status === 'failed'
          ? 'Something went wrong while it was being written.'
          : 'No assessment was produced for this interview.'}{' '}
        {below}
      </Notice>
    );
  const rejected = why === 'key_rejected';
  if (!owner)
    return (
      <Notice icon={<BotOffIcon className="size-4" />} title="No AI assessment yet">
        {rejected
          ? 'The AI provider rejected the pad owner’s API key, so the assessment could not be written.'
          : 'The assessment runs on the pad owner’s own AI API key, and they have not added one.'}{' '}
        {below}
      </Notice>
    );
  return (
    <AiKeyPrompt
      testId="assessment-key-prompt"
      state={rejected ? 'rejected' : 'missing'}
      title={
        rejected
          ? 'Your API key was rejected, so there is no assessment yet'
          : 'Get a written assessment of this interview'
      }
      action={rejected ? 'Update key' : 'Add API key'}
      dialogTitle={rejected ? 'Update your API key' : undefined}
      onSaved={() => ask.mutate()}
      className="bg-surface px-5 py-5"
    >
      The assessment runs on your own AI API key (Anthropic, OpenAI, Google Gemini or OpenRouter).
      Add it and the interviewer reviews this session right away. {below}
    </AiKeyPrompt>
  );
}

const SLOW_MS = 2 * 60_000;

/** Stops promising "under a minute" to someone who has already waited longer. */
export function PendingHint() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(t);
  }, []);
  return slow
    ? 'This one is taking longer than usual. You can leave this page and come back later.'
    : 'This usually takes under a minute; the page updates by itself.';
}

export function Assessment({
  report,
  pad,
  dimensions = REPORT_DIMENSIONS,
  Text = Markdown,
  next,
}: {
  report: Report;
  pad: PadDetail;
  /** What to do next, under "To work on" or, with no assessment, in its place. */
  next?: ReactNode;
  dimensions?: readonly ReportDimension[];
  Text?: ItemText;
}) {
  if (report.status === 'pending') {
    return (
      <Notice icon={<Spinner className="text-accent-text" />} title="Writing your assessment…">
        {pad.pad.kind === 'room' ? 'The AI' : 'The interviewer'} is reviewing the session.{' '}
        <PendingHint />
      </Notice>
    );
  }
  const a = report.assessment;
  if (!a)
    return (
      <>
        <div className="print:hidden">
          <NoAssessment report={report} pad={pad} />
        </div>
        {next}
      </>
    );
  const scores = dimensions.flatMap((d) => {
    const s = a.scores.find((x) => x.dimension === d);
    return s ? [{ ...s, dimension: d }] : [];
  });
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <Card aria-labelledby="assessment-heading">
        <CardHeader>
          <CardTitle id="assessment-heading">Assessment</CardTitle>
        </CardHeader>
        <div className="px-4 pt-4 pb-5 sm:px-5">
          <RecommendationScale value={a.recommendation} />
          <Text className="mt-5 text-base leading-relaxed">{a.summary}</Text>
        </div>
        <div className="border-t border-border px-4 sm:px-5">
          <ul className="divide-y divide-border">
            {scores.map((s) => (
              <DimensionMeter
                key={s.dimension}
                dimension={s.dimension}
                score={s.score}
                evidence={s.evidence}
                Text={Text}
              />
            ))}
          </ul>
        </div>
      </Card>
      <div className="space-y-4">
        <ListBlock title="Strengths" items={a.strengths} kind="plus" Text={Text} />
        <ListBlock title="To work on" items={a.improvements} kind="minus" Text={Text} />
        {next}
      </div>
    </div>
  );
}
