'use client';
import type { ProblemStatus, ProblemSummary } from '@ipp/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRightIcon, PencilLineIcon, PlayIcon } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { InlineError, LoadErrorLine } from '@/components/states';
import { PROBLEM_STATUS_LABEL, ProblemStatusIcon } from '@/components/status-icon';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { effectiveLanguage } from '@/features/new/logic';
import { api } from '@/lib/api';
import { formatRelative } from '@/lib/format';
import { loadStartPrefs, type SoloClock, saveStartPrefs } from '@/lib/prefs';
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
 * On your own: no interviewer (so no key is needed), with a clock only if one is chosen, in the
 * language used last (the pad can switch it). The interviewer's other settings are stored but
 * never used.
 *
 * Mount with the problem's slug as `key`: an error belongs to the problem it was raised on.
 */
export function useSolve(problem: ProblemSummary) {
  const router = useRouter();
  const qc = useQueryClient();
  const pads = useQuery({ queryKey: qk.pads, queryFn: api.pads });
  const [clock, setClock] = useState<SoloClock>(null);
  useEffect(() => setClock(loadStartPrefs().soloMin), []);
  const solve = useMutation({
    mutationFn: () => {
      const prefs = loadStartPrefs();
      return api.createPad({
        problemSlug: problem.slug,
        language: effectiveLanguage(prefs.language, problem),
        durationMin: clock,
        interviewer: { ...prefs.interviewer, enabled: false, voice: false },
      });
    },
    onSuccess: (pad) => {
      void qc.invalidateQueries({ queryKey: qk.pads });
      router.push(`/pads/${pad.id}`);
    },
  });
  const busy = isOpening(solve);
  return {
    unfinished: resumable(attemptsOn(pads.data ?? [], problem.slug)),
    clock,
    setClock: (soloMin: SoloClock) => {
      setClock(soloMin);
      saveStartPrefs({ ...loadStartPrefs(), soloMin });
    },
    start: () => solve.mutate(),
    busy,
    // Until the pads are known, starting could duplicate an attempt left unfinished.
    disabled: busy || pads.isPending,
    error: solve.error,
    loadError: hasNothingToShow(pads),
    retry: () => pads.refetch(),
  };
}

type Solve = ReturnType<typeof useSolve>;

const NO_CLOCK = 'none';
const CLOCKS: { value: string; min: SoloClock; label: string }[] = [
  { value: NO_CLOCK, min: null, label: 'No clock' },
  { value: '30', min: 30, label: '30 min' },
  { value: '45', min: 45, label: '45 min' },
  { value: '60', min: 60, label: '60 min' },
];

export function SolveProblem({ problem }: { problem: ProblemSummary }) {
  return <SolveActions problem={problem} solve={useSolve(problem)} />;
}

export function SolveActions({ problem, solve }: { problem: ProblemSummary; solve: Solve }) {
  const { unfinished, clock, busy } = solve;
  return (
    <div className="space-y-2">
      {solve.loadError && (
        <LoadErrorLine onRetry={solve.retry}>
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
        pending={busy}
        disabled={solve.disabled && !busy}
        onClick={solve.start}
      >
        <PencilLineIcon />
        {unfinished ? 'Start fresh' : 'Solve on your own'}
      </Button>
      <Segmented
        aria-label="Clock"
        className="flex w-full max-sm:[&>*]:h-9 [&>*]:px-1"
        value={clock === null ? NO_CLOCK : String(clock)}
        onValueChange={(v) => solve.setClock(CLOCKS.find((c) => c.value === v)?.min ?? null)}
        options={CLOCKS}
      />
      <p className="text-center text-xs text-fg-muted">
        {unfinished
          ? `Started ${formatRelative(unfinished.startedAt)}. Starting fresh keeps that attempt.`
          : clock === null
            ? 'No interviewer and no clock: the editor, the tests and the problem.'
            : `No interviewer, and ${clock} minutes on the clock. You can carry on when they are up.`}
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

/** The main action at the bottom of a phone's screen, while the card with all of them is off it. */
export function SolveBar({ title, solve }: { title: string; solve: Solve }) {
  return (
    <div
      className="bottom-bar fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 px-4 pt-2 pb-[calc(0.5rem_+_env(safe-area-inset-bottom))] backdrop-blur-sm lg:hidden"
      data-testid="solve-bar"
    >
      <div className="mx-auto max-w-6xl space-y-2">
        <InlineError error={solve.error} />
        <div className="flex items-center gap-3">
          <p className="min-w-0 flex-1 truncate text-sm font-medium">{title}</p>
          {solve.unfinished ? (
            <Button asChild size="lg" variant="primary">
              <Link href={`/pads/${solve.unfinished.id}`}>
                <PlayIcon /> Resume
              </Link>
            </Button>
          ) : (
            <Button
              size="lg"
              variant="primary"
              pending={solve.busy}
              disabled={solve.disabled && !solve.busy}
              onClick={solve.start}
            >
              <PencilLineIcon /> Solve
              {solve.clock !== null && ` in ${solve.clock} min`}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
