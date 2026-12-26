'use client';
import type { Message, QuantQuestionReview, QuantReport } from '@ipp/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  CheckIcon,
  ChevronRightIcon,
  ClockIcon,
  LightbulbIcon,
  MessageCircleQuestionIcon,
  PlayIcon,
} from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { DifficultyBadge, toneText } from '@/components/domain';
import { MathMarkdown } from '@/components/math-markdown';
import { SourceLink } from '@/components/source-link';
import { InlineError } from '@/components/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import {
  EMPTY_VERDICT,
  hintsSummary,
  OWN_QUESTION,
  TYPE_LABEL,
  verdictOf,
} from '@/features/quant-room/logic';
import { VerdictForm } from '@/features/quant-room/verdict-form';
import { questionHref } from '@/features/quiz/bank-logic';
import { api } from '@/lib/api';
import { formatClock, plural } from '@/lib/format';
import { qk } from '@/lib/queries';
import { cn } from '@/lib/utils';
import { GameReview } from './game-review';
import {
  HOSTED_STATUS_LABEL,
  hintsLabel,
  STATUS_LABEL,
  STATUS_TONE,
  saidDuring,
  scoreView,
  timeLabel,
} from './quant-logic';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h4 className="mb-1 text-2xs font-medium tracking-wider text-fg-subtle uppercase">{title}</h4>
      {children}
    </div>
  );
}

function Solution({ q }: { q: QuantQuestionReview }) {
  return (
    <div className="space-y-4 rounded-md border border-border bg-surface-2/60 px-4 py-3.5">
      <Section
        title={q.type === 'game' ? 'Before anything was shown' : q.own ? 'Your answer' : 'Solution'}
      >
        <div data-testid="review-solution">
          {q.type === 'game' ? (
            <p className="text-sm leading-relaxed tabular">{q.solution}</p>
          ) : (
            <MathMarkdown className="text-sm leading-relaxed">
              {q.unit && q.type === 'numeric' && !q.solution.endsWith(q.unit)
                ? `${q.solution} (${q.unit})`
                : q.solution}
            </MathMarkdown>
          )}
        </div>
      </Section>
      {q.keyPoints.length > 0 && (
        <Section title="Key points">
          <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed marker:text-fg-subtle">
            {q.keyPoints.map((k) => (
              <li key={k}>
                <MathMarkdown className="[&>p]:inline">{k}</MathMarkdown>
              </li>
            ))}
          </ul>
        </Section>
      )}
      {q.explanation && (
        <Section title="Explanation">
          <MathMarkdown className="text-sm leading-relaxed text-fg-muted">
            {q.explanation}
          </MathMarkdown>
        </Section>
      )}
    </div>
  );
}

/** A quant room's host gives a verdict the question never got (allowed after the end). */
function GiveVerdict({ padId, index }: { padId: string; index: number }) {
  const qc = useQueryClient();
  const [draft, setDraft] = useState(EMPTY_VERDICT);
  const save = useMutation({
    mutationFn: () => {
      const v = verdictOf(draft);
      if (!v) throw new Error('Choose a score first.');
      return api.setVerdict(padId, index, v);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.report(padId) });
      void qc.invalidateQueries({ queryKey: qk.hostView(padId), exact: true });
    },
  });
  return (
    <div
      className="space-y-2 rounded-md border border-dashed border-border-strong px-4 py-3 print:hidden"
      data-testid="give-verdict"
    >
      <p className="text-sm text-fg-muted">
        You gave no verdict on this answer. You can still give one.
      </p>
      <VerdictForm
        value={draft}
        onChange={setDraft}
        idPrefix={`report-verdict-${index}`}
        allowNone={false}
      />
      <InlineError error={save.error} />
      <Button
        size="sm"
        variant="primary"
        disabled={draft.score === null || save.isPending}
        onClick={() => save.mutate()}
        data-testid="save-report-verdict"
      >
        {save.isPending ? <Spinner /> : <CheckIcon />} Save verdict
      </Button>
    </div>
  );
}

/** The candidate's own words while the question was open; the playback has the whole exchange. */
function Said({
  q,
  messages,
  mine,
  onPlay,
}: {
  q: QuantQuestionReview;
  messages: readonly Message[];
  mine: boolean;
  onPlay?: (at: number) => void;
}) {
  const from = q.posedAt;
  if (from === null) return null;
  const said = saidDuring(q, messages);
  return (
    <div className="flex flex-wrap items-start gap-x-3 gap-y-2" data-testid="review-said">
      {said.length === 0 ? (
        <p className="min-w-0 flex-1 text-sm text-fg-muted">
          Nothing was written in the chat while this was open.
        </p>
      ) : (
        <details className="group min-w-0 flex-1 basis-64">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 text-sm font-medium select-none [&::-webkit-details-marker]:hidden">
            <ChevronRightIcon
              className="size-4 shrink-0 text-fg-subtle transition-transform group-open:rotate-90"
              aria-hidden
            />
            {mine ? 'What you said' : 'What the candidate said'}
            <span className="text-xs font-normal text-fg-subtle tabular">{said.length}</span>
          </summary>
          <ul className="mt-2 space-y-2 border-l-2 border-border pl-3">
            {said.map((m) => (
              <li key={m.id} className="text-sm leading-relaxed">
                <time dateTime={m.createdAt} className="mr-2 text-2xs text-fg-subtle tabular">
                  {formatClock((Date.parse(m.createdAt) - Date.parse(from)) / 1000)}
                </time>
                <span className="break-words whitespace-pre-wrap">{m.text}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
      {onPlay && (
        <Button size="xs" className="max-lg:h-9" onClick={() => onPlay(Date.parse(from))}>
          <PlayIcon /> Play from here
        </Button>
      )}
    </div>
  );
}

type ChatRecord = {
  /** The candidate's messages. */
  said: readonly Message[];
  mine: boolean;
  onPlay?: (at: number) => void;
};

function QuestionReview({
  q,
  record,
  hosted,
  padId,
  canGiveVerdict,
}: {
  q: QuantQuestionReview;
  record?: ChatRecord;
  hosted: boolean;
  padId?: string;
  canGiveVerdict: boolean;
}) {
  const time = timeLabel(q);
  const score = q.verdict && scoreView(q.verdict.score);
  const reached = q.status !== 'not_reached';
  const bankHref = q.type === 'game' || q.own ? null : questionHref(q.topic, q.questionId);
  const head = (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <h3 className="font-medium">
        {!bankHref || !reached ? (
          `Question ${q.index + 1}`
        ) : (
          <SourceLink href={bankHref}>Question {q.index + 1}</SourceLink>
        )}
      </h3>
      <span className="text-sm text-fg-muted">· {q.own ? OWN_QUESTION : q.topicTitle}</span>
      {!q.own && <DifficultyBadge difficulty={q.difficulty} />}
      {hosted && q.type !== 'game' && !q.own && (
        <span className="rounded-[4px] border border-border px-1.5 text-2xs leading-[18px] text-fg-muted">
          {TYPE_LABEL[q.type]}
        </span>
      )}
      <Badge tone={STATUS_TONE[q.status]} data-testid="review-status">
        {(hosted ? HOSTED_STATUS_LABEL : STATUS_LABEL)[q.status]}
      </Badge>
      {score && (
        <span
          className={cn('ml-auto text-sm font-semibold tabular', toneText[score.tone])}
          data-testid="review-score"
        >
          {score.label}
        </span>
      )}
    </div>
  );
  if (!reached)
    return (
      <li data-testid="question-review" data-status={q.status}>
        <details className="group px-4 py-3.5 sm:px-5">
          <summary className="flex cursor-pointer list-none items-start gap-2 [&::-webkit-details-marker]:hidden">
            <ChevronRightIcon
              className="mt-1 size-4 shrink-0 text-fg-subtle transition-transform group-open:rotate-90"
              aria-hidden
            />
            <div className="min-w-0 flex-1">
              {head}
              <p className="mt-0.5 text-sm text-fg-muted">
                The round ended before this one. Open it to see the question and its solution.
              </p>
            </div>
          </summary>
          <div className="mt-3 space-y-3 pl-6">
            <MathMarkdown className="text-[14px] leading-relaxed">{q.prompt}</MathMarkdown>
            <Solution q={q} />
            {bankHref && (
              <p className="text-sm">
                <SourceLink href={bankHref}>Open in the question bank</SourceLink>
              </p>
            )}
          </div>
        </details>
      </li>
    );
  return (
    <li
      className="space-y-3 px-4 py-4 sm:px-5"
      data-testid="question-review"
      data-status={q.status}
    >
      {head}
      <div data-testid="review-prompt">
        <MathMarkdown className="text-[14px] leading-relaxed">{q.prompt}</MathMarkdown>
      </div>
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg-muted">
        {time && (
          <span className="inline-flex items-center gap-1.5 tabular" data-testid="review-time">
            <ClockIcon className="size-3.5 text-fg-subtle" aria-hidden />
            {time.label}
            {time.over && <span className="text-fg-subtle">(over time)</span>}
          </span>
        )}
        <span className="inline-flex items-center gap-1.5" data-testid="review-hints">
          <LightbulbIcon className="size-3.5 text-fg-subtle" aria-hidden />
          {hosted ? hintsSummary(q.hintRungs, 'in your own words') : hintsLabel(q)}
        </span>
        {hosted && q.followUpAsked && (
          <span className="inline-flex items-center gap-1.5" data-testid="review-follow-up">
            <MessageCircleQuestionIcon className="size-3.5 text-fg-subtle" aria-hidden />
            Follow-up asked
          </span>
        )}
      </p>
      {record && <Said q={q} messages={record.said} mine={record.mine} onPlay={record.onPlay} />}
      {q.verdict ? (
        <div className="rounded-md border border-border px-4 py-3" data-testid="review-verdict">
          <Section title={hosted ? 'Your verdict' : 'Interviewer’s verdict'}>
            {q.verdict.summary.trim() ? (
              <MathMarkdown className="text-sm leading-relaxed">{q.verdict.summary}</MathMarkdown>
            ) : (
              <p className="text-sm text-fg-muted">A score, with no note.</p>
            )}
          </Section>
        </div>
      ) : hosted && canGiveVerdict && padId ? (
        <GiveVerdict padId={padId} index={q.index} />
      ) : (
        <p className="text-sm text-fg-muted">No verdict was written for this answer.</p>
      )}
      {/* A host may print the report for the candidate: fair values and solutions stay out of it. */}
      <div className={cn('space-y-3', hosted && 'print:hidden')}>
        {q.game && <GameReview game={q.game} />}
        {(!q.own || q.solution) && <Solution q={q} />}
      </div>
    </li>
  );
}

export function QuantReview({
  quant,
  record,
  padId,
  canGiveVerdicts = false,
}: {
  quant: QuantReport;
  record?: ChatRecord;
  padId?: string;
  canGiveVerdicts?: boolean;
}) {
  const hosted = quant.mode === 'hosted';
  return (
    <Card aria-labelledby="quant-review-heading" data-testid="quant-review">
      <CardHeader>
        <CardTitle id="quant-review-heading">{hosted ? 'Questions asked' : 'Questions'}</CardTitle>
        <span className="text-xs text-fg-subtle tabular">
          {plural(quant.questions.length, 'question')}
        </span>
      </CardHeader>
      {quant.questions.length === 0 ? (
        <p className="px-4 py-6 text-sm text-fg-muted sm:px-5" data-testid="quant-review-empty">
          No question was asked in this interview. The chat, the scratchpad and your notes are
          below.
        </p>
      ) : (
        <ol className="divide-y divide-border">
          {quant.questions.map((q) => (
            <QuestionReview
              key={q.index}
              q={q}
              record={record}
              hosted={hosted}
              padId={padId}
              canGiveVerdict={canGiveVerdicts}
            />
          ))}
        </ol>
      )}
    </Card>
  );
}
