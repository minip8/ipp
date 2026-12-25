'use client';
import {
  MINIGAME_GROUP_INFO,
  MINIGAME_GROUPS,
  MINIGAME_SPECS,
  MINIGAMES,
  type MinigameOverview,
} from '@ipp/contracts';
import { type UseQueryResult, useQuery } from '@tanstack/react-query';
import { InlineError } from '@/components/states';
import { DrillTile } from '@/features/drill/drill-tile';
import { api } from '@/lib/api';
import { plural } from '@/lib/format';
import { qk } from '@/lib/queries';
import { gameHref } from '@/lib/track';
import { GameTile } from './game-tile';
import { modeLabel, topBest } from './logic';
import { UnsavedRuns, useRunSaver } from './run-saver';

function GameCard({
  game,
  overview,
}: {
  game: (typeof MINIGAMES)[number];
  overview: UseQueryResult<MinigameOverview>;
}) {
  const spec = MINIGAME_SPECS[game];
  const played = overview.data?.games.find((g) => g.game === game);
  const best = played ? topBest(played.bests, game) : null;
  return (
    <GameTile
      href={gameHref(game)}
      testId={`mg-card-${game}`}
      title={spec.title}
      blurb={spec.blurb}
      loading={overview.isPending}
      played={
        !overview.data
          ? undefined
          : played
            ? {
                best: best !== null,
                text: (
                  <>
                    {best && (
                      <>
                        Best <span className="font-semibold text-fg tabular">{best.score}</span>
                        {spec.modes.length > 1 && <> at {modeLabel(game, best.mode)}</>} ·{' '}
                      </>
                    )}
                    {plural(played.runs, 'run')}
                  </>
                ),
              }
            : null
      }
    />
  );
}

export function MinigameLobby() {
  const overview = useQuery({ queryKey: qk.minigames, queryFn: api.minigames });
  const saver = useRunSaver();
  return (
    <div data-testid="mg-lobby">
      <InlineError error={overview.error} className="mb-4" />
      <UnsavedRuns saver={saver} className="mb-4" />
      <div className="space-y-8">
        {MINIGAME_GROUPS.map((group) => (
          <section key={group} aria-labelledby={`mg-group-${group}`}>
            <h2 id={`mg-group-${group}`} className="text-sm font-semibold">
              {MINIGAME_GROUP_INFO[group].label}
            </h2>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {group === 'speed' && <DrillTile />}
              {MINIGAMES.filter((g) => MINIGAME_SPECS[g].group === group).map((g) => (
                <GameCard key={g} game={g} overview={overview} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
