'use client';
import {
  type HistoryRow,
  historyRowKey,
  type Interview,
  type LocalRunDay,
  overallRecommendation,
  type PadSummary,
  STAGE_KIND_INFO,
} from '@ipp/contracts';
import {
  BookOpenIcon,
  CircleCheckIcon,
  CircleDashedIcon,
  CodeXmlIcon,
  FileTextIcon,
  FlagIcon,
  HistoryIcon,
  LayersIcon,
  PlayIcon,
  RotateCwIcon,
  UsersIcon,
} from 'lucide-react';
import Link from 'next/link';
import { type ReactNode, useState } from 'react';
import { DifficultyBadge, LanguageTag, PadTag } from '@/components/domain';
import { EmptyState } from '@/components/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { Tooltip } from '@/components/ui/tooltip';
import { DeletePadButton } from '@/features/delete-pad/delete-pad-dialog';
import { type DeleteTarget, interviewTarget } from '@/features/delete-pad/logic';
import {
  assessedStages,
  hubAction,
  interviewHref,
  reportsPending,
  stageLine,
  stagePosition,
} from '@/features/interview/logic';
import { STAGE_ICON } from '@/features/interview/stage-icon';
import { RecommendationBadge } from '@/features/report/scorecard';
import { roomNote } from '@/features/room/logic';
import { formatDateTime, formatDuration, formatRelative, plural } from '@/lib/format';
import { interviewsHref, problemHref } from '@/lib/track';
import { cn } from '@/lib/utils';
import { MODE_LABEL, RUN_VERDICT } from '@/lib/verdict';
import { canEnd, EndRowDialog, isSoloRow } from './end-row-dialog';
import { canOpenReport, type EditorRow, padName, rowLength, rowPending } from './logic';

type OnDelete = (t: DeleteTarget) => void;

const deleteTarget = (p: PadSummary): DeleteTarget => ({
  id: p.id,
  problemTitle: padName(p),
  status: p.status,
  role: p.role,
  solo: p.solo,
  ...(p.kind === 'room' ? { room: p.format } : {}),
});

const padHref = (p: PadSummary) =>
  canOpenReport(p) && !p.solo ? `/pads/${p.id}/report` : `/pads/${p.id}`;

function RoomBadge({ p }: { p: PadSummary }) {
  if (p.kind !== 'room') return null;
  return (
    <Badge tone="outline">
      <UsersIcon /> {p.role === 'owner' ? 'Hosting' : p.observer ? 'Observer' : 'Candidate'}
    </Badge>
  );
}

function RoomNote({ p }: { p: PadSummary }) {
  const note = p.kind === 'room' && roomNote(p, p.people ?? []);
  return note ? (
    <span className="max-w-64 truncate text-sm text-fg-muted" data-testid="room-note">
      {note}
    </span>
  ) : null;
}

export function PadOutcome({ p }: { p: PadSummary }) {
  if (p.format === 'quant' && p.kind === 'room')
    return p.role === 'owner' ? (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-fg-muted">
        <FileTextIcon className="size-4 text-fg-subtle" aria-hidden /> Your verdicts in the report
      </span>
    ) : (
      <span className="text-fg-subtle">—</span>
    );
  if (p.format === 'quant')
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-fg-muted">
        <FileTextIcon className="size-4 text-fg-subtle" aria-hidden /> Scored in the report
      </span>
    );
  return p.accepted ? (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-ok-text">
      <CircleCheckIcon className="size-4 text-ok" aria-hidden />{' '}
      {p.kind === 'room' && (p.role === 'owner' || p.observer) ? 'Candidate solved it' : 'Solved'}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-fg-muted">
      <CircleDashedIcon className="size-4 text-fg-subtle" aria-hidden /> Not solved
    </span>
  );
}

function PendingNote({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-fg-muted">
      <Spinner className="size-3.5" /> {children}
    </span>
  );
}

function InterviewOutcome({ interview }: { interview: Interview }) {
  const overall = overallRecommendation(interview.stages);
  const pending = reportsPending(interview);
  const assessed = assessedStages(interview);
  const total = interview.stages.length;
  if (overall)
    return (
      <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1">
        <RecommendationBadge value={overall} prefix="Overall" />
        {assessed < total && (
          <span className="text-xs whitespace-nowrap text-fg-muted" data-testid="partial">
            {assessed} of {total} stages
          </span>
        )}
        {pending && (
          <>
            <Spinner className="size-3.5" />
            <span className="sr-only">A report is still being written</span>
          </>
        )}
      </span>
    );
  if (pending) return <PendingNote>Reports being written</PendingNote>;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-fg-muted">
      <FileTextIcon className="size-4 text-fg-subtle" aria-hidden /> Stage reports inside
    </span>
  );
}

function RowOutcome({ row }: { row: HistoryRow }) {
  if (row.kind === 'interview') return <InterviewOutcome interview={row.interview} />;
  const result = row.kind === 'single' ? row.interview.stages[0]?.result : row.result;
  const recommendation = result?.recommendation;
  if (!recommendation && !rowPending(row)) return <PadOutcome p={row.pad} />;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2.5 gap-y-1">
      {recommendation ? (
        <RecommendationBadge value={recommendation} />
      ) : (
        <PendingNote>Report being written</PendingNote>
      )}
      {row.pad.format === 'coding' && <PadOutcome p={row.pad} />}
    </span>
  );
}

function StageKinds({ interview, className }: { interview: Interview; className?: string }) {
  const kinds = interview.stages.map((s) => STAGE_KIND_INFO[s.stage.kind].label);
  return (
    <span
      className={cn('inline-flex items-center gap-1.5 text-sm text-fg-muted', className)}
      data-testid="stage-kinds"
    >
      <span className="inline-flex items-center gap-0.5" aria-hidden>
        {interview.stages.map((s) => {
          const Icon = STAGE_ICON[s.stage.kind];
          return <Icon key={s.index} className="size-3.5 text-accent-text" />;
        })}
      </span>
      <span>{interview.stages.length} stages</span>
      <span className="sr-only">: {kinds.join(', ')}</span>
    </span>
  );
}

function SingleTag({
  row,
  className,
}: {
  row: Extract<HistoryRow, { kind: 'single' }>;
  className?: string;
}) {
  const stage = row.interview.stages[0]?.stage;
  if (!stage || stage.kind === 'coding')
    return <LanguageTag language={row.pad.language} className={className} />;
  const Icon = STAGE_ICON[stage.kind];
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-sm text-fg-muted', className)}>
      <Icon aria-hidden className="size-3.5 text-accent-text" />
      {STAGE_KIND_INFO[stage.kind].label}
    </span>
  );
}

type ListRow = HistoryRow | EditorRow;

function EditorOutcome({ best }: { best: LocalRunDay['best'] }) {
  const solved = best.verdict === 'accepted' && best.mode === 'submit';
  const Icon = solved ? CircleCheckIcon : CircleDashedIcon;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2">
      <span
        className={cn(
          'inline-flex items-center gap-1.5 whitespace-nowrap',
          solved ? 'text-ok-text' : 'text-fg-muted',
        )}
      >
        <Icon className={cn('size-4', solved ? 'text-ok' : 'text-fg-subtle')} aria-hidden />
        {solved
          ? 'Solved'
          : best.mode === 'submit'
            ? RUN_VERDICT[best.verdict].label
            : MODE_LABEL[best.mode]}
      </span>
      <span className="text-xs whitespace-nowrap text-fg-muted tabular">
        {best.passed} of {best.total} passed
      </span>
    </span>
  );
}

type RowView = {
  key: string;
  name: string;
  href: string;
  problem: { href: string; label: string } | null;
  report: { href: string; label: string } | null;
  again: { href: string; label: string; hint: string } | null;
  /** Null for what is deleted elsewhere. */
  target: DeleteTarget | null;
  tag: (className?: string) => ReactNode;
  outcome: ReactNode;
  badges: ReactNode;
  startedAt: string;
  length: string | null;
  /** What tells it from another row of the same name. */
  detail: string | null;
};

function lengthLabel(row: HistoryRow): string | null {
  const length = rowLength(row);
  if (length === 'left_open') return 'Left open';
  return length ? formatDuration(length) : null;
}

const againLink = (i: Interview, name: string) => ({
  href: interviewsHref(i.track, { again: i.id }),
  label: `Use this plan again: ${name}`,
  hint: 'Use this plan again',
});

function editorRowView({ day }: EditorRow): RowView {
  return {
    key: `editor-${day.problemSlug}-${day.day}`,
    name: day.problemTitle,
    href: problemHref(day.problemSlug),
    problem: null,
    report: null,
    again: null,
    target: null,
    tag: (className) => <LanguageTag language={day.best.language} className={className} />,
    outcome: <EditorOutcome best={day.best} />,
    badges: (
      <>
        {day.difficulty && <DifficultyBadge difficulty={day.difficulty} />}
        <Badge tone="outline">
          <CodeXmlIcon /> In your editor
        </Badge>
      </>
    ),
    startedAt: day.lastRanAt,
    length: null,
    detail: null,
  };
}

function rowView(row: ListRow): RowView {
  if (row.kind === 'editor') return editorRowView(row);
  if (row.kind === 'interview') {
    const i = row.interview;
    const line = stageLine(i);
    return {
      key: historyRowKey(row),
      name: i.title,
      href: `/interviews/${i.id}`,
      problem: null,
      report: { href: `/interviews/${i.id}`, label: `Results of ${i.title}` },
      again: againLink(i, i.title),
      target: interviewTarget(i),
      tag: (className) => <StageKinds interview={i} className={className} />,
      outcome: <RowOutcome row={row} />,
      badges: null,
      startedAt: i.startedAt,
      length: lengthLabel(row),
      detail: line === i.title ? null : line,
    };
  }
  const p = row.pad;
  return {
    key: historyRowKey(row),
    name: padName(p),
    href: padHref(p),
    problem: p.problemSlug
      ? { href: problemHref(p.problemSlug), label: `Read the problem ${padName(p)}` }
      : null,
    report: canOpenReport(p)
      ? { href: `/pads/${p.id}/report`, label: `Report for ${padName(p)}` }
      : null,
    again:
      p.kind === 'room' && p.format === 'quant' && p.role === 'owner'
        ? {
            href: interviewsHref('quant', { room: p.id }),
            label: `Interview again with the questions of ${padName(p)}`,
            hint: 'Interview again with these questions',
          }
        : row.kind === 'single'
          ? againLink(row.interview, padName(p))
          : null,
    target: row.kind === 'single' ? interviewTarget(row.interview) : deleteTarget(p),
    tag: (className) =>
      row.kind === 'single' ? (
        <SingleTag row={row} className={className} />
      ) : (
        <PadTag pad={p} className={className} />
      ),
    outcome: <RowOutcome row={row} />,
    badges: (
      <>
        {p.difficulty && <DifficultyBadge difficulty={p.difficulty} />}
        <RoomBadge p={p} />
        <RoomNote p={p} />
      </>
    ),
    startedAt: p.startedAt,
    length: lengthLabel(row),
    detail: null,
  };
}

function ActiveInterviewLine({ interview }: { interview: Interview }) {
  const action = hubAction(interview);
  const done = interview.stages.filter((s) => s.status === 'done').length;
  const between = action.kind === 'start' && done > 0;
  return (
    <>
      <Badge tone="accent">
        <LayersIcon />{' '}
        {between ? `${done} of ${interview.stages.length} done` : stagePosition(interview)}
      </Badge>
      {between && <span>Next: {STAGE_KIND_INFO[action.stage.stage.kind].label}</span>}
      <span>Started {formatRelative(interview.startedAt)}</span>
    </>
  );
}

const ACTIVE_SHOWN = 2;
const DAY_MS = 86_400_000;

export function ActiveRows({ rows, onDelete }: { rows: HistoryRow[]; onDelete: OnDelete }) {
  const [all, setAll] = useState(false);
  const [ending, setEnding] = useState<HistoryRow | null>(null);
  if (rows.length === 0) return null;
  const hidden = rows.length - ACTIVE_SHOWN;
  return (
    <section aria-labelledby="active-heading" className="mt-8">
      <h2 id="active-heading" className="mb-3 text-sm font-semibold">
        In progress
      </h2>
      <ul className="space-y-2" id="active-rows">
        {(all ? rows : rows.slice(0, ACTIVE_SHOWN)).map((row) => {
          const staged = row.kind === 'interview';
          const v = rowView(row);
          const href = staged ? interviewHref(row.interview) : `/pads/${row.pad.id}`;
          const recent = Date.now() - Date.parse(v.startedAt) < DAY_MS;
          return (
            <li
              key={v.key}
              data-testid={staged ? 'active-interview' : 'active-pad'}
              className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-lg border border-accent/40 bg-accent-soft/30 px-4 py-3"
            >
              <span className="relative flex size-2.5 shrink-0" aria-hidden>
                {recent && (
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent opacity-40" />
                )}
                <span className="relative inline-flex size-2.5 rounded-full bg-accent" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{v.name}</p>
                {v.detail && <p className="truncate text-sm text-fg-muted">{v.detail}</p>}
                <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-fg-muted">
                  {staged ? (
                    <ActiveInterviewLine interview={row.interview} />
                  ) : (
                    <>
                      {v.badges}
                      {v.tag()}
                      <span>Started {formatRelative(v.startedAt)}</span>
                    </>
                  )}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1 max-sm:w-full max-sm:gap-2">
                <Button
                  asChild
                  variant="primary"
                  size="sm"
                  className="max-sm:h-10 max-sm:flex-1 max-sm:text-base"
                >
                  <Link href={href}>
                    <PlayIcon /> {staged ? 'Continue' : 'Resume'}
                  </Link>
                </Button>
                {canEnd(row) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="max-sm:h-10"
                    onClick={() => setEnding(row)}
                    aria-label={
                      isSoloRow(row)
                        ? `Finish and keep it: ${v.name}`
                        : `End and keep the report: ${v.name}`
                    }
                    title={isSoloRow(row) ? 'Finish and keep it' : 'End and keep the report'}
                  >
                    <FlagIcon /> {isSoloRow(row) ? 'Finish' : 'End'}
                  </Button>
                )}
                <RowDelete
                  target={v.target}
                  onDelete={onDelete}
                  className="max-sm:size-10 max-sm:[&_svg]:size-4"
                />
              </div>
            </li>
          );
        })}
      </ul>
      {hidden > 0 && (
        <Button
          variant="ghost"
          size="sm"
          className="mt-2 max-sm:h-10 max-sm:w-full"
          aria-expanded={all}
          aria-controls="active-rows"
          onClick={() => setAll(!all)}
        >
          {all ? 'Show fewer' : `Show ${hidden} more`}
        </Button>
      )}
      <EndRowDialog row={ending} onClose={() => setEnding(null)} />
    </section>
  );
}

function When({ iso }: { iso: string }) {
  return (
    <time dateTime={iso} title={formatDateTime(iso)}>
      {formatRelative(iso)}
    </time>
  );
}

function RowDelete({
  target,
  onDelete,
  className,
}: {
  target: DeleteTarget | null;
  onDelete: OnDelete;
  className?: string;
}) {
  if (!target) return null;
  return <DeletePadButton target={target} onClick={() => onDelete(target)} className={className} />;
}

function HistoryCards({
  label,
  rows,
  onDelete,
}: {
  label: string;
  rows: ListRow[];
  onDelete: OnDelete;
}) {
  return (
    <ul className="divide-y divide-border md:hidden" aria-label={label}>
      {rows.map((row) => {
        const v = rowView(row);
        return (
          <li key={v.key} className="relative flex items-center gap-2 py-3 pr-2 pl-4">
            <div className="min-w-0 flex-1">
              <Link
                href={v.href}
                className="block truncate font-medium after:absolute after:inset-0 focus-visible:outline-offset-2"
              >
                {v.name}
              </Link>
              {v.detail && <p className="truncate text-xs text-fg-muted">{v.detail}</p>}
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                {v.outcome}
                {v.badges}
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-fg-muted">
                {v.tag('text-xs')}
                <span aria-hidden>·</span>
                <When iso={v.startedAt} />
                {v.length && (
                  <>
                    <span aria-hidden>·</span>
                    <span className="tabular">{v.length}</span>
                  </>
                )}
              </p>
            </div>
            <div className="relative z-10 flex shrink-0 items-center gap-1">
              {v.problem && (
                <Button asChild variant="ghost" size="icon" className="size-10 [&_svg]:size-[18px]">
                  <Link href={v.problem.href} aria-label={v.problem.label}>
                    <BookOpenIcon />
                  </Link>
                </Button>
              )}
              {/* A phone has room for three; the row itself opens the report. */}
              {v.report && !(v.problem && v.again) && (
                <Button asChild variant="ghost" size="icon" className="size-10 [&_svg]:size-[18px]">
                  <Link href={v.report.href} aria-label={v.report.label}>
                    <FileTextIcon />
                  </Link>
                </Button>
              )}
              {v.again && (
                <Button asChild variant="ghost" size="icon" className="size-10 [&_svg]:size-[18px]">
                  <Link href={v.again.href} aria-label={v.again.label}>
                    <RotateCwIcon />
                  </Link>
                </Button>
              )}
              <RowDelete
                target={v.target}
                onDelete={onDelete}
                className="size-10 [&_svg]:size-[18px]"
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function HistoryTable({
  label,
  solo,
  rows,
  onDelete,
}: {
  label: string;
  solo: boolean;
  rows: ListRow[];
  onDelete: OnDelete;
}) {
  return (
    <div className="hidden overflow-x-auto md:block">
      <table className="w-full text-sm" aria-label={label}>
        <thead>
          <tr className="border-b border-border text-left text-xs text-fg-subtle">
            <th className="px-4 py-2 font-medium">{solo ? 'Problem' : 'Interview'}</th>
            <th className="hidden px-4 py-2 font-medium md:table-cell">
              {solo ? 'Language' : 'Kind'}
            </th>
            <th className="hidden px-4 py-2 font-medium sm:table-cell">When</th>
            <th className="hidden px-4 py-2 font-medium lg:table-cell">Length</th>
            <th className="px-4 py-2 font-medium">Outcome</th>
            <th className="px-4 py-2">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const v = rowView(row);
            return (
              <tr
                key={v.key}
                className="border-b border-border last:border-0 hover:bg-surface-2"
                data-testid={row.kind === 'interview' ? 'history-interview' : undefined}
              >
                {/* Takes the width the others leave: only so can a long name be cut short. */}
                <td className="w-full max-w-0 px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <Link
                      href={v.href}
                      title={v.name}
                      className="truncate font-medium hover:underline"
                    >
                      {v.name}
                    </Link>
                    <span className="inline-flex shrink-0 items-center gap-2">{v.badges}</span>
                  </div>
                  {v.detail && (
                    <p className="truncate text-xs text-fg-muted" title={v.detail}>
                      {v.detail}
                    </p>
                  )}
                </td>
                <td className="hidden px-4 py-2.5 whitespace-nowrap md:table-cell">{v.tag()}</td>
                <td className="hidden px-4 py-2.5 whitespace-nowrap text-fg-muted sm:table-cell">
                  <When iso={v.startedAt} />
                </td>
                <td className="hidden px-4 py-2.5 whitespace-nowrap text-fg-muted tabular lg:table-cell">
                  {v.length ?? '—'}
                </td>
                <td className="px-4 py-2.5">{v.outcome}</td>
                <td className="px-4 py-2.5 text-right">
                  <div className="inline-flex items-center gap-1">
                    {v.problem && (
                      <Button asChild variant="ghost" size="xs">
                        <Link href={v.problem.href} aria-label={v.problem.label}>
                          <BookOpenIcon /> <span className="hidden lg:inline">Problem</span>
                        </Link>
                      </Button>
                    )}
                    {v.report && (
                      <Button asChild variant="ghost" size="xs">
                        <Link href={v.report.href} aria-label={v.report.label}>
                          <FileTextIcon />{' '}
                          <span className="hidden lg:inline">
                            {row.kind === 'interview' ? 'Results' : 'Report'}
                          </span>
                        </Link>
                      </Button>
                    )}
                    {v.again && (
                      <Tooltip label={v.again.hint}>
                        <Button asChild variant="ghost" size="icon-xs">
                          <Link href={v.again.href} aria-label={v.again.label}>
                            <RotateCwIcon />
                          </Link>
                        </Button>
                      </Tooltip>
                    )}
                    <RowDelete target={v.target} onDelete={onDelete} />
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function HistoryList({
  label,
  solo = false,
  rows,
  onDelete,
}: {
  label: string;
  solo?: boolean;
  rows: ListRow[];
  onDelete: OnDelete;
}) {
  return (
    <>
      <HistoryCards label={label} rows={rows} onDelete={onDelete} />
      <HistoryTable label={label} solo={solo} rows={rows} onDelete={onDelete} />
    </>
  );
}

/**
 * The solo pads finished, as `GET /api/pads` lists them (the newest `PADS_LIST_MAX`), and the days
 * of runs in the user's editor.
 */
export function SoloHistory({
  rows,
  truncated,
  onDelete,
  note,
}: {
  rows: ListRow[];
  /** Older ones exist, or may. */
  truncated: boolean;
  onDelete: OnDelete;
  note?: ReactNode;
}) {
  const title = 'Problems on your own';
  return (
    <Card aria-labelledby="history-heading">
      <CardHeader>
        <CardTitle id="history-heading">{title}</CardTitle>
        {rows.length > 0 && (
          <span className="text-xs text-fg-subtle tabular">
            {truncated ? 'Showing the latest' : plural(rows.length, 'attempt')}
          </span>
        )}
      </CardHeader>
      {note}
      {rows.length === 0 ? (
        <EmptyState icon={HistoryIcon} title="No finished problems yet">
          Problems you solve on your own show up here once you finish them, and so do the ones you
          run in a connected editor.
        </EmptyState>
      ) : (
        <HistoryList label={title} solo rows={rows} onDelete={onDelete} />
      )}
    </Card>
  );
}
