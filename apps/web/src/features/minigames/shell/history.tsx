'use client';
import type { Minigame, MinigameHistory, MinigameRun } from '@ipp/contracts';
import { MINIGAME_SPECS } from '@ipp/contracts';
import { type UseQueryResult, useQueryClient } from '@tanstack/react-query';
import { Gamepad2Icon, Trash2Icon } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { RelativeTime } from '@/components/relative-time';
import { EmptyState, ErrorState } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Segmented } from '@/components/ui/segmented';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ConfirmDeleteDialog,
  DeleteRowButton,
} from '@/features/delete-history/confirm-delete-dialog';
import { alreadyGone } from '@/features/delete-history/logic';
import { api } from '@/lib/api';
import { formatRelative, plural } from '@/lib/format';
import { hasNothingToShow, qk } from '@/lib/queries';
import { gameHref } from '@/lib/track';
import { cn } from '@/lib/utils';
import { bestFor, clearHistoryCopy, modeLabel, runDeleteCopy, withoutRun } from './logic';
import { RunLink } from './run-link';
import { ScoreTrend } from './trend';
import type { AnyMinigameModule } from './types';

const RECENT = 6;

function summaryOf(module: AnyMinigameModule | undefined, run: MinigameRun): string | null {
  if (!module) return null;
  const parsed = module.spec.result.safeParse(run.result);
  return parsed.success ? module.summarize(parsed.data, run.mode) || null : null;
}

/** A past run in a list: it opens what the run was. */
export function RunRow({
  href,
  run,
  title,
  detail,
  score,
  unit,
}: {
  href: string;
  run: string;
  title: string;
  detail: ReactNode;
  score: number;
  unit: string;
}) {
  return (
    <RunLink
      href={href}
      run={run}
      className="group -my-2.5 -ml-4 flex min-w-0 flex-1 items-center gap-4 py-2.5 pl-4 focus-visible:-outline-offset-2"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium group-hover:underline">{title}</span>
        <span className="mt-0.5 block truncate text-xs text-fg-muted">{detail}</span>
      </span>
      <span className="text-right">
        <span className="block text-base font-semibold tabular">{score}</span>
        <span className="block text-2xs text-fg-subtle">{unit}</span>
      </span>
    </RunLink>
  );
}

/** Scores of different modes do not compare, so the list starts with the chosen one alone. */
export function RunFilter({
  all,
  onChange,
  one,
  every,
}: {
  all: boolean;
  onChange: (all: boolean) => void;
  one: string;
  every: string;
}) {
  return (
    <div className="px-4 py-3">
      <Segmented
        size="sm"
        aria-label="Runs shown"
        className="flex w-full"
        value={all ? 'all' : 'one'}
        onValueChange={(v) => onChange(v === 'all')}
        options={[
          { value: 'one', label: one },
          { value: 'all', label: every },
        ]}
      />
    </div>
  );
}

export function MinigameHistoryPanel({
  game,
  mode,
  history,
  module,
}: {
  game: Minigame;
  mode: string;
  history: UseQueryResult<MinigameHistory>;
  module: AnyMinigameModule | undefined;
}) {
  const spec = MINIGAME_SPECS[game];
  const qc = useQueryClient();
  const [showAll, setShowAll] = useState(false);
  const [allModes, setAllModes] = useState(false);
  const [toDelete, setToDelete] = useState<MinigameRun | null>(null);
  const [clearing, setClearing] = useState(false);
  const data = history.data;
  const ofMode = data?.runs.filter((r) => r.mode === mode) ?? [];
  const listed = allModes ? (data?.runs ?? []) : ofMode;
  const runs = showAll ? listed : listed.slice(0, RECENT);

  const settle = (h: MinigameHistory) => {
    qc.setQueryData<MinigameHistory>(qk.minigameRuns(game), h);
    void qc.invalidateQueries({ queryKey: qk.minigames, exact: true });
  };
  const deleteRun = async (id: string) => {
    try {
      settle(await api.deleteMinigameRun(id));
    } catch (e) {
      if (!alreadyGone(e)) throw e;
      qc.setQueryData<MinigameHistory>(qk.minigameRuns(game), (old) => withoutRun(old, id));
      void qc.invalidateQueries({ queryKey: qk.minigames });
    }
  };

  return (
    <Card aria-labelledby="mg-history-heading" className="min-w-0">
      <CardHeader>
        <CardTitle id="mg-history-heading">Your runs</CardTitle>
        {data && data.totalRuns > 0 && (
          <span className="ml-auto flex items-center gap-2">
            <span className="text-xs text-fg-subtle tabular">
              {data.runs.length < data.totalRuns && `Latest ${data.runs.length} of `}
              {plural(data.totalRuns, 'run')}
            </span>
            <Button
              variant="ghost"
              size="xs"
              className="hover:bg-bad-soft hover:text-bad-text max-sm:h-9"
              onClick={() => setClearing(true)}
            >
              <Trash2Icon /> Clear history
            </Button>
          </span>
        )}
      </CardHeader>
      {history.isPending ? (
        <div role="status" className="space-y-3 p-4" aria-busy="true" aria-label="Loading runs">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : hasNothingToShow(history) ? (
        <ErrorState error={history.error} onRetry={() => history.refetch()} compact />
      ) : !data || data.runs.length === 0 ? (
        <EmptyState icon={Gamepad2Icon} title="No runs yet">
          Your scores and bests show up here after your first run.
        </EmptyState>
      ) : (
        <>
          <section aria-label="Bests">
            <p className="px-4 pt-3 text-xs font-medium text-fg-muted">Bests</p>
            <dl className="px-4 pt-1 pb-3" data-testid="mg-bests">
              {spec.modes.map((m) => {
                const best = bestFor(data.bests, game, m.id);
                return (
                  <div
                    key={m.id}
                    className={cn(
                      '-mx-2 flex items-baseline justify-between gap-3 rounded-md px-2 py-1 text-sm',
                      m.id === mode && 'bg-accent-soft/40',
                    )}
                    aria-current={m.id === mode ? 'true' : undefined}
                  >
                    <dt className="text-fg-muted">{m.label}</dt>
                    <dd className={cn('tabular', best ? 'font-semibold' : 'text-fg-subtle')}>
                      {best ? best.score : '–'}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </section>
          <section aria-label="Recent runs" className="border-t border-border">
            <ScoreTrend runs={ofMode} label={modeLabel(game, mode)} />
            {spec.modes.length > 1 && (
              <RunFilter
                all={allModes}
                onChange={setAllModes}
                one={modeLabel(game, mode)}
                every="All modes"
              />
            )}
            {listed.length === 0 && (
              <p className="border-t border-border px-4 py-3 text-sm text-fg-muted">
                No recent runs at {modeLabel(game, mode)}.
              </p>
            )}
            <ul className="divide-y divide-border border-t border-border" data-testid="mg-runs">
              {runs.map((r) => {
                const summary = summaryOf(module, r);
                return (
                  <li key={r.id} className="flex items-center gap-4 py-2.5 pr-2 pl-4">
                    <RunRow
                      href={gameHref(game)}
                      run={r.id}
                      title={modeLabel(game, r.mode)}
                      detail={
                        <>
                          <RelativeTime iso={r.finishedAt} />
                          {summary && <> · {summary}</>}
                        </>
                      }
                      score={r.score}
                      unit={spec.scoreUnit}
                    />
                    <DeleteRowButton
                      action="Delete run"
                      name={`${modeLabel(game, r.mode)}, ${formatRelative(r.finishedAt)}`}
                      onClick={() => setToDelete(r)}
                      className="-ml-2 shrink-0 max-sm:size-10 max-sm:[&_svg]:size-4"
                    />
                  </li>
                );
              })}
            </ul>
            {listed.length > RECENT && (
              <div className="border-t border-border px-2 py-1.5">
                <Button variant="ghost" size="sm" onClick={() => setShowAll((v) => !v)}>
                  {showAll ? 'Show fewer' : `Show all ${listed.length}`}
                </Button>
              </div>
            )}
          </section>
        </>
      )}
      <ConfirmDeleteDialog
        copy={toDelete && data ? runDeleteCopy(toDelete, data.bests) : null}
        confirmKey={toDelete?.id ?? null}
        onConfirm={async () => {
          if (toDelete) await deleteRun(toDelete.id);
        }}
        onClose={() => setToDelete(null)}
      />
      <ConfirmDeleteDialog
        copy={clearing && data ? clearHistoryCopy(game, data.totalRuns) : null}
        confirmKey={clearing ? 'all' : null}
        onConfirm={async () => settle(await api.clearMinigameHistory(game))}
        onClose={() => setClearing(false)}
      />
    </Card>
  );
}
