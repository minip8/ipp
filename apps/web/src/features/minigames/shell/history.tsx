'use client';
/** One game's bests (per mode) and the user's recent runs of it, with deleting. */
import type { Minigame, MinigameHistory, MinigameRun } from '@ipp/contracts';
import { MINIGAME_SPECS } from '@ipp/contracts';
import { type UseQueryResult, useQueryClient } from '@tanstack/react-query';
import { Gamepad2Icon, Trash2Icon } from 'lucide-react';
import { useState } from 'react';
import { EmptyState, ErrorState } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ConfirmDeleteDialog,
  DeleteRowButton,
} from '@/features/delete-history/confirm-delete-dialog';
import { alreadyGone } from '@/features/delete-history/logic';
import { api } from '@/lib/api';
import { formatRelative, plural } from '@/lib/format';
import { qk } from '@/lib/queries';
import { cn } from '@/lib/utils';
import { bestFor, clearHistoryCopy, modeLabel, runDeleteCopy, withoutRun } from './logic';
import type { AnyMinigameModule } from './types';

/** Recent runs shown before "Show all". */
const RECENT = 6;

/** A run's second line: what its game says of the result, when the result still reads. */
function summaryOf(module: AnyMinigameModule | undefined, run: MinigameRun): string | null {
  if (!module) return null;
  const parsed = module.spec.result.safeParse(run.result);
  return parsed.success ? module.summarize(parsed.data, run.mode) || null : null;
}

export function MinigameHistoryPanel({
  game,
  mode,
  history,
  module,
}: {
  game: Minigame;
  /** The mode chosen in the setup: its best is the highlighted one. */
  mode: string;
  history: UseQueryResult<MinigameHistory>;
  module: AnyMinigameModule | undefined;
}) {
  const spec = MINIGAME_SPECS[game];
  const qc = useQueryClient();
  const [showAll, setShowAll] = useState(false);
  const [toDelete, setToDelete] = useState<MinigameRun | null>(null);
  const [clearing, setClearing] = useState(false);
  const data = history.data;
  const runs = data ? (showAll ? data.runs : data.runs.slice(0, RECENT)) : [];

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
            <span className="text-xs text-fg-subtle tabular">{plural(data.totalRuns, 'run')}</span>
            <Button
              variant="ghost"
              size="xs"
              className="hover:bg-bad-soft hover:text-bad-text max-sm:h-9"
              onClick={() => setClearing(true)}
            >
              <Trash2Icon /> Clear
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
      ) : history.isError ? (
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
                      {best ? best.score : '—'}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </section>
          <section aria-label="Recent runs" className="border-t border-border">
            <ul className="divide-y divide-border" data-testid="mg-runs">
              {runs.map((r) => {
                const summary = summaryOf(module, r);
                return (
                  <li key={r.id} className="flex items-center gap-4 py-2.5 pr-2 pl-4">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">
                        {modeLabel(game, r.mode)}
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-fg-muted">
                        {formatRelative(r.finishedAt)}
                        {summary && <> · {summary}</>}
                      </span>
                    </span>
                    <span className="text-right">
                      <span className="block text-base font-semibold tabular">{r.score}</span>
                      <span className="block text-2xs text-fg-subtle">{spec.scoreUnit}</span>
                    </span>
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
            {data.runs.length > RECENT && (
              <div className="border-t border-border px-2 py-1.5">
                <Button variant="ghost" size="sm" onClick={() => setShowAll((v) => !v)}>
                  {showAll ? 'Show fewer' : `Show all ${data.runs.length}`}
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
