'use client';
import {
  isNewMinigameBest,
  MINIGAME_SPECS,
  type MinigameBest,
  minigameScore,
} from '@ipp/contracts';
import { useQueries, useQuery } from '@tanstack/react-query';
import { CheckIcon, PlayIcon, RotateCwIcon, TrophyIcon } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useRef, useState } from 'react';
import { ErrorState } from '@/components/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { hasNothingToShow, qk } from '@/lib/queries';
import { storage } from '@/lib/storage';
import { gameHref } from '@/lib/track';
import { ResultHeading } from './kit';
import { bestFor, MODES_KEY, modeLabel, randomSeed, runBody, seedFor } from './logic';
import { mixedSet, type SetGame } from './mixed-set';
import { BackToGames, PAGE } from './page';
import { moduleQuery } from './registry';
import { parseSeed } from './rng';
import { useRunGuard } from './run-guard';
import { type RunSaver, SaveNote, UnsavedRuns, useRunSaver } from './run-saver';

/** Fixed as the set starts: each run it saves changes what is least recently played. */
interface Sitting {
  games: SetGame[];
  bests: MinigameBest[];
  /** In order of play, null where nothing was recorded. */
  results: unknown[];
}

type Phase =
  | { name: 'setup' }
  | { name: 'run'; sitting: Sitting; seed: number; startedAt: number }
  | { name: 'pause' | 'results'; sitting: Sitting };

const scoreText = ({ game, mode }: SetGame, result: unknown) =>
  result === null
    ? 'nothing recorded'
    : `${minigameScore(game, mode, result)} ${MINIGAME_SPECS[game].scoreUnit}`;

function SaveSummary({ saver }: { saver: RunSaver }) {
  if (saver.state.status === 'failed') return <SaveNote saver={saver} />;
  if (saver.waiting > 0 || saver.sending) return <UnsavedRuns saver={saver} />;
  if (saver.refused > 0)
    return <p className="text-sm text-bad-text">Not every run could be saved.</p>;
  return (
    <p className="flex items-center gap-1.5 text-sm text-fg-muted" role="status">
      <CheckIcon className="size-3.5 shrink-0 text-ok" aria-hidden />
      Each run is saved to its game’s history.
    </p>
  );
}

function SetResults({
  sitting,
  saver,
  onAgain,
}: {
  sitting: Sitting;
  saver: RunSaver;
  onAgain: () => void;
}) {
  return (
    <Card className="mt-5 max-w-3xl" aria-labelledby="mg-set-results" data-testid="mg-set-results">
      <ResultHeading id="mg-set-results" className="p-4 text-base font-semibold sm:px-5">
        Your scores
      </ResultHeading>
      <ul className="divide-y divide-border border-t border-border">
        {sitting.games.map((g, i) => {
          const spec = MINIGAME_SPECS[g.game];
          const result = sitting.results[i];
          const before = bestFor(sitting.bests, g.game, g.mode)?.score ?? null;
          const played = result !== undefined && result !== null;
          const score = played ? minigameScore(g.game, g.mode, result) : 0;
          const newBest = played && isNewMinigameBest(score, before);
          return (
            <li key={g.game} className="flex items-center gap-4 px-4 py-3 sm:px-5">
              <div className="min-w-0 flex-1">
                <Link href={gameHref(g.game)} className="font-medium hover:underline">
                  {spec.title}
                </Link>
                <p className="text-xs text-fg-muted">{modeLabel(g.game, g.mode)}</p>
              </div>
              <div className="text-right">
                {played ? (
                  <p>
                    <span className="text-lg font-semibold tabular" data-testid="mg-set-score">
                      {score}
                    </span>{' '}
                    <span className="text-xs text-fg-muted">{spec.scoreUnit}</span>
                  </p>
                ) : (
                  <p className="text-sm text-fg-muted">Not played</p>
                )}
                {newBest ? (
                  <Badge tone="ok">
                    <TrophyIcon /> New best
                  </Badge>
                ) : (
                  <p className="text-xs text-fg-muted tabular">
                    {before === null ? 'No best yet' : `Your best: ${before}`}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="space-y-4 border-t border-border p-4 sm:px-5">
        {sitting.results.some((r) => r !== null) && <SaveSummary saver={saver} />}
        <Button variant="primary" size="lg" onClick={onAgain}>
          <RotateCwIcon />
          Another set
        </Button>
      </div>
    </Card>
  );
}

export function MixedSetPage() {
  const urlSeed = parseSeed(useSearchParams().get('seed'));
  const [phase, setPhase] = useState<Phase>({ name: 'setup' });
  const runCount = useRef(0);
  const keyboard = useRef<HTMLInputElement>(null);
  const overview = useQuery({ queryKey: qk.minigames, queryFn: api.minigames });
  const saver = useRunSaver();

  const games =
    phase.name === 'setup'
      ? overview.data && mixedSet(overview.data, storage.get<unknown>(MODES_KEY, null))
      : phase.sitting.games;
  // All of them before the start: a game that had to load would break the sitting, or fail in it.
  const modules = useQueries({ queries: (games ?? []).map((g) => moduleQuery(g.game)) });
  const ready = games !== undefined && modules.every((m) => m.data);
  const at = phase.name === 'setup' ? 0 : phase.sitting.results.length;
  const current = games?.[at];
  const module = modules[at]?.data;
  const guard = useRunGuard(
    phase.name === 'run' && current
      ? MINIGAME_SPECS[current.game].maxElapsedMs(current.mode)
      : null,
  );

  const play = (sitting: Sitting) => {
    if (current && module?.keyboard?.(current.mode))
      keyboard.current?.focus({ preventScroll: true });
    guard.begin();
    window.scrollTo(0, 0);
    setPhase({
      name: 'run',
      sitting,
      seed: seedFor(urlSeed, runCount.current++, randomSeed),
      startedAt: performance.now(),
    });
  };

  const finish = (p: Extract<Phase, { name: 'run' }>, g: SetGame, result: unknown) => {
    guard.ended();
    window.scrollTo(0, 0);
    const sitting = { ...p.sitting, results: [...p.sitting.results, result] };
    const over = sitting.results.length === sitting.games.length;
    setPhase({ name: over ? 'results' : 'pause', sitting });
    if (result !== null)
      saver.save({
        kind: 'game',
        body: runBody(g.game, { ...p, mode: g.mode }, result, performance.now()),
      });
  };

  const standIn = (
    <input
      ref={keyboard}
      tabIndex={-1}
      aria-hidden
      inputMode={(current && module?.keyboard?.(current.mode)) ?? 'decimal'}
      className="pointer-events-none fixed top-0 left-0 size-px opacity-0"
    />
  );

  if (phase.name === 'run' && current && module) {
    const { Play } = module;
    return (
      <>
        {standIn}
        {guard.guarded(
          <Play
            key={at}
            mode={current.mode}
            seed={phase.seed}
            onOver={(r) => finish(phase, current, r)}
          />,
        )}
      </>
    );
  }

  const failed = hasNothingToShow(overview) ? overview : modules.find(hasNothingToShow);
  const previous = phase.name === 'pause' ? phase.sitting.games[at - 1] : undefined;
  return (
    <>
      {standIn}
      <div className={PAGE}>
        <BackToGames />
        <h1 className="mt-2 text-xl font-semibold tracking-tight">Mixed set</h1>
        {phase.name === 'results' ? (
          <SetResults
            sitting={phase.sitting}
            saver={saver}
            onAgain={() => setPhase({ name: 'setup' })}
          />
        ) : phase.name === 'pause' && current && module && previous ? (
          <Card className="mt-5 max-w-3xl" data-testid="mg-set-pause">
            <div className="space-y-3 p-4 sm:p-5">
              <p className="text-sm text-fg-muted">
                {MINIGAME_SPECS[previous.game].title}:{' '}
                {scoreText(previous, phase.sitting.results[at - 1])}
              </p>
              <ResultHeading key={at} className="text-lg font-semibold">
                Next, {at + 1} of {phase.sitting.games.length}: {MINIGAME_SPECS[current.game].title}
              </ResultHeading>
              <p className="text-sm font-medium">{modeLabel(current.game, current.mode)}</p>
              <ul className="list-disc space-y-1 pl-5 text-sm text-fg-muted marker:text-fg-subtle">
                {module.rules(current.mode).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
            <div className="flex flex-wrap gap-2 border-t border-border p-4 sm:px-5">
              <Button variant="primary" size="lg" onClick={() => play(phase.sitting)}>
                <PlayIcon />
                Start
              </Button>
              <Button
                variant="secondary"
                size="lg"
                onClick={() => setPhase({ name: 'results', sitting: phase.sitting })}
              >
                End the set
              </Button>
            </div>
          </Card>
        ) : failed ? (
          <Card className="mt-5">
            <ErrorState error={failed.error} onRetry={() => failed.refetch()} />
          </Card>
        ) : (
          <>
            <p className="mt-1 max-w-2xl text-sm text-fg-muted">
              Five games in one sitting, one of each kind, the least recently played first. Each is
              in the mode you last chose for it, and each run is saved like any other.
            </p>
            <UnsavedRuns saver={saver} className="mt-3" />
            <Card className="mt-5 max-w-3xl">
              <ol className="divide-y divide-border" data-testid="mg-set-games">
                {games
                  ? games.map((g, i) => (
                      <li key={g.game} className="flex items-baseline gap-3 px-4 py-3 sm:px-5">
                        <span className="w-4 text-sm text-fg-subtle tabular">{i + 1}</span>
                        <span className="min-w-0">
                          <span className="block text-sm font-medium">
                            {MINIGAME_SPECS[g.game].title}
                          </span>
                          <span className="block text-xs text-fg-muted">
                            {modeLabel(g.game, g.mode)}
                          </span>
                        </span>
                      </li>
                    ))
                  : Array.from({ length: 5 }, (_, i) => (
                      // biome-ignore lint/suspicious/noArrayIndexKey: placeholders
                      <li key={i} className="px-4 py-3 sm:px-5">
                        <Skeleton className="h-9 w-48" />
                      </li>
                    ))}
              </ol>
              <div className="border-t border-border p-4 sm:px-5">
                <Button
                  variant="primary"
                  size="lg"
                  className="max-sm:w-full"
                  disabled={!ready}
                  onClick={() =>
                    games &&
                    overview.data &&
                    play({
                      games,
                      bests: overview.data.games.flatMap((g) => g.bests),
                      results: [],
                    })
                  }
                >
                  <PlayIcon />
                  Start
                </Button>
              </div>
            </Card>
          </>
        )}
      </div>
    </>
  );
}
