'use client';
import {
  ASSESSMENT_PROBLEMS_MAX,
  ASSESSMENTS_SHOWN,
  type AssessmentSummary,
  type Difficulty,
  LANGUAGES,
  type Language,
} from '@ipp/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeftIcon, ArrowRightIcon, TimerIcon } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { LANG_LABEL } from '@/components/domain';
import { TAB_PAGE } from '@/components/page-header';
import { ErrorState, InlineError, useRetryCountdown } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import { Spinner } from '@/components/ui/spinner';
import { api } from '@/lib/api';
import { formatRelative, plural } from '@/lib/format';
import { loadStartPrefs, saveStartPrefs } from '@/lib/prefs';
import { hasNothingToShow, isOpening, qk } from '@/lib/queries';
import { assessmentHref, libraryHref } from '@/lib/track';

const SEGMENTS = 'flex w-full max-sm:[&>*]:h-9 [&>*]:px-1';
const MINUTES = ['45', '60', '90', '120'] as const;
const DIFFICULTIES: { value: Difficulty; label: string }[] = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
];

export function AssessmentSetup() {
  const router = useRouter();
  const qc = useQueryClient();
  const [count, setCount] = useState<'2' | '3'>('2');
  const [difficulties, setDifficulties] = useState<Difficulty[]>(['easy', 'medium', 'medium']);
  const [minutes, setMinutes] = useState<(typeof MINUTES)[number]>('60');
  const [reportedOnly, setReportedOnly] = useState(false);
  const [language, setLanguage] = useState<Language>('cpp');
  useEffect(() => setLanguage(loadStartPrefs().language), []);
  const start = useMutation({
    mutationFn: () => {
      saveStartPrefs({ ...loadStartPrefs(), language });
      return api.createAssessment({
        difficulties: difficulties.slice(0, Number(count)),
        reportedOnly,
        durationMin: Number(minutes),
        language,
      });
    },
    onSuccess: (a) => {
      qc.setQueryData(qk.assessment(a.id), a);
      void qc.invalidateQueries({ queryKey: qk.pads });
      void qc.invalidateQueries({ queryKey: qk.assessments, exact: true });
      router.push(assessmentHref(a.id));
    },
  });
  const wait = useRetryCountdown(start.error);
  return (
    <div className={TAB_PAGE}>
      <Link
        href={libraryHref()}
        className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg"
      >
        <ArrowLeftIcon className="size-3.5 shrink-0" aria-hidden /> Problems
      </Link>
      <h1 className="mt-2 text-xl font-semibold tracking-tight">Mock assessment</h1>
      <p className="mt-1 max-w-2xl text-sm text-fg-muted">
        Problems drawn at random under one clock, without an interviewer. Take them in any order and
        go between them as you like. Nothing is cut off when the time is up, but what you solve
        after it is marked as late.
      </p>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card className="space-y-5 p-4">
          <div className="space-y-1.5">
            <Label>Problems</Label>
            <Segmented
              aria-label="Number of problems"
              className={SEGMENTS}
              value={count}
              onValueChange={setCount}
              options={[
                { value: '2', label: '2' },
                { value: '3', label: '3' },
              ]}
            />
          </div>
          {Array.from({ length: ASSESSMENT_PROBLEMS_MAX }, (_, i) => i)
            .slice(0, Number(count))
            .map((i) => (
              <div key={i} className="space-y-1.5">
                <Label>Problem {i + 1}</Label>
                <Segmented
                  aria-label={`Difficulty of problem ${i + 1}`}
                  className={SEGMENTS}
                  value={difficulties[i] ?? 'medium'}
                  onValueChange={(d) =>
                    setDifficulties((all) => all.map((x, j) => (j === i ? d : x)))
                  }
                  options={DIFFICULTIES}
                />
              </div>
            ))}
          <div className="flex items-center gap-2 max-sm:min-h-10">
            <Checkbox
              id="reported-only"
              checked={reportedOnly}
              onCheckedChange={(v) => setReportedOnly(v === true)}
            />
            <label htmlFor="reported-only" className="text-sm select-none">
              Only problems candidates reported in online assessments
            </label>
          </div>
          <div className="space-y-1.5">
            <Label>Time for all of them</Label>
            <Segmented
              aria-label="Time for all of them"
              className={SEGMENTS}
              value={minutes}
              onValueChange={setMinutes}
              options={MINUTES.map((m) => ({ value: m, label: `${m} min` }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Language</Label>
            <Segmented
              aria-label="Language"
              className={SEGMENTS}
              value={language}
              onValueChange={setLanguage}
              options={LANGUAGES.map((l) => ({ value: l, label: LANG_LABEL[l] }))}
            />
          </div>
          <InlineError error={start.error} />
          <div>
            <Button
              variant="primary"
              size="lg"
              className="w-full"
              disabled={isOpening(start) || wait > 0}
              onClick={() => start.mutate()}
            >
              {isOpening(start) ? <Spinner /> : <TimerIcon />}
              {wait > 0 ? `Try again in ${wait}s` : 'Start the clock'}
            </Button>
            <p className="mt-2 text-center text-xs text-fg-muted">
              Problems you have not solved come first.
            </p>
          </div>
        </Card>
        <PastAssessments />
      </div>
    </div>
  );
}

const solvedInTime = (a: AssessmentSummary) =>
  a.problems.filter((p) => p.outcome === 'solved').length;

function PastAssessments() {
  const past = useQuery({ queryKey: qk.assessments, queryFn: api.assessments });
  if (!hasNothingToShow(past) && !past.data?.length) return null;
  return (
    <Card aria-labelledby="past-assessments">
      <CardHeader>
        <CardTitle id="past-assessments">Your mock assessments</CardTitle>
        {(past.data?.length ?? 0) >= ASSESSMENTS_SHOWN && (
          <span className="text-xs text-fg-subtle tabular">Latest {ASSESSMENTS_SHOWN}</span>
        )}
      </CardHeader>
      {hasNothingToShow(past) ? (
        <ErrorState error={past.error} onRetry={() => past.refetch()} compact />
      ) : (
        <ul className="divide-y divide-border">
          {past.data?.map((a) => (
            <li key={a.id}>
              <Link
                href={assessmentHref(a.id)}
                className="flex items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-surface-2 focus-visible:outline-offset-[-2px]"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">
                    {a.problems.map((p) => p.title).join(', ')}
                  </span>
                  <span className="mt-0.5 block text-xs text-fg-muted">
                    {plural(a.problems.length, 'problem')} in {a.durationMin} min ·{' '}
                    {formatRelative(a.startedAt)}
                  </span>
                </span>
                {a.status === 'active' ? (
                  <span className="inline-flex items-center gap-1 whitespace-nowrap font-medium text-accent-text">
                    Continue <ArrowRightIcon className="size-3.5" aria-hidden />
                  </span>
                ) : (
                  <span className="whitespace-nowrap text-fg-muted">
                    {solvedInTime(a)} of {a.problems.length} solved in time
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
