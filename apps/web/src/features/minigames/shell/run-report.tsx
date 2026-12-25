'use client';
import { MINIGAME_SPECS, type Minigame, minigameScore } from '@ipp/contracts';
import { TrophyIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { ResultHeading } from './kit';
import { modeLabel } from './logic';
import type { AnyMinigameModule } from './types';

/** A run's score and its review: as it ends, and again from the history. */
export function RunReport({
  game,
  mode,
  modeName = modeLabel(game, mode),
  result,
  score,
  Review,
  newBest,
  actions,
  children,
}: {
  game: Minigame;
  mode: string;
  /** What the mode is called. Left out: as in the game's own list. */
  modeName?: string;
  result: unknown;
  /** As stored, for a past run. */
  score?: number;
  Review: AnyMinigameModule['Review'];
  newBest?: boolean;
  /** Shown beside the score and again under the review, which may be several screens long. */
  actions: ReactNode;
  children: ReactNode;
}) {
  const spec = MINIGAME_SPECS[game];
  // A result the game's own schema refuses was never one, or is from an older version of it.
  const parsed = spec.result.safeParse(result);
  return (
    <div className="mt-5 max-w-3xl space-y-4" data-testid="mg-results">
      <Card aria-labelledby="mg-result-heading">
        <div className="flex flex-wrap items-end gap-x-8 gap-y-4 p-4 sm:p-5">
          <div>
            <ResultHeading id="mg-result-heading" className="text-xs font-medium text-fg-muted">
              Score · {modeName}
            </ResultHeading>
            <p className="mt-1 flex items-baseline gap-2">
              <span
                className="text-4xl font-semibold tracking-tight tabular"
                data-testid="mg-result-score"
              >
                {score ?? (parsed.success ? minigameScore(game, mode, parsed.data) : 0)}
              </span>
              <span className="text-sm text-fg-muted">{spec.scoreUnit}</span>
              {newBest && (
                <Badge tone="ok" className="h-6 px-2 text-xs" data-testid="mg-new-best">
                  <TrophyIcon /> New best
                </Badge>
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 sm:ml-auto">{actions}</div>
        </div>
        <div className="border-t border-border px-4 py-3 sm:px-5">{children}</div>
      </Card>
      {parsed.success && (
        <Card aria-labelledby="mg-review-heading" data-testid="mg-review">
          <CardHeader>
            <CardTitle id="mg-review-heading">This run</CardTitle>
          </CardHeader>
          <Review mode={mode} result={parsed.data} />
          <div className="flex flex-wrap gap-2 border-t border-border p-4 sm:px-5">{actions}</div>
        </Card>
      )}
    </div>
  );
}
