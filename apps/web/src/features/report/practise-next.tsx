'use client';
import type { PadDetail, ProblemDetail, QuantReport, Report, Track } from '@ipp/contracts';
import { useQuery } from '@tanstack/react-query';
import { ArrowRightIcon, RotateCwIcon } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { DifficultyBadge } from '@/components/domain';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { progressMap } from '@/features/new/logic';
import { bankHref, DEFAULT_FILTERS } from '@/features/quiz/bank-logic';
import { api } from '@/lib/api';
import { plural } from '@/lib/format';
import { qk, useProblemProgress } from '@/lib/queries';
import { interviewsHref, problemHref } from '@/lib/track';
import { missedAreas, nextProblems } from './next-logic';

/** Empty until both lists are there: without the progress it could suggest a solved problem. */
export function useNextProblems(problem: ProblemDetail | null, solved: boolean) {
  const enabled = problem !== null;
  const problems = useQuery({
    queryKey: qk.problems({}),
    queryFn: () => api.problems(),
    enabled,
  });
  const progress = useProblemProgress(enabled);
  if (!problem || !problems.data || !progress.data) return [];
  return nextProblems(problems.data, problem, progressMap(progress.data), solved);
}

function Row({ href, children, note }: { href: string; children: ReactNode; note?: ReactNode }) {
  return (
    <li>
      <Link
        href={href}
        className="flex items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-surface-2 focus-visible:outline-offset-[-2px]"
      >
        <span className="min-w-0 flex-1 font-medium">{children}</span>
        {note}
        <ArrowRightIcon className="size-3.5 shrink-0 text-fg-subtle" aria-hidden />
      </Link>
    </li>
  );
}

const Note = ({ children }: { children: ReactNode }) => (
  <span className="shrink-0 text-xs text-fg-muted">{children}</span>
);

function CodingRows({ problem, solved }: { problem: ProblemDetail; solved: boolean }) {
  // Which topics they share is not said: an unsolved problem's topics are hidden by default.
  const next = useNextProblems(problem, solved);
  return (
    <>
      {!solved && <Row href={problemHref(problem.slug)}>Try it again on your own</Row>}
      {next.map((p) => (
        <Row
          key={p.slug}
          href={problemHref(p.slug)}
          note={<DifficultyBadge difficulty={p.difficulty} />}
        >
          {p.title}
        </Row>
      ))}
    </>
  );
}

function QuantRows({ quant }: { quant: QuantReport }) {
  return missedAreas(quant).map((a) => (
    <Row
      key={`${a.topic}/${a.subtopic}`}
      href={bankHref(a.topic, DEFAULT_FILTERS, null, a.subtopic)}
      note={<Note>{a.questions > 1 ? plural(a.questions, 'question') : a.topicTitle}</Note>}
    >
      {a.subtopic}
    </Row>
  ));
}

/** Where to go from a practice pad's report; nothing for a room, whose reader interviewed. */
export function PractiseNext({
  pad,
  report,
  track,
}: {
  pad: PadDetail;
  report: Report;
  track: Track;
}) {
  if (pad.pad.kind === 'room' || pad.role !== 'owner') return null;
  const solved = report.stats.accepted === true;
  const alone = pad.interview?.total === 1 ? pad.interview.id : null;
  const nothing =
    !alone && (report.quant ? missedAreas(report.quant).length === 0 : pad.problem === null);
  if (nothing) return null;
  return (
    <Card aria-labelledby="next-heading" data-testid="practise-next" className="print:hidden">
      <CardHeader>
        <CardTitle id="next-heading">Practise next</CardTitle>
      </CardHeader>
      <ul className="divide-y divide-border">
        {report.quant ? (
          <QuantRows quant={report.quant} />
        ) : (
          pad.problem && <CodingRows problem={pad.problem} solved={solved} />
        )}
        {alone && (
          <Row
            href={interviewsHref(track, { again: alone })}
            note={<RotateCwIcon className="size-3.5 text-fg-subtle" aria-hidden />}
          >
            Use this interview’s plan again
          </Row>
        )}
      </ul>
    </Card>
  );
}
