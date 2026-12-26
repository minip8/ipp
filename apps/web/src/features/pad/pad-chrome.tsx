'use client';
import { padTrack } from '@ipp/contracts';
import { LockIcon } from 'lucide-react';
import Link from 'next/link';
import { Separator } from 'react-resizable-panels';
import { soloDetail, soloHome } from '@/features/problem/logic';
import { useNextProblems } from '@/features/report/practise-next';
import { ReadFeedback } from '@/features/room/feedback';
import { hostOf } from '@/features/room/logic';
import { NextRoomLink } from '@/features/room/next-room';
import { interviewsHref, problemHref } from '@/lib/track';
import { cn } from '@/lib/utils';
import { usePad } from './session';
import { EndInterviewHere, NextStageButton, useStage } from './stage';

export function ResizeHandle({ vertical }: { vertical?: boolean }) {
  return (
    <Separator
      className={cn(
        'group relative shrink-0 bg-border outline-none transition-colors data-[separator=active]:bg-accent data-[separator=focus]:bg-accent data-[separator=hover]:bg-accent/60',
        vertical ? 'h-px' : 'w-px',
      )}
    >
      <span
        className={cn('absolute', vertical ? '-inset-y-1 inset-x-0' : '-inset-x-1 inset-y-0')}
        aria-hidden
      />
    </Separator>
  );
}

/** What someone who was interviewed can do next. The report is the host's. */
function CandidateNext() {
  const { state, me } = usePad();
  const link = 'font-medium text-accent-text hover:underline';
  const next = `?next=${encodeURIComponent(`/pads/${state.pad.id}`)}`;
  return (
    <>
      {state.feedback && (
        <ReadFeedback
          feedback={state.feedback}
          from={hostOf(state.members)?.name ?? 'your interviewer'}
        />
      )}
      {me.guest ? (
        <>
          <Link href={`/sign-up${next}`} className={link}>
            Create an account to keep this {state.pad.format === 'quant' ? 'interview' : 'code'}
          </Link>
          <Link href={`/sign-in${next}`} className={link}>
            Sign in
          </Link>
        </>
      ) : (
        <Link href={interviewsHref(padTrack(state.pad))} className={link}>
          Back to interviews
        </Link>
      )}
    </>
  );
}

function NextProblem() {
  const { state } = usePad();
  const solved = state.runs.some((r) => r.mode === 'submit' && r.verdict === 'accepted');
  const [next] = useNextProblems(state.problem, solved);
  if (!next) return null;
  return (
    <Link
      href={problemHref(next.slug)}
      className="min-w-0 truncate font-medium text-accent-text hover:underline"
      data-testid="next-problem"
    >
      Next: {next.title}
    </Link>
  );
}

export function EndedBanner() {
  const pad = usePad();
  const stage = useStage();
  if (!pad.ended) return null;
  const solo = soloDetail(pad.state)
    ? soloHome({ pad: pad.state.pad, assessment: pad.assessment })
    : null;
  const report = (
    <Link
      href={`/pads/${pad.state.pad.id}/report`}
      className="font-medium text-accent-text hover:underline"
    >
      See the report
    </Link>
  );
  if (stage)
    return (
      <div
        className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-border bg-accent-soft/50 px-4 py-2 text-sm max-lg:px-3"
        role="status"
        data-testid="stage-ended"
      >
        <LockIcon className="size-4 text-accent-text" aria-hidden />
        <span>
          {stage.hasNext
            ? `Stage ${stage.interview.index + 1} of ${stage.interview.total} is over. The pad is read-only.`
            : 'This interview has ended. The pad is read-only.'}
        </span>
        {report}
        {!stage.hasNext && (
          <Link
            href={`/interviews/${stage.interview.id}`}
            className="font-medium text-accent-text hover:underline"
          >
            See the interview’s results
          </Link>
        )}
        {stage.hasNext && (
          <div className="flex min-w-0 flex-wrap items-center gap-2 lg:ml-auto">
            <NextStageButton />
            <EndInterviewHere />
          </div>
        )}
      </div>
    );
  return (
    <div
      className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-border bg-accent-soft/50 px-4 py-1.5 text-sm max-lg:px-3"
      role="status"
    >
      <LockIcon className="size-4 text-accent-text" aria-hidden />
      <span>
        {solo ? 'This attempt is finished.' : 'This interview has ended.'} The pad is read-only.
      </span>
      {solo && (
        <Link href={solo.href} className="font-medium text-accent-text hover:underline">
          {solo.label}
        </Link>
      )}
      {solo && pad.state.role === 'owner' && <NextProblem />}
      <NextRoomLink />
      {!pad.isRoom || pad.isHost ? report : <CandidateNext />}
    </div>
  );
}
