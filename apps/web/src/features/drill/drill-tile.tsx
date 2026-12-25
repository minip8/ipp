'use client';
import { DRILL_LEVEL_LABEL, type DrillConfig } from '@ipp/contracts';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { GameTile } from '@/features/minigames/shell/game-tile';
import { api } from '@/lib/api';
import { plural } from '@/lib/format';
import { qk } from '@/lib/queries';
import { DRILL_HREF } from '@/lib/track';
import { bestFor, DURATION_LABEL, topDrillBest } from './logic';
import { loadDrillSetup } from './storage';

export function DrillTile({ testId = 'mg-card-drill' }: { testId?: string }) {
  const history = useQuery({ queryKey: qk.drillRuns, queryFn: api.drillRuns });
  // Read after mount: storage is per browser, and the first render must be the server's.
  const [setup, setSetup] = useState<DrillConfig | null>(null);
  useEffect(() => setSetup(loadDrillSetup()), []);
  const { data } = history;
  const best =
    data && setup
      ? (bestFor(data.bests, setup.durationSec, setup.level) ?? topDrillBest(data.bests))
      : null;
  return (
    <GameTile
      href={DRILL_HREF}
      testId={testId}
      title="Mental math drill"
      blurb="Timed arithmetic answered from the keyboard, the speed test trading interviews often start with."
      loading={history.isPending || (!!data && !setup)}
      played={
        !data
          ? undefined
          : data.totalRuns > 0
            ? {
                best: best !== null,
                text: (
                  <>
                    {best && (
                      <>
                        Best <span className="font-semibold text-fg tabular">{best.score}</span> at{' '}
                        {DURATION_LABEL[best.durationSec]} · {DRILL_LEVEL_LABEL[best.level]} ·{' '}
                      </>
                    )}
                    {plural(data.totalRuns, 'run')}
                  </>
                ),
              }
            : null
      }
    />
  );
}
