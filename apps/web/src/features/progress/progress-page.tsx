'use client';
import type { Progress, ProgressItem, ProgressWeek } from '@ipp/contracts';
import { useQuery } from '@tanstack/react-query';
import {
  CodeXmlIcon,
  DicesIcon,
  HistoryIcon,
  ListChecksIcon,
  type LucideIcon,
  MessagesSquareIcon,
  TimerIcon,
} from 'lucide-react';
import Link from 'next/link';
import { Fragment, useMemo, useState } from 'react';
import { PageHeader, TAB_PAGE } from '@/components/page-header';
import { RelativeTime } from '@/components/relative-time';
import { EmptyState, ErrorState } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { hasNothingToShow, qk } from '@/lib/queries';
import { practiceHref } from '@/lib/track';
import { useTrack } from '@/lib/track-hooks';
import { cn } from '@/lib/utils';
import { type Cell, calendarWeeks, dayText, describeItem, formatDay, LEVELS } from './logic';

const COUNTS: { key: keyof ProgressWeek; label: string }[] = [
  { key: 'solved', label: 'Problems solved' },
  { key: 'questions', label: 'Questions answered' },
  { key: 'interviews', label: 'Interviews' },
  { key: 'games', label: 'Games and drills' },
];

function Week({ week, lastWeek }: Pick<Progress, 'week' | 'lastWeek'>) {
  return (
    <section aria-labelledby="week-heading" className="mt-6">
      <h2 id="week-heading" className="font-medium">
        This week
      </h2>
      <dl className="mt-2 grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="progress-week">
        {COUNTS.map(({ key, label }) => (
          <Card key={key} className="p-4">
            <dt className="text-sm text-fg-muted">{label}</dt>
            <dd className="mt-1 text-2xl font-semibold">{week[key]}</dd>
            <dd className="mt-0.5 text-xs text-fg-muted">{lastWeek[key]} last week</dd>
          </Card>
        ))}
      </dl>
    </section>
  );
}

const SHADES = ['bg-surface-3', 'bg-accent/25', 'bg-accent/50', 'bg-accent/75', 'bg-accent'];
const WEEKDAYS = [
  ['Mon', true],
  ['Tue', false],
  ['Wed', true],
  ['Thu', false],
  ['Fri', true],
  ['Sat', false],
  ['Sun', true],
] as const;
const DAY: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' };

function Activity({ progress }: { progress: Progress }) {
  const weeks = useMemo(() => calendarWeeks(progress), [progress]);
  const [pointed, setPointed] = useState<Cell | null>(null);
  const shown = pointed ?? weeks.flat().find((c) => c.day === progress.today);
  const monthOf = (week: Cell[] | undefined) =>
    week?.[0] && formatDay(week[0].day, { month: 'short' });
  return (
    <Card aria-labelledby="activity-heading" data-testid="progress-activity">
      <CardHeader>
        <CardTitle id="activity-heading">Last {weeks.length} weeks</CardTitle>
      </CardHeader>
      <div className="p-4">
        {/* The list below says the same in words. */}
        <div
          aria-hidden
          className="grid grid-flow-col grid-cols-[2rem_repeat(12,minmax(0,1fr))] grid-rows-[1rem_repeat(7,auto)] text-2xs text-fg-muted"
          onPointerLeave={(e) => e.pointerType === 'mouse' && setPointed(null)}
        >
          <span />
          {WEEKDAYS.map(([day, shown]) => (
            <span key={day} className="self-center">
              {shown && day}
            </span>
          ))}
          {weeks.map((week, i) => (
            <Fragment key={week[0]?.day}>
              <span className="w-0 whitespace-nowrap pl-px">
                {monthOf(week) !== monthOf(weeks[i - 1]) && monthOf(week)}
              </span>
              {week.map((cell) =>
                cell.ahead ? (
                  <span key={cell.day} />
                ) : (
                  <span
                    key={cell.day}
                    className="p-px"
                    onPointerEnter={() => setPointed(cell)}
                    onPointerDown={() => setPointed(cell)}
                  >
                    <span
                      className={cn(
                        'block aspect-square rounded-sm',
                        SHADES[cell.level],
                        shown === cell && 'outline-2 outline-fg-muted',
                      )}
                    />
                  </span>
                ),
              )}
            </Fragment>
          ))}
        </div>
        <div className="mt-3 flex items-start justify-between gap-3 text-xs">
          <p aria-hidden data-testid="progress-day" className="min-h-8">
            {shown && (
              <>
                <span className="font-medium">
                  {shown.day === progress.today ? 'Today' : formatDay(shown.day, DAY)}
                </span>
                <span className="text-fg-muted">: {dayText(shown)}</span>
              </>
            )}
          </p>
          <p aria-hidden className="flex shrink-0 items-center gap-1 text-fg-muted">
            Less
            {Array.from({ length: LEVELS + 1 }, (_, i) => (
              <span key={SHADES[i]} className={cn('size-3 rounded-sm', SHADES[i])} />
            ))}
            More
          </p>
        </div>
        {progress.days.length > 0 && (
          <details className="mt-2 text-sm">
            <summary className="cursor-pointer text-fg-muted hover:text-fg max-sm:py-2">
              Show the days as a list
            </summary>
            <ul className="mt-2 max-h-64 space-y-1.5 overflow-y-auto">
              {progress.days.toReversed().map((d) => (
                <li key={d.day}>
                  <span className="font-medium">{formatDay(d.day, DAY)}</span>
                  <span className="text-fg-muted">: {dayText(d)}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </Card>
  );
}

const ICON: Record<ProgressItem['type'], LucideIcon> = {
  pad: CodeXmlIcon,
  interview: MessagesSquareIcon,
  assessment: TimerIcon,
  quiz: ListChecksIcon,
  bank: ListChecksIcon,
  editor: CodeXmlIcon,
  game: DicesIcon,
  drill: DicesIcon,
};

function Recent({ items }: { items: ProgressItem[] }) {
  const track = useTrack();
  return (
    <Card aria-labelledby="recent-heading" className="min-w-0" data-testid="progress-recent">
      <CardHeader>
        <CardTitle id="recent-heading">Recent activity</CardTitle>
      </CardHeader>
      {items.length === 0 ? (
        <EmptyState
          icon={HistoryIcon}
          title="Nothing practised yet"
          action={
            <Button asChild size="sm">
              <Link href={practiceHref(track)}>Go to Practice</Link>
            </Button>
          }
        >
          Problems, quizzes, interviews and games from both tracks show up here.
        </EmptyState>
      ) : (
        <ul className="divide-y divide-border">
          {items.map((item) => {
            const { title, detail, href } = describeItem(item);
            const Icon =
              item.type === 'pad' && !item.pad.solo ? MessagesSquareIcon : ICON[item.type];
            return (
              <li key={`${item.type}:${item.at}:${href}`}>
                <Link
                  href={href}
                  prefetch={false}
                  className="flex items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-surface-2 focus-visible:outline-offset-[-2px]"
                >
                  <Icon className="size-4 shrink-0 text-fg-subtle" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{title}</span>
                    <span className="mt-0.5 block truncate text-xs text-fg-muted">{detail}</span>
                  </span>
                  <span className="shrink-0 text-xs text-fg-muted">
                    <RelativeTime iso={item.at} />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

export function ProgressPage() {
  const progress = useQuery({ queryKey: qk.progress, queryFn: api.progress });
  return (
    <div className={TAB_PAGE}>
      <PageHeader title="Progress" />
      {progress.isPending ? (
        <div role="status" aria-busy="true" aria-label="Loading your progress">
          <Skeleton className="mt-6 h-32 w-full" />
          <Skeleton className="mt-6 h-96 w-full" />
        </div>
      ) : hasNothingToShow(progress) ? (
        <Card className="mt-6">
          <ErrorState error={progress.error} onRetry={() => progress.refetch()} />
        </Card>
      ) : (
        <>
          <Week week={progress.data.week} lastWeek={progress.data.lastWeek} />
          <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="lg:order-last">
              <Activity progress={progress.data} />
            </div>
            <Recent items={progress.data.recent} />
          </div>
        </>
      )}
    </div>
  );
}
