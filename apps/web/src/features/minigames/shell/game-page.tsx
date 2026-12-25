'use client';
import { MINIGAME_SPECS, type Minigame, minigameMode } from '@ipp/contracts';
import { useQuery } from '@tanstack/react-query';
import { CheckIcon, PlayIcon, RotateCwIcon, SlidersHorizontalIcon, TrophyIcon } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ErrorState } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { hasNothingToShow, qk } from '@/lib/queries';
import { storage } from '@/lib/storage';
import { GAMES_HREF, gameHref } from '@/lib/track';
import { cn } from '@/lib/utils';
import { MinigameHistoryPanel } from './history';
import {
  bestFor,
  MODES_KEY,
  modeLabel,
  randomSeed,
  rememberedMode,
  runBody,
  seedFor,
  withMode,
} from './logic';
import { BackToGames, PAGE } from './page';
import { BackToSetup, PastRun, RunDate } from './past-run';
import { moduleQuery } from './registry';
import { parseSeed } from './rng';
import { useRunGuard } from './run-guard';
import { closePastRun, usePastRun } from './run-link';
import { RunReport } from './run-report';
import { SaveNote, UnsavedRuns, useRunSaver } from './run-saver';

type Phase =
  | { name: 'setup' }
  | { name: 'practice'; id: number; mode: string; seed: number }
  | { name: 'run'; id: number; mode: string; seed: number; startedAt: number }
  | { name: 'results'; id: number; mode: string; result: unknown };

export function MinigamePage({ game }: { game: Minigame }) {
  const spec = MINIGAME_SPECS[game];
  const urlSeed = parseSeed(useSearchParams().get('seed'));
  const [mode, setMode] = useState(() =>
    rememberedMode(spec, storage.get<unknown>(MODES_KEY, null)),
  );
  const [phase, setPhase] = useState<Phase>({ name: 'setup' });
  const runCount = useRef(0);
  const practiceCount = useRef(0);
  const keyboard = useRef<HTMLInputElement>(null);
  const module = useQuery(moduleQuery(game));
  const history = useQuery({
    queryKey: qk.minigameRuns(game),
    queryFn: () => api.minigameRuns(game),
  });
  const saver = useRunSaver();
  const guard = useRunGuard(phase.name === 'run' ? spec.maxElapsedMs(phase.mode) : null);
  const pastRun = usePastRun();

  const choose = (m: string) => {
    setMode(m);
    storage.set(MODES_KEY, withMode(storage.get<unknown>(MODES_KEY, null), game, m));
  };

  const start = (m: string) => {
    if (module.data?.keyboard?.(m)) keyboard.current?.focus({ preventScroll: true });
    const id = runCount.current++;
    closePastRun();
    guard.begin();
    window.scrollTo(0, 0);
    setPhase({
      name: 'run',
      id,
      mode: m,
      seed: seedFor(urlSeed, id, randomSeed),
      startedAt: performance.now(),
    });
  };

  const practise = (m: string) => {
    window.scrollTo(0, 0);
    setPhase({ name: 'practice', id: practiceCount.current++, mode: m, seed: randomSeed() });
  };

  const finish = (p: Extract<Phase, { name: 'run' }>, result: unknown) => {
    guard.ended();
    if (result === null) {
      setPhase({ name: 'setup' });
      return;
    }
    window.scrollTo(0, 0);
    setPhase({ name: 'results', id: p.id, mode: p.mode, result });
    saver.save({ kind: 'game', body: runBody(game, p, result, performance.now()) });
  };

  const standIn = (
    <input
      ref={keyboard}
      tabIndex={-1}
      aria-hidden
      inputMode={module.data?.keyboard?.(mode) ?? 'decimal'}
      className="pointer-events-none fixed top-0 left-0 size-px opacity-0"
    />
  );

  if (hasNothingToShow(module))
    return (
      <div className={PAGE}>
        <BackToGames />
        <Card className="mt-4">
          <ErrorState error={module.error} onRetry={() => module.refetch()} />
        </Card>
      </div>
    );

  if (phase.name === 'practice' && module.data?.Practice) {
    const { Practice } = module.data;
    return (
      <>
        {standIn}
        <Practice
          key={phase.id}
          mode={phase.mode}
          seed={phase.seed}
          onStart={() => start(phase.mode)}
          onLeave={() => setPhase({ name: 'setup' })}
        />
      </>
    );
  }

  if (phase.name === 'run' && module.data) {
    const Play = module.data.Play;
    return (
      <>
        {standIn}
        {guard.guarded(
          <Play
            key={phase.id}
            mode={phase.mode}
            seed={phase.seed}
            onOver={(r) => finish(phase, r)}
          />,
        )}
      </>
    );
  }

  if (phase.name === 'results' && module.data) {
    const best = history.data ? bestFor(history.data.bests, game, phase.mode) : null;
    const modeName = modeLabel(game, phase.mode);
    const saved = saver.state.status === 'saved' ? saver.state.data : null;
    const before = saved && 'previousBest' in saved && !saved.newBest ? saved.previousBest : null;
    return (
      <>
        {standIn}
        <div className={PAGE}>
          <BackToGames />
          <h1 className="mt-2 text-xl font-semibold tracking-tight">{spec.title}</h1>
          <RunReport
            game={game}
            mode={phase.mode}
            result={phase.result}
            Review={module.data.Review}
            newBest={saved?.newBest}
            actions={
              <>
                <Button variant="primary" size="lg" onClick={() => start(phase.mode)}>
                  <RotateCwIcon />
                  Play again
                </Button>
                <Button
                  variant="secondary"
                  size="lg"
                  onClick={() => {
                    setMode(phase.mode);
                    setPhase({ name: 'setup' });
                  }}
                >
                  <SlidersHorizontalIcon />
                  Change mode
                </Button>
              </>
            }
          >
            <div data-testid="mg-save">
              {saved ? (
                <p className="flex items-start gap-1.5 text-sm text-fg-muted" role="status">
                  <CheckIcon className="mt-0.5 size-3.5 shrink-0 text-ok" aria-hidden />
                  <span>
                    Saved to your history.
                    {before !== null
                      ? ` Your best at ${modeName} is ${Math.max(before, best?.score ?? before)}.`
                      : ''}
                  </span>
                </p>
              ) : (
                <SaveNote saver={saver} />
              )}
            </div>
          </RunReport>
        </div>
      </>
    );
  }

  if (pastRun) {
    const { data } = module;
    return (
      <>
        {standIn}
        <div className={PAGE}>
          <BackToSetup href={gameHref(game)}>{spec.title}</BackToSetup>
          <h1 className="mt-2 text-xl font-semibold tracking-tight">{spec.title}</h1>
          <div className="mt-5">
            <PastRun id={pastRun} history={history}>
              {(run) =>
                data ? (
                  <RunReport
                    key={run.id}
                    game={game}
                    mode={run.mode}
                    result={run.result}
                    score={run.score}
                    Review={data.Review}
                    actions={
                      <Button variant="primary" size="lg" onClick={() => start(run.mode)}>
                        <PlayIcon />
                        Play this mode
                      </Button>
                    }
                  >
                    <RunDate at={run.finishedAt} />
                  </RunReport>
                ) : (
                  <Skeleton className="h-28 w-full max-w-3xl" />
                )
              }
            </PastRun>
          </div>
        </div>
      </>
    );
  }

  const best = history.data ? bestFor(history.data.bests, game, mode) : null;
  const chosen = minigameMode(spec, mode) ?? spec.modes[0];
  return (
    <>
      {standIn}
      <div className={PAGE}>
        <BackToGames />
        <h1 className="mt-2 text-xl font-semibold tracking-tight">{spec.title}</h1>
        <UnsavedRuns saver={saver} className="mt-3" />
        <div className="mt-6 grid items-start gap-x-6 gap-y-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          <section
            aria-labelledby="mg-setup-heading"
            className="min-w-0 rounded-lg border border-border bg-surface"
          >
            <h2 id="mg-setup-heading" className="sr-only">
              Setup
            </h2>
            <div className="space-y-5 p-4 sm:p-5">
              {spec.modes.length > 1 && (
                <fieldset className="min-w-0 space-y-2">
                  <legend className="text-sm font-medium">Mode</legend>
                  <div className="grid gap-2 sm:grid-cols-2" data-testid="mg-modes">
                    {spec.modes.map((m) => {
                      const on = m.id === chosen.id;
                      return (
                        <label
                          key={m.id}
                          className={cn(
                            'flex cursor-pointer items-start gap-3 rounded-md border px-3 py-2.5 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent',
                            on
                              ? 'border-accent/50 bg-accent-soft/30'
                              : 'border-border hover:border-border-strong',
                          )}
                        >
                          <input
                            type="radio"
                            name="mg-mode"
                            value={m.id}
                            checked={on}
                            onChange={() => choose(m.id)}
                            className="mt-1 accent-(--accent)"
                          />
                          <span className="min-w-0">
                            <span className="block text-sm font-medium">{m.label}</span>
                            <span className="mt-0.5 block text-xs text-fg-muted">{m.hint}</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              )}
              <div className="space-y-2">
                <h3 className="text-sm font-medium">How it works</h3>
                {module.data ? (
                  <ul
                    className="list-disc space-y-1 pl-5 text-sm text-fg-muted marker:text-fg-subtle"
                    data-testid="mg-rules"
                  >
                    {module.data.rules(chosen.id).map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                ) : (
                  <div className="space-y-2" role="status" aria-label="Loading the game">
                    <Skeleton className="h-4 w-4/5" />
                    <Skeleton className="h-4 w-3/5" />
                  </div>
                )}
              </div>
            </div>
            <div className="flex flex-col gap-3 border-t border-border p-4 sm:flex-row sm:items-center sm:gap-6 sm:p-5">
              <div className="min-w-0 text-sm" data-testid="mg-best">
                {history.isPending ? (
                  <Skeleton className="h-5 w-48" />
                ) : best ? (
                  <p className="flex items-center gap-1.5">
                    <TrophyIcon className="size-4 shrink-0 text-warn" aria-hidden />
                    <span>
                      Your best at {chosen.label}:{' '}
                      <span className="font-semibold tabular" data-testid="mg-best-score">
                        {best.score}
                      </span>{' '}
                      <span className="text-fg-muted">{spec.scoreUnit}</span>
                    </span>
                  </p>
                ) : (
                  <p className="text-fg-muted">No best yet at {chosen.label}.</p>
                )}
              </div>
              <div className="flex shrink-0 flex-col gap-2 sm:ml-auto sm:flex-row-reverse">
                <Button
                  variant="primary"
                  size="lg"
                  className="sm:px-6"
                  disabled={!module.data}
                  onClick={() => start(chosen.id)}
                >
                  <PlayIcon />
                  Start
                </Button>
                {module.data?.Practice && (
                  <Button variant="secondary" size="lg" onClick={() => practise(chosen.id)}>
                    Try it first
                  </Button>
                )}
              </div>
            </div>
          </section>
          <MinigameHistoryPanel
            game={game}
            mode={chosen.id}
            history={history}
            module={module.data}
          />
        </div>
      </div>
    </>
  );
}

export function UnknownGame() {
  const link = useRef<HTMLAnchorElement>(null);
  useEffect(() => link.current?.focus(), []);
  return (
    <div className={PAGE}>
      <h1 className="text-xl font-semibold tracking-tight">No such game</h1>
      <p className="mt-1 text-sm text-fg-muted">
        That address is not one of the assessment games.{' '}
        <Link ref={link} href={GAMES_HREF} className="text-accent-text hover:underline">
          See them all
        </Link>
        .
      </p>
    </div>
  );
}
