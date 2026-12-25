'use client';
import {
  MINIGAME_GROUP_INFO,
  MINIGAME_GROUPS,
  MINIGAME_SPECS,
  MINIGAMES,
  type Minigame,
  type MinigameOverview,
} from '@ipp/contracts';
import { type UseQueryResult, useQuery } from '@tanstack/react-query';
import { ChevronRightIcon, ShuffleIcon } from 'lucide-react';
import Link from 'next/link';
import { InlineError } from '@/components/states';
import { Skeleton } from '@/components/ui/skeleton';
import { DrillTile } from '@/features/drill/drill-tile';
import { api } from '@/lib/api';
import { plural } from '@/lib/format';
import { qk } from '@/lib/queries';
import { gameHref, MIXED_SET_HREF } from '@/lib/track';
import { GameTile } from './game-tile';
import { modeLabel, topBest } from './logic';
import { UnsavedRuns, useRunSaver } from './run-saver';

const RECENT = 3;

function GameCard({
  game,
  overview,
  testId = `mg-card-${game}`,
}: {
  game: Minigame;
  testId?: string;
  overview: UseQueryResult<MinigameOverview>;
}) {
  const spec = MINIGAME_SPECS[game];
  const played = overview.data?.games.find((g) => g.game === game);
  const best = played ? topBest(played.bests, game) : null;
  return (
    <GameTile
      href={gameHref(game)}
      testId={testId}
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

const TILES = 'mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3';

/** The games played last, the drill among them. */
function Recent({ overview }: { overview: UseQueryResult<MinigameOverview> }) {
  const drill = useQuery({ queryKey: qk.drillRuns, queryFn: api.drillRuns });
  const lastDrill = drill.data?.runs[0]?.finishedAt;
  const loading = overview.isPending || drill.isPending;
  const played = [
    ...(overview.data?.games.map((g) => ({ game: g.game, at: Date.parse(g.lastPlayedAt) })) ?? []),
    ...(lastDrill ? [{ game: 'drill' as const, at: Date.parse(lastDrill) }] : []),
  ]
    .sort((a, b) => b.at - a.at)
    .slice(0, RECENT);
  if (!loading && played.length === 0) return null;
  return (
    <section aria-labelledby="mg-recent" data-testid="mg-recent" aria-busy={loading}>
      <h2 id="mg-recent" className="text-sm font-semibold">
        Recent
      </h2>
      {loading ? (
        <div className={TILES}>
          {Array.from({ length: RECENT }, (_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: placeholders
            <Skeleton key={i} className="h-30 rounded-lg" />
          ))}
        </div>
      ) : (
        <ul className={TILES}>
          {played.map(({ game }) =>
            game === 'drill' ? (
              <DrillTile key={game} testId="mg-recent-drill" />
            ) : (
              <GameCard key={game} game={game} overview={overview} testId={`mg-recent-${game}`} />
            ),
          )}
        </ul>
      )}
    </section>
  );
}

function MixedSetLink() {
  return (
    <Link
      href={MIXED_SET_HREF}
      data-testid="mg-mixed-set"
      className="group flex items-center gap-3 rounded-lg border border-border bg-surface p-4 transition-colors hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <ShuffleIcon className="size-5 shrink-0 text-accent-text" aria-hidden />
      <span className="min-w-0">
        <span className="block text-sm font-semibold">Mixed set</span>
        <span className="block text-sm text-fg-muted">
          Five games in one sitting, one of each kind, the least recently played first.
        </span>
      </span>
      <ChevronRightIcon
        className="ml-auto size-4 shrink-0 text-fg-subtle transition-transform group-hover:translate-x-0.5"
        aria-hidden
      />
    </Link>
  );
}

function JumpLinks() {
  return (
    <nav aria-label="Kinds of game" className="flex flex-wrap gap-2 sm:hidden">
      {MINIGAME_GROUPS.map((group) => (
        <a
          key={group}
          href={`#mg-group-${group}`}
          className="flex h-9 items-center rounded-md border border-border bg-surface px-3 text-sm text-fg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {MINIGAME_GROUP_INFO[group].label}
        </a>
      ))}
    </nav>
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
        <MixedSetLink />
        <Recent overview={overview} />
        <JumpLinks />
        {MINIGAME_GROUPS.map((group) => (
          <section key={group} aria-labelledby={`mg-group-${group}`}>
            <h2 id={`mg-group-${group}`} className="scroll-mt-20 text-sm font-semibold">
              {MINIGAME_GROUP_INFO[group].label}
            </h2>
            <ul className={TILES}>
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
