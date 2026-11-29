'use client';
/**
 * The assessment games (/quant/practice/games): every game by what it exercises, each with the
 * user's best and how often they have played it.
 */
import {
  MINIGAME_GROUP_INFO,
  MINIGAME_GROUPS,
  MINIGAME_SPECS,
  MINIGAMES,
  type MinigameOverview,
} from '@ipp/contracts';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeftIcon, ChevronRightIcon, TrophyIcon } from 'lucide-react';
import Link from 'next/link';
import { InlineError } from '@/components/states';
import { api } from '@/lib/api';
import { plural } from '@/lib/format';
import { qk } from '@/lib/queries';
import { gameHref, tabHref } from '@/lib/track';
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
    <li>
      <Link
        href={gameHref(game)}
        data-testid={`mg-card-${game}`}
        className="group flex h-full flex-col rounded-lg border border-border bg-surface p-4 transition-colors hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <span className="flex items-center gap-2">
          <span className="text-sm font-semibold">{spec.title}</span>
          <ChevronRightIcon
            className="ml-auto size-4 shrink-0 text-fg-subtle transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        </span>
        <span className="mt-1 block text-sm text-fg-muted">{spec.blurb}</span>
        <span className="mt-auto flex items-center gap-1.5 pt-3 text-xs text-fg-muted">
          {best && played ? (
            <>
              <TrophyIcon className="size-3.5 shrink-0 text-warn" aria-hidden />
              <span>
                Best <span className="font-semibold text-fg tabular">{best.score}</span>
                {spec.modes.length > 1 && <> at {modeLabel(game, best.mode)}</>} ·{' '}
                {plural(played.runs, 'run')}
              </span>
            </>
          ) : (
            <span className="text-fg-subtle">Not played yet</span>
          )}
        </span>
      </Link>
    </li>
  );
}

export function MinigameLobby() {
  const overview = useQuery({ queryKey: qk.minigames, queryFn: api.minigames });
  const played = new Map(overview.data?.games.map((g) => [g.game, g]));
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 pb-[calc(2rem_+_env(safe-area-inset-bottom))] sm:px-6">
      <Link
        href={tabHref('quant', 'practice')}
        className="-ml-1 inline-flex items-center gap-0.5 rounded-sm text-sm text-fg-muted transition-colors hover:text-fg"
      >
        <ChevronLeftIcon className="size-4" aria-hidden />
        Practice
      </Link>
      <h1 className="mt-2 text-xl font-semibold tracking-tight">Assessment games</h1>
      <p className="mt-1 max-w-2xl text-sm text-fg-muted">
        The short tests of trading firms' online assessments: speed, memory, attention, planning and
        judgement under uncertainty. Each takes a few minutes, is scored the same way every time,
        and keeps your best.
      </p>
      <InlineError error={overview.error} className="mt-4" />
      <div className="mt-6 space-y-8">
        {MINIGAME_GROUPS.map((group) => (
          <section key={group} aria-labelledby={`mg-group-${group}`}>
            <h2 id={`mg-group-${group}`} className="text-sm font-semibold">
              {MINIGAME_GROUP_INFO[group].label}
            </h2>
            <p className="mt-0.5 text-sm text-fg-muted">{MINIGAME_GROUP_INFO[group].hint}</p>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
