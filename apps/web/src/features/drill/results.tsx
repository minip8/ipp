'use client';
import {
  DRILL_CATEGORY_INFO,
  type DrillCategory,
  type DrillCategoryResult,
  type DrillConfig,
  type DrillRun,
  isFullMix,
} from '@ipp/contracts';
import {
  CheckIcon,
  PlayIcon,
  RotateCwIcon,
  SlidersHorizontalIcon,
  TrophyIcon,
  XIcon,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { ResultHeading } from '@/features/minigames/shell/kit';
import { RunDate } from '@/features/minigames/shell/past-run';
import { type RunSaver, SaveNote } from '@/features/minigames/shell/run-saver';
import { formatClock, formatPercent, plural } from '@/lib/format';
import { cn } from '@/lib/utils';
import {
  type Answered,
  answerDisplay,
  type CategorySummary,
  estimateRange,
  formatPace,
  formatSeconds,
  runAccuracy,
  setupLabel,
  summarize,
} from './logic';

export interface FinishedRun {
  config: DrillConfig;
  answers: Answered[];
  elapsedMs: number;
  endedBy: 'time' | 'stop';
}

function Stat({
  label,
  value,
  tone,
  testId,
}: {
  label: string;
  value: string | number;
  tone?: 'ok' | 'bad';
  testId?: string;
}) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1.5 text-xs text-fg-muted">
        {tone && (
          <span
            aria-hidden
            className={cn('size-1.5 rounded-full', tone === 'ok' ? 'bg-ok' : 'bg-bad')}
          />
        )}
        {label}
      </dt>
      <dd className="mt-0.5 text-lg font-semibold tabular" data-testid={testId}>
        {value}
      </dd>
    </div>
  );
}

function DrillSaveNote({
  saver,
  config,
  bestScore,
}: {
  saver: RunSaver | null;
  config: DrillConfig;
  bestScore: number | null;
}) {
  const full = isFullMix(config);
  if (!saver)
    return (
      <p className="text-sm text-fg-muted">Nothing was answered, so this run was not saved.</p>
    );
  if (saver.state.status !== 'saved') return <SaveNote saver={saver} />;
  return (
    <p className="flex items-start gap-1.5 text-sm text-fg-muted" role="status">
      <CheckIcon className="mt-0.5 size-3.5 shrink-0 text-ok" aria-hidden />
      <span>
        Saved to your history.
        {!full
          ? ' Not every category was on, so it does not count towards a best.'
          : !saver.state.data.newBest && bestScore !== null
            ? ` Your best here is ${bestScore}.`
            : ''}
      </span>
    </p>
  );
}

function CategoryTable({
  rows,
  slowest = null,
  onDrill,
}: {
  /** Without `meanMs` for a past run: what is stored has no times. */
  rows: (DrillCategoryResult & Partial<Pick<CategorySummary, 'meanMs'>>)[];
  slowest?: string | null;
  /** Starts a run on that category alone. Left out when the run was one already. */
  onDrill?: (category: DrillCategory) => void;
}) {
  const timed = rows.some((r) => r.meanMs !== undefined);
  return (
    <table className="w-full text-sm" data-testid="drill-categories">
      <thead>
        <tr className="text-xs text-fg-muted">
          <th scope="col" className="py-2 pl-4 text-left font-medium">
            Category
          </th>
          <th scope="col" className="px-1.5 py-2 text-right font-medium sm:px-2">
            Right
          </th>
          <th scope="col" className="px-1.5 py-2 text-right font-medium sm:px-2">
            Wrong
          </th>
          <th
            scope="col"
            className={cn('px-1.5 py-2 text-right font-medium sm:px-2', !timed && 'pr-4 sm:pr-4')}
          >
            Skipped
          </th>
          {timed && (
            <th scope="col" className="py-2 pr-4 pl-2 text-right font-medium">
              <span className="max-sm:hidden">Time each</span>
              <span className="sm:hidden">Each</span>
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.category} className="border-t border-border">
            <th scope="row" className="py-2 pl-4 text-left font-medium">
              <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                {DRILL_CATEGORY_INFO[r.category].label}
                {r.category === slowest && <Badge tone="warn">Slowest</Badge>}
                {onDrill && (
                  <Button
                    variant="secondary"
                    size="xs"
                    className="touch-hit"
                    aria-label={`Drill this: ${DRILL_CATEGORY_INFO[r.category].label}`}
                    onClick={() => onDrill(r.category)}
                  >
                    Drill this
                  </Button>
                )}
              </span>
            </th>
            <td className="px-1.5 py-2 text-right tabular sm:px-2">{r.correct}</td>
            <td className="px-1.5 py-2 text-right tabular sm:px-2">{r.wrong}</td>
            <td className={cn('px-1.5 py-2 text-right tabular sm:px-2', !timed && 'pr-4 sm:pr-4')}>
              {r.skipped}
            </td>
            {r.meanMs !== undefined && (
              <td className="py-2 pr-4 pl-1.5 text-right whitespace-nowrap text-fg-muted tabular sm:pl-2">
                {formatSeconds(r.meanMs)}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ReviewItem({ a }: { a: Answered }) {
  const q = a.question;
  const range = estimateRange(q);
  return (
    <li className="flex flex-col gap-1 px-4 py-2.5">
      <span className="min-w-0 flex-1">
        <span className="font-medium tabular">{q.text}</span>
        {q.ask && <span className="ml-2 text-xs text-fg-muted">{q.ask}</span>}
      </span>
      <span className="flex flex-wrap items-baseline gap-x-3 text-sm">
        {a.typed === null ? (
          <span className="text-fg-muted">Skipped</span>
        ) : (
          <span className="inline-flex items-center gap-1 text-bad-text tabular">
            <XIcon className="size-3.5 shrink-0 self-center" strokeWidth={2.5} aria-hidden />
            <span className="sr-only">You answered </span>
            <span className="line-through decoration-bad/60">{a.typed}</span>
          </span>
        )}
        <span className="inline-flex items-center gap-1 font-medium text-ok-text tabular">
          <CheckIcon className="size-3.5 shrink-0 self-center" strokeWidth={2.5} aria-hidden />
          <span className="sr-only">Answer: </span>
          {answerDisplay(q)}
        </span>
        {range && (
          <span className="text-xs text-fg-muted tabular">
            accepted {range[0]} to {range[1]}
          </span>
        )}
      </span>
    </li>
  );
}

export function DrillResults({
  run,
  saver,
  bestScore,
  onPlayAgain,
  onDrill,
  onChangeSetup,
}: {
  run: FinishedRun;
  /** Null for a run with nothing to save. */
  saver: RunSaver | null;
  bestScore: number | null;
  onPlayAgain: () => void;
  onDrill: (category: DrillCategory) => void;
  onChangeSetup: () => void;
}) {
  const s = summarize(run.answers, run.elapsedMs);
  const newBest = saver?.state.status === 'saved' && saver.state.data.newBest;
  return (
    <div
      className="grid items-start gap-x-6 gap-y-4 lg:grid-cols-[minmax(0,1fr)_360px]"
      data-testid="drill-results"
    >
      <div className="min-w-0 space-y-4">
        <Card className="p-4 sm:p-5">
          <div className="flex flex-col gap-x-10 gap-y-4 sm:flex-row sm:items-end">
            <div>
              <ResultHeading className="text-sm text-fg-muted">Score</ResultHeading>
              <p className="flex items-center gap-3">
                <span
                  className="text-4xl font-semibold tracking-tight tabular"
                  data-testid="drill-result-score"
                >
                  {s.score}
                </span>
                {newBest && (
                  <Badge tone="ok" className="h-6 px-2 text-xs" data-testid="drill-new-best">
                    <TrophyIcon />
                    New best
                  </Badge>
                )}
              </p>
            </div>
            <dl className="grid flex-1 grid-cols-5 gap-x-3 sm:gap-x-6">
              <Stat label="Right" value={s.correct} tone="ok" testId="drill-correct" />
              <Stat label="Wrong" value={s.wrong} tone="bad" testId="drill-wrong" />
              <Stat label="Skipped" value={s.skipped} testId="drill-skipped" />
              <Stat label="Accuracy" value={formatPercent(s.accuracy)} testId="drill-accuracy" />
              <Stat
                label="Per min"
                value={s.perMinute === null ? '—' : formatPace(s.perMinute)}
                testId="drill-pace"
              />
            </dl>
          </div>
          <p className="mt-4 text-xs text-fg-muted">
            A right answer scores a point and a wrong one loses one.{' '}
            {run.endedBy === 'stop'
              ? `Stopped after ${formatClock(run.elapsedMs / 1000)}.`
              : `Ran the full ${formatClock(run.config.durationSec)}.`}
          </p>
          <div className="mt-4">
            <DrillSaveNote saver={saver} config={run.config} bestScore={bestScore} />
          </div>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <Button variant="primary" size="lg" onClick={onPlayAgain}>
              <RotateCwIcon />
              Play again
            </Button>
            <Button variant="secondary" size="lg" onClick={onChangeSetup}>
              <SlidersHorizontalIcon />
              Change setup
            </Button>
          </div>
        </Card>

        {s.byCategory.length > 0 && (
          <Card aria-labelledby="drill-breakdown-heading">
            <CardHeader>
              <CardTitle id="drill-breakdown-heading">By category</CardTitle>
            </CardHeader>
            <CategoryTable
              rows={s.byCategory}
              slowest={s.slowest}
              onDrill={run.config.categories.length > 1 ? onDrill : undefined}
            />
          </Card>
        )}
      </div>
      <Card aria-labelledby="drill-review-heading" className="min-w-0 lg:sticky lg:top-20">
        <CardHeader>
          <CardTitle id="drill-review-heading">To review</CardTitle>
          {s.review.length > 0 && (
            <span className="text-xs text-fg-subtle tabular">
              {plural(s.review.length, 'question')}
            </span>
          )}
        </CardHeader>
        {s.review.length === 0 ? (
          <p className="px-4 py-4 text-sm text-fg-muted">
            {run.answers.length === 0
              ? 'No questions were answered.'
              : 'Nothing to review: every answer was right.'}
          </p>
        ) : (
          <ul className="divide-y divide-border" data-testid="drill-review">
            {s.review.map((a) => (
              <ReviewItem key={a.question.index} a={a} />
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

/** A run from the history: what is stored of it is counts, not its questions. */
export function PastDrillRun({
  run,
  onPlay,
  onDrill,
}: {
  run: DrillRun;
  onPlay: () => void;
  onDrill: (category: DrillCategory) => void;
}) {
  return (
    <div className="max-w-3xl space-y-4" data-testid="drill-past-run">
      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-x-10 gap-y-4 sm:flex-row sm:items-end">
          <div>
            <ResultHeading className="text-sm text-fg-muted">Score</ResultHeading>
            <p className="text-4xl font-semibold tracking-tight tabular">{run.score}</p>
          </div>
          <dl className="grid flex-1 grid-cols-4 gap-x-3 sm:gap-x-6">
            <Stat label="Right" value={run.correct} tone="ok" />
            <Stat label="Wrong" value={run.wrong} tone="bad" />
            <Stat label="Skipped" value={run.skipped} />
            <Stat label="Accuracy" value={formatPercent(runAccuracy(run))} />
          </dl>
        </div>
        <p className="mt-4 text-sm">{setupLabel(run.config)}</p>
        <RunDate at={run.finishedAt} />
        <Button variant="primary" size="lg" className="mt-5 max-sm:w-full" onClick={onPlay}>
          <PlayIcon />
          Play this setup
        </Button>
      </Card>
      {run.byCategory.length > 0 && (
        <Card aria-labelledby="drill-breakdown-heading">
          <CardHeader>
            <CardTitle id="drill-breakdown-heading">By category</CardTitle>
          </CardHeader>
          <CategoryTable
            rows={run.byCategory}
            onDrill={run.config.categories.length > 1 ? onDrill : undefined}
          />
        </Card>
      )}
    </div>
  );
}
