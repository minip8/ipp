'use client';
import { useQuery } from '@tanstack/react-query';
import { FileIcon, SearchIcon, ShuffleIcon } from 'lucide-react';
import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import { CategoryBadge, DifficultyBadge, LANG_LABEL } from '@/components/domain';
import { ErrorState } from '@/components/states';
import { PROBLEM_STATUS_LABEL, ProblemStatusIcon } from '@/components/status-icon';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Segmented } from '@/components/ui/segmented';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import {
  type DifficultyFilter,
  effectiveLanguage,
  filterProblems,
  groupOptions,
  NO_FILTERS,
  pickRandom,
  progressMap,
  QUERY_MAX,
  randomPool,
  statusOf,
} from '@/features/new/logic';
import { ProblemPreview } from '@/features/new/problem-library';
import { usePad } from '@/features/pad/session';
import { api } from '@/lib/api';
import { hasNothingToShow, qk, useProblemProgress } from '@/lib/queries';
import { cn } from '@/lib/utils';
import { useHostView } from './host-tools';

const BLANK = '';

export function ChangeProblemDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Its state goes with it, so it opens afresh each time. */}
      <DialogContent className="max-w-lg lg:max-w-4xl">
        <ChangeProblem onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

/** The chosen problem once the choice has settled: the arrow keys pass over many on the way. */
function useSettled(slug: string): string {
  const [settled, setSettled] = useState(slug);
  useEffect(() => {
    const t = setTimeout(() => setSettled(slug), 200);
    return () => clearTimeout(t);
  }, [slug]);
  return settled;
}

const NEXT_ROW: Record<string, (at: number, last: number) => number> = {
  ArrowDown: (at, last) => (at < last ? at + 1 : 0),
  ArrowRight: (at, last) => (at < last ? at + 1 : 0),
  ArrowUp: (at, last) => (at > 0 ? at - 1 : last),
  ArrowLeft: (at, last) => (at > 0 ? at - 1 : last),
  Home: () => 0,
  End: (_, last) => last,
};

function ChangeProblem({ onClose }: { onClose: () => void }) {
  const { state, changeProblem } = usePad();
  const current = state.pad.problemSlug ?? BLANK;
  const problems = useQuery({ queryKey: qk.problems({}), queryFn: () => api.problems() });
  const progressQuery = useProblemProgress();
  const progress = useMemo(() => progressMap(progressQuery.data), [progressQuery.data]);
  const known = progressQuery.data !== undefined;
  const used = useHostView(state.pad.id).data?.used ?? [];
  const [query, setQuery] = useState('');
  const [difficulty, setDifficulty] = useState<DifficultyFilter>('all');
  const [group, setGroup] = useState('all');
  const [choice, setChoice] = useState(current);
  const [busy, setBusy] = useState(false);
  const library = useMemo(() => problems.data ?? [], [problems.data]);
  const list = useMemo(
    () => filterProblems(library, { ...NO_FILTERS, showTopics: false, query, difficulty, group }),
    [library, query, difficulty, group],
  );
  const picked = library.find((p) => p.slug === choice);
  const language = effectiveLanguage(state.pad.language, picked);
  const pool = randomPool(list, state.pad.language).filter(
    (p) => p.slug !== current && !used.includes(p.slug),
  );
  const settled = useSettled(choice);

  const rows = useRef(new Map<string, HTMLButtonElement>()).current;
  const order = [BLANK, ...list.map((p) => p.slug)];
  const tabStop = order.includes(choice) ? choice : BLANK;
  const go = (slug: string) => {
    setChoice(slug);
    rows.get(slug)?.focus();
  };
  const onRowKey = (e: KeyboardEvent) => {
    const at = order.findIndex((slug) => rows.get(slug) === e.target);
    const next = NEXT_ROW[e.key];
    if (!next || at === -1 || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    go(order[next(at, order.length - 1)] ?? BLANK);
  };
  const surprise = () => {
    const p = pickRandom(pool, choice);
    if (!p) return;
    setChoice(p.slug);
    rows.get(p.slug)?.scrollIntoView({ block: 'nearest' });
  };

  const confirm = async () => {
    setBusy(true);
    const ok = await changeProblem(choice === BLANK ? null : choice);
    setBusy(false);
    if (ok) onClose();
  };
  const row = (slug: string) => ({
    ref: (el: HTMLButtonElement | null) => {
      if (el) rows.set(slug, el);
      else rows.delete(slug);
    },
    type: 'button' as const,
    role: 'radio',
    'aria-checked': choice === slug,
    tabIndex: tabStop === slug ? 0 : -1,
    onClick: () => setChoice(slug),
    className: cn(
      'flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-surface-2 focus-visible:outline-offset-[-2px]',
      choice === slug &&
        'bg-accent-soft/40 shadow-[inset_2px_0_0_var(--accent)] hover:bg-accent-soft/50',
    ),
  });

  return (
    <>
      <DialogHeader>
        <DialogTitle>Change the problem</DialogTitle>
        <DialogDescription>
          Everyone in the room moves to the problem you choose. The code written so far is kept and
          comes back if you return to this problem.
        </DialogDescription>
      </DialogHeader>
      <DialogBody className="grid gap-4 pb-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-2.5">
          <div className="relative">
            <SearchIcon
              className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-fg-subtle"
              aria-hidden
            />
            <label htmlFor="change-problem-search" className="sr-only">
              Search problems
            </label>
            <input
              id="change-problem-search"
              value={query}
              maxLength={QUERY_MAX}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== 'ArrowDown') return;
                e.preventDefault();
                go(order.includes(choice) && choice !== BLANK ? choice : (order[1] ?? BLANK));
              }}
              placeholder="Search problems"
              className="h-8 w-full rounded-md border border-border-strong bg-surface pr-2.5 pl-8 text-sm outline-none placeholder:text-fg-subtle focus-visible:border-accent focus-visible:ring-3 focus-visible:ring-accent/20 max-lg:h-10 max-lg:text-base"
            />
          </div>
          <Segmented
            aria-label="Difficulty"
            className="flex w-full max-lg:[&>*]:h-9"
            value={difficulty}
            onValueChange={setDifficulty}
            options={[
              { value: 'all', label: 'All' },
              { value: 'easy', label: 'Easy' },
              { value: 'medium', label: 'Medium' },
              { value: 'hard', label: 'Hard' },
            ]}
          />
          <div className="flex gap-2">
            <Select value={group} onValueChange={setGroup}>
              <SelectTrigger className="min-w-0 flex-1 max-lg:h-10" aria-label="Topic">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All topics</SelectItem>
                {groupOptions(library).map((g) => (
                  <SelectItem key={g.slug} value={g.slug}>
                    {g.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button className="max-lg:h-10" onClick={surprise} disabled={pool.length === 0}>
              <ShuffleIcon /> Pick at random
            </Button>
          </div>
          <div
            role="radiogroup"
            aria-label="Problem"
            onKeyDown={onRowKey}
            className="stable-gutter h-72 divide-y divide-border overflow-y-auto rounded-md border border-border max-lg:h-[min(16rem,35dvh)]"
          >
            <button {...row(BLANK)}>
              <FileIcon className="size-3.5 shrink-0 text-fg-muted" aria-hidden />
              <span className="min-w-0 flex-1 font-medium">Blank editor</span>
              {current === BLANK && <span className="text-xs text-fg-subtle">current</span>}
            </button>
            {problems.isPending ? (
              <div className="space-y-2 p-3" role="status" aria-busy="true" aria-label="Loading">
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="h-5 w-1/2" />
                <Skeleton className="h-5 w-3/5" />
              </div>
            ) : hasNothingToShow(problems) ? (
              <ErrorState error={problems.error} onRetry={() => problems.refetch()} compact />
            ) : list.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-fg-muted">No problem matches.</p>
            ) : (
              list.map((p) => (
                <button key={p.slug} {...row(p.slug)}>
                  {known && (
                    <ProblemStatusIcon status={statusOf(progress, p.slug)} className="shrink-0" />
                  )}
                  <span className="min-w-0 flex-1 truncate font-medium">
                    {p.title}
                    {known && (
                      <span className="sr-only">
                        . {PROBLEM_STATUS_LABEL[statusOf(progress, p.slug)]}.
                      </span>
                    )}
                  </span>
                  {p.slug === current ? (
                    <span className="text-xs text-fg-subtle">current</span>
                  ) : (
                    used.includes(p.slug) && (
                      <span className="text-xs whitespace-nowrap text-fg-subtle">used here</span>
                    )
                  )}
                  <DifficultyBadge difficulty={p.difficulty} />
                </button>
              ))
            )}
          </div>
        </div>
        <section
          aria-label="Preview"
          className="stable-gutter min-w-0 overflow-y-auto rounded-md border border-border px-3 py-2.5 max-lg:max-h-[45dvh] lg:h-0 lg:min-h-full"
        >
          {picked ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="mr-1 font-medium">{picked.title}</h3>
                <DifficultyBadge difficulty={picked.difficulty} />
                <CategoryBadge category={picked.category} />
              </div>
              <ProblemPreview
                key={settled}
                whole
                slug={settled || picked.slug}
                unavailable="The statement could not be loaded. You can still choose this problem."
              />
            </div>
          ) : (
            <p className="text-sm text-fg-muted">
              No statement or tests: give the task yourself, and run the code as a program.
            </p>
          )}
        </section>
      </DialogBody>
      <DialogFooter>
        {language !== state.pad.language && (
          <p className="mr-auto text-sm text-warn-text" role="status" data-testid="language-switch">
            This switches the room to {LANG_LABEL[language]}.
          </p>
        )}
        <Button variant="ghost" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button
          variant="primary"
          onClick={() => void confirm()}
          disabled={busy || choice === current}
        >
          {busy && <Spinner />}
          Change problem
        </Button>
      </DialogFooter>
    </>
  );
}
