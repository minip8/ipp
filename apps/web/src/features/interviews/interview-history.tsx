'use client';
import { HISTORY_SEARCH_MAX, type HistoryFilters, type Track } from '@ipp/contracts';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { HistoryIcon, SearchIcon, XIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { EmptyState, ErrorState, InlineError } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import type { DeleteTarget } from '@/features/delete-pad/logic';
import { api } from '@/lib/api';
import { hasNothingToShow, qk } from '@/lib/queries';
import { cn } from '@/lib/utils';
import { hasFilters, rowPending } from './logic';
import { HistoryList } from './pad-lists';
import { ScoreTrend } from './score-trend';
import { useHistoryFilters } from './use-filters';

const SEARCH_DELAY_MS = 250;
const PENDING_REPORT_POLL_MS = 5000;
const ANY = 'any';

const KINDS: { value: NonNullable<HistoryFilters['kind']>; label: string }[] = [
  { value: 'staged', label: 'Several stages' },
  { value: 'coding', label: 'Coding' },
  { value: 'questions', label: 'Questions' },
  { value: 'room', label: 'With a person' },
];

const OUTCOMES: { value: NonNullable<HistoryFilters['outcome']>; label: string }[] = [
  { value: 'hire', label: 'Lean hire or better' },
  { value: 'no_hire', label: 'Lean no hire or worse' },
  { value: 'solved', label: 'Solved' },
  { value: 'unsolved', label: 'Not solved' },
];

function FilterSelect<V extends string>({
  label,
  any,
  value,
  options,
  onChange,
}: {
  label: string;
  any: string;
  value: V | undefined;
  options: { value: V; label: string }[];
  onChange: (v: V | undefined) => void;
}) {
  return (
    <Select value={value ?? ANY} onValueChange={(v) => onChange(v === ANY ? undefined : (v as V))}>
      <SelectTrigger
        aria-label={label}
        className="w-44 max-sm:h-10 max-sm:w-auto max-sm:min-w-0 max-sm:flex-1"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ANY}>{any}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Follows the URL (Back, "Clear filters"), and writes to it once the typing pauses. */
function SearchBox({ value, onChange }: { value: string; onChange: (q: string) => void }) {
  const [text, setText] = useState(value);
  const [seen, setSeen] = useState(value);
  const sent = useRef(value);
  // Only a value that this box did not send replaces what is typed: its own comes back late.
  if (value !== seen) {
    setSeen(value);
    if (value !== sent.current) {
      sent.current = value;
      setText(value);
    }
  }
  const change = useRef(onChange);
  change.current = onChange;
  useEffect(() => {
    const q = text.trim();
    if (q === sent.current) return;
    const t = setTimeout(() => {
      sent.current = q;
      change.current(q);
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(t);
  }, [text]);
  return (
    <div className="relative min-w-48 flex-1 max-sm:w-full max-sm:flex-none">
      <SearchIcon
        className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-fg-subtle"
        aria-hidden
      />
      <Input
        type="search"
        placeholder="Search by name or problem"
        aria-label="Search interviews"
        value={text}
        maxLength={HISTORY_SEARCH_MAX}
        onChange={(e) => setText(e.target.value)}
        // 16px on phones and tablets, or iOS zooms in on focus.
        className="h-8 pl-8 max-lg:text-md max-sm:h-10"
      />
    </div>
  );
}

const TITLE = 'Finished interviews';

export function InterviewHistory({
  track,
  onDelete,
}: {
  track: Track;
  onDelete: (t: DeleteTarget) => void;
}) {
  const [filters, setFilters] = useHistoryFilters();
  const history = useInfiniteQuery({
    queryKey: qk.interviewHistory(track, filters),
    queryFn: ({ pageParam }) =>
      api.interviewHistory({ ...filters, track, cursor: pageParam ?? undefined }),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next,
    placeholderData: keepPreviousData,
    refetchInterval: (q) =>
      q.state.data?.pages.some((p) => p.rows.some(rowPending)) ? PENDING_REPORT_POLL_MS : false,
  });

  if (hasNothingToShow(history))
    return (
      <Card>
        <ErrorState error={history.error} onRetry={() => history.refetch()} compact />
      </Card>
    );
  if (!history.data)
    return (
      <div role="status" aria-busy="true" aria-label="Loading interviews">
        <Skeleton className="h-64 w-full" />
      </div>
    );

  const rows = history.data.pages.flatMap((p) => p.rows);
  const total = history.data.pages[0]?.total ?? 0;
  const scores = history.data.pages[0]?.scores ?? [];
  const filtered = hasFilters(filters);
  const none = total === 0 && !filtered;
  return (
    <div className="space-y-4">
      <ScoreTrend scores={scores} />
      <Card aria-labelledby="history-heading">
        <CardHeader>
          <CardTitle id="history-heading">{TITLE}</CardTitle>
          {!none && (
            <span className="text-xs text-fg-subtle tabular" role="status">
              {filtered ? `${total} found` : `${total} completed`}
            </span>
          )}
        </CardHeader>
        {none ? (
          <EmptyState icon={HistoryIcon} title="No finished interviews yet">
            Interviews you finish show up here, each with a report.
          </EmptyState>
        ) : (
          <>
            <search
              className="flex flex-wrap items-center gap-2 border-b border-border p-3"
              aria-label="Filter finished interviews"
            >
              <SearchBox value={filters.q} onChange={(q) => setFilters({ q })} />
              <FilterSelect
                label="Kind of interview"
                any="Any kind"
                value={filters.kind}
                options={KINDS}
                onChange={(kind) => setFilters({ kind })}
              />
              <FilterSelect
                label="Outcome"
                any="Any outcome"
                value={filters.outcome}
                options={OUTCOMES}
                onChange={(outcome) => setFilters({ outcome })}
              />
            </search>
            {rows.length === 0 ? (
              <EmptyState
                icon={SearchIcon}
                title="No interviews match"
                action={
                  <Button
                    size="sm"
                    onClick={() => setFilters({ q: '', kind: undefined, outcome: undefined })}
                  >
                    <XIcon /> Clear filters
                  </Button>
                }
              >
                Try another word, kind or outcome.
              </EmptyState>
            ) : (
              <div
                className={cn(history.isPlaceholderData && 'opacity-60 transition-opacity')}
                aria-busy={history.isPlaceholderData}
              >
                <HistoryList label={TITLE} rows={rows} onDelete={onDelete} />
              </div>
            )}
            {(history.hasNextPage || history.isFetchNextPageError) && (
              <div className="space-y-2 border-t border-border p-3 text-center">
                {history.isFetchNextPageError && <InlineError error={history.error} />}
                <Button
                  size="sm"
                  className="max-sm:h-10 max-sm:w-full"
                  disabled={history.isFetchingNextPage}
                  onClick={() => history.fetchNextPage()}
                >
                  {history.isFetchingNextPage && <Spinner />}
                  Show more
                </Button>
                <p className="text-xs text-fg-subtle tabular">
                  Showing {rows.length} of {total}
                </p>
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
