'use client';
import type { ProblemStatus, ProblemSummary } from '@ipp/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRightIcon, PencilLineIcon, PlayIcon } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { InlineError, LoadErrorLine } from '@/components/states';
import { PROBLEM_STATUS_LABEL, ProblemStatusIcon } from '@/components/status-icon';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { effectiveLanguage } from '@/features/new/logic';
import { api } from '@/lib/api';
import { formatRelative } from '@/lib/format';
import { loadStartPrefs } from '@/lib/prefs';
import { hasNothingToShow, isOpening, qk } from '@/lib/queries';
import { interviewsHref } from '@/lib/track';
import { cn } from '@/lib/utils';
import { attemptsOn, resumable } from './logic';

export function StatusLine({ status }: { status: ProblemStatus }) {
  return (
    <p
      className={cn(
        'flex items-center gap-1.5 text-sm',
        status === 'solved'
          ? 'text-ok-text'
          : status === 'attempted'
            ? 'text-warn-text'
            : 'text-fg-muted',
      )}
      data-testid="problem-card-status"
    >
      <ProblemStatusIcon status={status} />
      {PROBLEM_STATUS_LABEL[status]}
    </p>
  );
}

/**
 * On your own: no interviewer (so no key is needed) and no clock, in the language used last (the
 * pad can switch it). The interviewer's other settings are stored but never used.
 */
function useSolve(problem: ProblemSummary) {
  const router = useRouter();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => {
      const prefs = loadStartPrefs();
      return api.createPad({
        problemSlug: problem.slug,
        language: effectiveLanguage(prefs.language, problem),
        durationMin: null,
        interviewer: { ...prefs.interviewer, enabled: false, voice: false },
      });
    },
    onSuccess: (pad) => {
      void qc.invalidateQueries({ queryKey: qk.pads });
      router.push(`/pads/${pad.id}`);
    },
  });
}

/** Mount with the problem's slug as `key`: an error belongs to the problem it was raised on. */
export function SolveActions({ problem }: { problem: ProblemSummary }) {
  const solve = useSolve(problem);
  const pads = useQuery({ queryKey: qk.pads, queryFn: api.pads });
  const unfinished = resumable(attemptsOn(pads.data ?? [], problem.slug));
  const busy = isOpening(solve);
  return (
    <div className="space-y-2">
      {hasNothingToShow(pads) && (
        <LoadErrorLine onRetry={() => pads.refetch()}>
          Could not check for an unfinished attempt.
        </LoadErrorLine>
      )}
      {unfinished && (
        <Button asChild variant="primary" size="lg" className="w-full">
          <Link href={`/pads/${unfinished.id}`}>
            <PlayIcon /> Resume your attempt
          </Link>
        </Button>
      )}
      <Button
        variant={unfinished ? 'secondary' : 'primary'}
        size="lg"
        className="w-full"
        // Until the pads are known, starting could duplicate an attempt left unfinished.
        disabled={busy || pads.isPending}
        onClick={() => solve.mutate()}
      >
        {busy ? <Spinner /> : <PencilLineIcon />}
        {unfinished ? 'Start fresh' : 'Solve on your own'}
      </Button>
      <p className="text-center text-xs text-fg-muted">
        {unfinished
          ? `Started ${formatRelative(unfinished.startedAt)}. Starting fresh keeps that attempt.`
          : 'No interviewer and no clock: the editor, the tests and the problem.'}
      </p>
      {solve.error && <InlineError error={solve.error} />}
      <Button asChild size="lg" className="w-full">
        <Link href={interviewsHref('software', { problem: problem.slug })}>
          Set up an interview <ArrowRightIcon />
        </Link>
      </Button>
      <p className="text-center text-xs text-fg-muted">
        On the Interviews tab, with this problem chosen: practise with the AI, or interview someone
        on it.
      </p>
    </div>
  );
}
