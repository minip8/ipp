'use client';
/**
 * The Games tab of the Quant track's Practice (`/quant/practice?view=games`): every game by what
 * it exercises, each with the user's best and how often they have played it. The mental math
 * drill is the first of the speed tests; it is not a minigame (its runs and bests are its own,
 * §8.1), but to the person practising it is one more game.
 */
import {
  MINIGAME_GROUP_INFO,
  MINIGAME_GROUPS,
  MINIGAME_SPECS,
  MINIGAMES,
  type MinigameOverview,
} from '@ipp/contracts';
import { useQuery } from '@tanstack/react-query';
import { InlineError } from '@/components/states';
import { DrillTile } from '@/features/drill/drill-tile';
import { api } from '@/lib/api';
import { plural } from '@/lib/format';
import { qk } from '@/lib/queries';
import { gameHref } from '@/lib/track';
import { GameTile } from './game-tile';
import { modeLabel, topBest } from './logic';

function GameCard({
  game,
  played,
}: {
  game: (typeof MINIGAMES)[number];
  played: MinigameOverview['games'][number] | undefined;
}) {
  const spec = MINIGAME_SPECS[game];
  const best = played ? topBest(played.bests, game) : null;
  return (
    <GameTile
      href={gameHref(game)}
      testId={`mg-card-${game}`}
      title={spec.title}
      blurb={spec.blurb}
      best={
        best && played ? (
          <>
            Best <span className="font-semibold text-fg tabular">{best.score}</span>
            {spec.modes.length > 1 && <> at {modeLabel(game, best.mode)}</>} ·{' '}
            {plural(played.runs, 'run')}
          </>
        ) : null
      }
    />
  );
}

export function MinigameLobby() {
  const overview = useQuery({ queryKey: qk.minigames, queryFn: api.minigames });
  const played = new Map(overview.data?.games.map((g) => [g.game, g]));
  return (
    <div data-testid="mg-lobby">
      <InlineError error={overview.error} className="mb-4" />
      <div className="space-y-8">
        {MINIGAME_GROUPS.map((group) => (
          <section key={group} aria-labelledby={`mg-group-${group}`}>
            <h2 id={`mg-group-${group}`} className="text-sm font-semibold">
              {MINIGAME_GROUP_INFO[group].label}
            </h2>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {group === 'speed' && <DrillTile />}
              {MINIGAMES.filter((g) => MINIGAME_SPECS[g].group === group).map((g) => (
                <GameCard key={g} game={g} played={played.get(g)} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
