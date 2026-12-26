'use client';
import {
  DRILL_DURATIONS,
  DRILL_LEVEL_LABEL,
  DRILL_LEVELS,
  type DrillConfig,
  type DrillHistory,
  type DrillRun,
} from '@ipp/contracts';
import type { UseQueryResult } from '@tanstack/react-query';
import { TimerIcon, Trash2Icon } from 'lucide-react';
import { useState } from 'react';
import { RelativeTime } from '@/components/relative-time';
import { EmptyState, ErrorState } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ConfirmDeleteDialog,
  DeleteRowButton,
} from '@/features/delete-history/confirm-delete-dialog';
import { useClearDrillHistory, useDeleteDrillRun } from '@/features/delete-history/hooks';
import { clearDrillHistoryCopy, drillRunDeleteCopy } from '@/features/delete-history/logic';
import { RunFilter, RunRow } from '@/features/minigames/shell/history';
import { ScoreTrend } from '@/features/minigames/shell/trend';
import { formatPercent, formatRelative, plural } from '@/lib/format';
import { hasNothingToShow } from '@/lib/queries';
import { DRILL_HREF } from '@/lib/track';
import { cn } from '@/lib/utils';
import { bestFor, DURATION_LABEL, runAccuracy, sameSetup, setupLabel } from './logic';

const RECENT = 6;

function BestsTable({ history, config }: { history: DrillHistory; config: DrillConfig }) {
  return (
    <table className="w-full text-sm" data-testid="drill-bests">
      <thead>
        <tr className="text-xs text-fg-muted">
          <th scope="col" className="w-16 py-2 pl-4 text-left font-normal">
            <span className="sr-only">Length</span>
          </th>
          {DRILL_LEVELS.map((l) => (
            <th key={l} scope="col" className="py-2 pr-4 text-right font-medium">
              {DRILL_LEVEL_LABEL[l]}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {DRILL_DURATIONS.map((d) => (
          <tr key={d} className="border-t border-border">
            <th scope="row" className="py-2 pl-4 text-left text-xs font-medium text-fg-muted">
              {DURATION_LABEL[d]}
            </th>
            {DRILL_LEVELS.map((l) => {
              const best = bestFor(history.bests, d, l);
              const chosen = config.durationSec === d && config.level === l;
              return (
                <td
                  key={l}
                  className={cn(
                    'py-2 pr-4 text-right tabular',
                    best ? 'font-semibold' : 'text-fg-subtle',
                    chosen && 'bg-accent-soft/40',
                  )}
                  aria-current={chosen ? 'true' : undefined}
                >
                  {best ? best.score : '–'}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function DrillHistoryPanel({
  history,
  config,
}: {
  history: UseQueryResult<DrillHistory>;
  config: DrillConfig;
}) {
  const [showAll, setShowAll] = useState(false);
  const [allSetups, setAllSetups] = useState(false);
  const [toDelete, setToDelete] = useState<DrillRun | null>(null);
  const [clearing, setClearing] = useState(false);
  const deleteRun = useDeleteDrillRun();
  const clearAll = useClearDrillHistory();
  const data = history.data;
  const ofSetup = data?.runs.filter((r) => sameSetup(r.config, config)) ?? [];
  const listed = allSetups ? (data?.runs ?? []) : ofSetup;
  const runs = showAll ? listed : listed.slice(0, RECENT);
  return (
    <Card aria-labelledby="drill-history-heading" className="min-w-0">
      <CardHeader>
        <CardTitle id="drill-history-heading">Your runs</CardTitle>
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
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : hasNothingToShow(history) ? (
        <ErrorState error={history.error} onRetry={() => history.refetch()} compact />
      ) : !data || data.runs.length === 0 ? (
        <EmptyState icon={TimerIcon} title="No runs yet">
          Your scores and bests show up here after your first run.
        </EmptyState>
      ) : (
        <>
          <section aria-label="Bests">
            {data.bests.length > 0 ? (
              <>
                <p className="px-4 pt-3 text-xs font-medium text-fg-muted">
                  Bests, with every category on
                </p>
                <BestsTable history={data} config={config} />
              </>
            ) : (
              <p className="px-4 py-3 text-sm text-fg-muted">
                No bests yet: a run with every category on sets one.
              </p>
            )}
          </section>
          <section aria-label="Recent runs" className="border-t border-border">
            <ScoreTrend runs={ofSetup} label={setupLabel(config)} />
            <RunFilter
              all={allSetups}
              onChange={setAllSetups}
              one="This setup"
              every="All setups"
            />
            {listed.length === 0 && (
              <p className="border-t border-border px-4 py-3 text-sm text-fg-muted">
                No recent runs with this setup.
              </p>
            )}
            <ul className="divide-y divide-border border-t border-border" data-testid="drill-runs">
              {runs.map((r) => {
                const acc = runAccuracy(r);
                return (
                  <li key={r.id} className="flex items-center gap-4 py-2.5 pr-2 pl-4">
                    <RunRow
                      href={DRILL_HREF}
                      run={r.id}
                      title={setupLabel(r.config)}
                      detail={
                        <>
                          <RelativeTime iso={r.finishedAt} />
                          {acc !== null && <> · {formatPercent(acc)} accuracy</>}
                        </>
                      }
                      score={r.score}
                      unit="score"
                    />
                    <DeleteRowButton
                      action="Delete run"
                      name={`${setupLabel(r.config)}, ${formatRelative(r.finishedAt)}`}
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
        copy={toDelete && data ? drillRunDeleteCopy(toDelete, data.bests) : null}
        confirmKey={toDelete?.id ?? null}
        onConfirm={async () => {
          if (toDelete) await deleteRun(toDelete.id);
        }}
        onClose={() => setToDelete(null)}
      />
      <ConfirmDeleteDialog
        copy={clearing && data ? clearDrillHistoryCopy(data.totalRuns) : null}
        confirmKey={clearing ? 'all' : null}
        onConfirm={clearAll}
        onClose={() => setClearing(false)}
      />
    </Card>
  );
}
