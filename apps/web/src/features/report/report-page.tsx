'use client';
import {
  type PadDetail,
  padTrack,
  QUANT_REPORT_DIMENSIONS,
  QUANT_SUBJECT_LABEL,
  type Track,
} from '@ipp/contracts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeftIcon,
  CodeIcon,
  FileQuestionIcon,
  LockIcon,
  PencilIcon,
  PlayIcon,
  RotateCcwIcon,
  Trash2Icon,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { DifficultyBadge, LanguageTag, RoundBadge } from '@/components/domain';
import { LazyMathMarkdown } from '@/components/lazy-math-markdown';
import { SourceLink } from '@/components/source-link';
import { EmptyState, ErrorState } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { DeletePadDialog } from '@/features/delete-pad/delete-pad-dialog';
import { type DeleteTarget, deleteCopy } from '@/features/delete-pad/logic';
import { soloDetail } from '@/features/problem/logic';
import { FeedbackCard } from '@/features/room/feedback';
import { PrivateNotes } from '@/features/room/host-tools';
import { candidatesOf, roomNote } from '@/features/room/logic';
import { RenameRoomDialog } from '@/features/room/rename-dialog';
import { ApiRequestError, api, errorMessage } from '@/lib/api';
import { usePageTitle } from '@/lib/page-title';
import { hasNothingToShow, qk, useMe } from '@/lib/queries';
import { interviewsHref, practiceHref, problemHref } from '@/lib/track';
import { useTrack } from '@/lib/track-hooks';
import { CopyReport } from './copy-report';
import { Player } from './player';
import { PractiseNext } from './practise-next';
import { Assessment, ProblemsUsed, QuantStatsStrip, StatsStrip } from './scorecard';

const QuantReview = dynamic(() => import('./quant-review').then((m) => m.QuantReview), {
  loading: () => <Skeleton className="h-96 w-full" />,
});

function formatDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

const SOLO_HISTORY = practiceHref('software', { view: 'history' });

function BackLink({
  track,
  interview,
  solo,
}: {
  track: Track;
  interview?: PadDetail['interview'];
  solo?: boolean;
}) {
  const staged = interview && interview.total > 1;
  return (
    <Link
      href={staged ? `/interviews/${interview.id}` : solo ? SOLO_HISTORY : interviewsHref(track)}
      className="inline-flex max-w-full items-center gap-1 text-sm text-fg-muted hover:text-fg print:hidden"
    >
      <ArrowLeftIcon className="size-3.5 shrink-0" aria-hidden />{' '}
      <span className="truncate">
        {staged ? interview.title : solo ? 'Practice' : 'Interviews'}
      </span>
    </Link>
  );
}

/**
 * What deleting from a report deletes: the pad, or for the pad of a one-stage interview the
 * interview (a stage's pad cannot be deleted alone). A stage of a longer interview: nothing here,
 * the interview's page deletes it whole.
 */
function reportDeleteTarget(d: PadDetail): DeleteTarget | null {
  const title = d.problem?.title ?? d.pad.title;
  if (d.pad.interviewId && d.role === 'owner') {
    const i = d.interview;
    if (!i || i.total > 1) return null;
    return {
      id: i.id,
      problemTitle: title,
      status: d.pad.status,
      role: 'owner',
      interview: { stages: 1, started: 1 },
    };
  }
  return {
    id: d.pad.id,
    problemTitle: title,
    status: d.pad.status,
    role: d.role,
    solo: soloDetail(d),
    ...(d.pad.kind === 'room' ? { room: d.pad.format } : {}),
  };
}

function ReportSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading report">
      <Skeleton className="h-4 w-20" />
      <Skeleton className="mt-3 h-7 w-64" />
      <Skeleton className="mt-2 h-4 w-80" />
      <Skeleton className="mt-6 h-[74px] w-full" />
      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Skeleton className="h-96" />
        <div className="space-y-4">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      </div>
      <Skeleton className="mt-6 h-[600px] w-full" />
    </div>
  );
}

function SectionSkeleton({ className }: { className: string }) {
  return <Skeleton className={className} />;
}

export function ReportPage({ id }: { id: string }) {
  const me = useMe();
  const router = useRouter();
  const remembered = useTrack();
  // Once deleted, nothing here may refetch (it would 404) while the Interviews tab loads.
  const [deleted, setDeleted] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const qc = useQueryClient();
  const pad = useQuery({ queryKey: qk.pad(id), queryFn: () => api.pad(id), enabled: !deleted });
  // The way back is the pad's own track's Interviews; without the pad, the current track's. A
  // stage's pad does not say which track its interview was built in: the current one.
  const track = pad.data && !pad.data.pad.interviewId ? padTrack(pad.data.pad) : remembered;
  // A room's report belongs to its host: a candidate who took part does not get to read it.
  const hostOnly = pad.data?.pad.kind === 'room' && pad.data.role !== 'owner';
  const isRoomHost = pad.data?.pad.kind === 'room' && pad.data.role === 'owner';
  const quant = pad.data?.pad.format === 'quant';
  const quantRoom = quant && pad.data?.pad.kind === 'room';
  const ended = pad.data?.pad.status === 'ended' && !deleted && !hostOnly;
  const solo = pad.data ? soloDetail(pad.data) : false;
  const target = pad.data ? reportDeleteTarget(pad.data) : null;
  const subject = pad.data?.round?.subject ?? 'quant';
  const note = pad.data
    ? roomNote(
        { ...pad.data.pad, problemTitle: pad.data.problem?.title ?? null },
        candidatesOf(pad.data.members).map((m) => m.name),
      )
    : '';
  // A candidate's tab does not name the problem, which the interviewer may not have shown yet.
  usePageTitle(ended ? `${pad.data?.problem?.title ?? pad.data?.pad.title} report` : null);
  const report = useQuery({
    queryKey: qk.report(id),
    queryFn: () => api.report(id),
    enabled: ended,
    refetchInterval: (q) => (q.state.data?.status === 'pending' ? 3000 : false),
  });
  const [jump, setJump] = useState<{ at: number } | null>(null);
  const playback = useQuery({
    queryKey: qk.playback(id),
    queryFn: async () => {
      const p = await api.playback(id);
      return { ...p, events: [...p.events, ...p.extensions] };
    },
    enabled: ended,
    staleTime: Number.POSITIVE_INFINITY,
  });

  const next = pad.data && report.data && (
    <PractiseNext pad={pad.data} report={report.data} track={track} />
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {deleted ? (
        <p role="status" className="text-sm text-fg-muted">
          {solo ? 'Returning to your practice…' : 'Returning to your interviews…'}
        </p>
      ) : pad.isPending ? (
        <ReportSkeleton />
      ) : hasNothingToShow(pad) ? (
        <>
          <BackLink track={track} />
          <Card className="mt-4">
            {pad.error instanceof ApiRequestError &&
            (pad.error.isNotFound || pad.error.status === 403) ? (
              <EmptyState
                icon={FileQuestionIcon}
                title="This report does not exist or you don't have access"
                action={
                  <Button asChild size="sm">
                    <Link href={interviewsHref(track)}>Back to your interviews</Link>
                  </Button>
                }
              >
                It may have been deleted, or it belongs to someone else.
              </EmptyState>
            ) : (
              <ErrorState error={pad.error} onRetry={() => pad.refetch()} />
            )}
          </Card>
        </>
      ) : (
        <>
          <BackLink track={track} interview={pad.data.interview} solo={solo} />
          <header className="mt-2 flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl font-semibold tracking-tight">
                  {pad.data.problem && ended ? (
                    <SourceLink href={problemHref(pad.data.problem.slug)}>
                      {pad.data.problem.title}
                    </SourceLink>
                  ) : (
                    (pad.data.problem?.title ?? pad.data.pad.title)
                  )}
                </h1>
                {pad.data.problem && <DifficultyBadge difficulty={pad.data.problem.difficulty} />}
                {pad.data.round && <RoundBadge round={pad.data.round} />}
                {isRoomHost && (
                  <Button
                    size="icon-xs"
                    variant="ghost"
                    className="max-lg:size-9"
                    aria-label="Name the room"
                    onClick={() => setRenaming(true)}
                  >
                    <PencilIcon />
                  </Button>
                )}
              </div>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-fg-muted">
                <span>
                  {quantRoom
                    ? 'Quant interview report'
                    : quant
                      ? `${QUANT_SUBJECT_LABEL[subject]} report`
                      : solo
                        ? 'Practice report'
                        : 'Interview report'}
                </span>
                {isRoomHost && note && (
                  <>
                    <span aria-hidden className="text-fg-subtle">
                      ·
                    </span>
                    <span data-testid="room-note">{note}</span>
                  </>
                )}
                {pad.data.interview && pad.data.interview.total > 1 && (
                  <>
                    <span aria-hidden className="text-fg-subtle">
                      ·
                    </span>
                    <span data-testid="report-stage">
                      Stage {pad.data.interview.index + 1} of {pad.data.interview.total}
                    </span>
                  </>
                )}
                {!quant && (
                  <>
                    <span aria-hidden className="text-fg-subtle">
                      ·
                    </span>
                    <LanguageTag language={pad.data.pad.language} />
                  </>
                )}
                <span aria-hidden className="text-fg-subtle">
                  ·
                </span>
                <time dateTime={pad.data.pad.startedAt}>{formatDate(pad.data.pad.startedAt)}</time>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 print:hidden">
              {target && (
                <Button variant="danger-ghost" size="sm" onClick={() => setConfirming(true)}>
                  <Trash2Icon /> {deleteCopy(target).action}
                </Button>
              )}
              {quantRoom && isRoomHost && Boolean(pad.data.round?.questions.length) && (
                <Button asChild size="sm">
                  <Link href={interviewsHref('quant', { room: id })}>
                    <RotateCcwIcon /> Interview again with these questions
                  </Link>
                </Button>
              )}
              {ended && report.data && <CopyReport pad={pad.data} report={report.data} />}
              {ended ? (
                <Button asChild size="sm">
                  <Link href={`/pads/${id}`}>
                    <CodeIcon /> Open pad
                  </Link>
                </Button>
              ) : null}
            </div>
          </header>

          {hostOnly ? (
            <Card className="mt-6">
              <EmptyState
                icon={LockIcon}
                title="This report is for the interviewer"
                action={
                  <Button asChild size="sm">
                    <Link href={`/pads/${id}`}>Open the pad</Link>
                  </Button>
                }
              >
                Only the person who hosted this interview can open its report. You can still read
                the pad.
              </EmptyState>
            </Card>
          ) : !ended ? (
            <Card className="mt-6">
              <EmptyState
                icon={PlayIcon}
                title={
                  solo ? 'This attempt is still in progress' : 'This interview is still in progress'
                }
                action={
                  <Button asChild variant="primary" size="sm">
                    <Link href={`/pads/${id}`}>
                      <PlayIcon /> {solo ? 'Resume' : 'Resume interview'}
                    </Link>
                  </Button>
                }
              >
                {solo
                  ? 'The report is written when you finish.'
                  : 'The report is written when the interview ends.'}
              </EmptyState>
            </Card>
          ) : (
            <div className="mt-6 space-y-6">
              {report.isPending ? (
                <>
                  <SectionSkeleton className="h-[74px] w-full" />
                  <SectionSkeleton className="h-80 w-full" />
                </>
              ) : hasNothingToShow(report) ? (
                <Card>
                  <ErrorState
                    error={report.error}
                    onRetry={() => report.refetch()}
                    title="The report could not be loaded"
                    compact
                  />
                </Card>
              ) : (
                <>
                  <ProblemsUsed problems={report.data.problems} />
                  {report.data.quant ? (
                    <QuantStatsStrip stats={report.data.stats} quant={report.data.quant} />
                  ) : (
                    <StatsStrip
                      stats={report.data.stats}
                      room={isRoomHost}
                      problems={report.data.problems}
                    />
                  )}
                  {quant ? (
                    <Assessment
                      report={report.data}
                      pad={pad.data}
                      dimensions={QUANT_REPORT_DIMENSIONS}
                      Text={LazyMathMarkdown}
                      next={next}
                    />
                  ) : (
                    <Assessment report={report.data} pad={pad.data} next={next} />
                  )}
                  {report.data.quant && (
                    <QuantReview
                      quant={report.data.quant}
                      record={{
                        said: pad.data.messages.filter(
                          (m) =>
                            m.role === 'candidate' &&
                            // As in the quiz's record: a practice round's answers are its owner's.
                            (quantRoom || m.userId === pad.data.pad.ownerId),
                        ),
                        mine: !quantRoom && pad.data.role === 'owner',
                        onPlay: playback.data ? (at) => setJump({ at }) : undefined,
                      }}
                      padId={id}
                      canGiveVerdicts={isRoomHost}
                    />
                  )}
                </>
              )}
              {isRoomHost && (
                <Card aria-labelledby="host-notes-heading" className="print:hidden">
                  <CardHeader>
                    <CardTitle id="host-notes-heading">Your notes</CardTitle>
                  </CardHeader>
                  <div className="h-56">
                    <PrivateNotes padId={id} />
                  </div>
                </Card>
              )}
              {isRoomHost && (
                <div className="print:hidden">
                  <FeedbackCard detail={pad.data} />
                </div>
              )}

              {playback.isPending ? (
                <SectionSkeleton className="h-[600px] w-full" />
              ) : hasNothingToShow(playback) ? (
                <Card>
                  <ErrorState
                    error={playback.error}
                    onRetry={() => playback.refetch()}
                    title="The playback could not be loaded"
                    compact
                  />
                </Card>
              ) : (
                <Player
                  detail={pad.data}
                  playback={playback.data}
                  selfId={me.data?.id}
                  Text={quant ? LazyMathMarkdown : undefined}
                  jump={jump}
                />
              )}
            </div>
          )}
        </>
      )}
      {isRoomHost && pad.data && (
        <RenameRoomDialog
          open={renaming}
          onOpenChange={setRenaming}
          pad={pad.data.pad}
          save={async (title) => {
            try {
              const next = await api.updatePad(id, { title });
              qc.setQueryData<PadDetail>(qk.pad(id), (old) => (old ? { ...old, pad: next } : old));
              void qc.invalidateQueries({ queryKey: qk.pads });
              return true;
            } catch (e) {
              toast.error('Could not rename the room', { description: errorMessage(e) });
              return false;
            }
          }}
        />
      )}
      <DeletePadDialog
        target={confirming ? target : null}
        onClose={() => setConfirming(false)}
        onDeleted={() => {
          setDeleted(true);
          router.replace(solo ? SOLO_HISTORY : interviewsHref(track));
        }}
      />
    </div>
  );
}
