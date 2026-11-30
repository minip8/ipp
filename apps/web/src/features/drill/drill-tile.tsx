'use client';
/**
 * The mental math drill among the games of the Games tab: the first of the speed tests, with the
 * best of the setup last used in this browser.
 */
import { DRILL_LEVEL_LABEL, type DrillConfig } from '@ipp/contracts';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { GameTile } from '@/features/minigames/shell/game-tile';
import { api } from '@/lib/api';
import { plural } from '@/lib/format';
import { qk } from '@/lib/queries';
import { DRILL_HREF } from '@/lib/track';
import { bestFor, DURATION_LABEL } from './logic';
import { loadDrillSetup } from './storage';

export function DrillTile() {
  const history = useQuery({ queryKey: qk.drillRuns, queryFn: api.drillRuns });
  // Read after mount: storage is per browser, and the first render must be the server's.
  const [setup, setSetup] = useState<DrillConfig | null>(null);
  useEffect(() => setSetup(loadDrillSetup()), []);
  const best =
    setup && history.data ? bestFor(history.data.bests, setup.durationSec, setup.level) : null;
  return (
    <GameTile
      href={DRILL_HREF}
      testId="mg-card-drill"
      title="Mental math drill"
      blurb="Timed arithmetic answered from the keyboard, the speed test trading interviews often start with."
      best={
        best && setup && history.data ? (
          <>
            Best <span className="font-semibold text-fg tabular">{best.score}</span> at{' '}
            {DURATION_LABEL[setup.durationSec]} · {DRILL_LEVEL_LABEL[setup.level]} ·{' '}
            {plural(history.data.totalRuns, 'run')}
          </>
        ) : null
      }
    />
  );
}
