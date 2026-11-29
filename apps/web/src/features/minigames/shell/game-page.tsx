'use client';
/**
 * One assessment game (/quant/practice/games/{game}): the setup (mode, how to play, the best to
 * beat) with the user's history beside it, the run, then the results. The game itself is its
 * module (`../<game>/game.tsx`), loaded when the page opens; everything is generated and marked
 * in the browser and the server only records each finished run.
 *
 * Each run has its own seed: a random one, or `?seed=<n>` (then n, n+1, … for each run on the
 * page), so a run can be reproduced exactly (the browser tests do).
 */
import { MINIGAME_SPECS, type Minigame, minigameMode, minigameScore } from '@ipp/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckIcon,
  ChevronLeftIcon,
  PlayIcon,
  RotateCwIcon,
  SlidersHorizontalIcon,
  TrophyIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ErrorState } from '@/components/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { api, errorMessage } from '@/lib/api';
import { qk } from '@/lib/queries';
import { storage } from '@/lib/storage';
import { GAMES_HREF } from '@/lib/track';
import { cn } from '@/lib/utils';
import { MinigameHistoryPanel } from './history';
import { bestFor, MODES_KEY, rememberedMode, seedFor, withMode } from './logic';
import { MINIGAME_LOADERS } from './registry';
import { parseSeed } from './rng';

type Phase =
  | { name: 'setup' }
  | { name: 'run'; id: number; mode: string; seed: number; startedAt: number }
  | { name: 'results'; id: number; mode: string; result: unknown; elapsedMs: number };

function randomSeed(): number {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0] ?? 0;
}

const PAGE = 'mx-auto max-w-6xl px-4 pt-8 pb-[calc(2rem_+_env(safe-area-inset-bottom))] sm:px-6';

function BackToGames() {
  return (
    <Link
      href={GAMES_HREF}
      className="-ml-1 inline-flex items-center gap-0.5 rounded-sm text-sm text-fg-muted transition-colors hover:text-fg"
    >
      <ChevronLeftIcon className="size-4" aria-hidden />
      Assessment games
    </Link>
  );
}

export function MinigamePage({ game }: { game: Minigame }) {
  const spec = MINIGAME_SPECS[game];
  const urlSeed = parseSeed(useSearchParams().get('seed'));
  // The page renders only in the browser (behind the auth gate), so storage can be read here.
  const [mode, setMode] = useState(() =>
    rememberedMode(spec, storage.get<unknown>(MODES_KEY, null)),
  );
  const [phase, setPhase] = useState<Phase>({ name: 'setup' });
  const runCount = useRef(0);
  /** A stand-in field focused inside the Start tap, so a phone raises its keyboard for a typed game. */
  const keyboard = useRef<HTMLInputElement>(null);
  const qc = useQueryClient();
  const module = useQuery({
    queryKey: ['minigame-module', game],
    queryFn: MINIGAME_LOADERS[game],
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: Number.POSITIVE_INFINITY,
  });
  const history = useQuery({
    queryKey: qk.minigameRuns(game),
    queryFn: () => api.minigameRuns(game),
  });
  const record = useMutation({
    mutationFn: api.recordMinigameRun,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.minigameRuns(game) });
      void qc.invalidateQueries({ queryKey: qk.minigames, exact: true });
    },
  });

  const choose = (m: string) => {
    setMode(m);
    storage.set(MODES_KEY, withMode(storage.get<unknown>(MODES_KEY, null), game, m));
  };

  const start = (m: string) => {
    if (module.data?.keyboard?.(m)) keyboard.current?.focus({ preventScroll: true });
    const id = runCount.current++;
    record.reset();
    window.scrollTo(0, 0);
    setPhase({
      name: 'run',
      id,
      mode: m,
      seed: seedFor(urlSeed, id, randomSeed),
      startedAt: performance.now(),
    });
  };

  const finish = (p: Extract<Phase, { name: 'run' }>, result: unknown) => {
    // Stopped before anything happened: back to the setup, nothing to show or keep.
    if (result === null) {
      setPhase({ name: 'setup' });
      return;
    }
    const elapsedMs = Math.max(0, Math.round(performance.now() - p.startedAt));
    window.scrollTo(0, 0);
    setPhase({ name: 'results', id: p.id, mode: p.mode, result, elapsedMs });
    record.mutate({ game, mode: p.mode, result, elapsedMs });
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

  if (module.isError)
    return (
      <div className={PAGE}>
        <BackToGames />
        <Card className="mt-4">
          <ErrorState error={module.error} onRetry={() => module.refetch()} />
        </Card>
      </div>
    );

  if (phase.name === 'run' && module.data) {
    const Play = module.data.Play;
    return (
      <>
        {standIn}
        <Play key={phase.id} mode={phase.mode} seed={phase.seed} onOver={(r) => finish(phase, r)} />
      </>
    );
  }

  if (phase.name === 'results' && module.data) {
    const Review = module.data.Review;
    // A result the game's own schema refuses was never one: the score stands at nothing.
    const parsed = spec.result.safeParse(phase.result);
    const score = parsed.success ? minigameScore(game, phase.mode, parsed.data) : 0;
    const best = history.data ? bestFor(history.data.bests, game, phase.mode) : null;
    const modeName = minigameMode(spec, phase.mode)?.label ?? phase.mode;
    return (
      <>
        {standIn}
        <div className={PAGE}>
          <BackToGames />
          <h1 className="mt-2 text-xl font-semibold tracking-tight">{spec.title}</h1>
          <div className="mt-5 max-w-3xl space-y-4" data-testid="mg-results">
            <Card aria-labelledby="mg-result-heading">
              <div className="flex flex-wrap items-end gap-x-8 gap-y-4 p-4 sm:p-5">
                <div>
                  <h2 id="mg-result-heading" className="text-xs font-medium text-fg-muted">
                    Score · {modeName}
                  </h2>
                  <p className="mt-1 flex items-baseline gap-2">
                    <span
                      className="text-4xl font-semibold tracking-tight tabular"
                      data-testid="mg-result-score"
                    >
                      {score}
                    </span>
                    <span className="text-sm text-fg-muted">{spec.scoreUnit}</span>
                    {record.isSuccess && record.data.newBest && (
                      <Badge tone="ok" className="h-6 px-2 text-xs" data-testid="mg-new-best">
                        <TrophyIcon /> New best
                      </Badge>
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 sm:ml-auto">
                  <Button variant="primary" size="lg" autoFocus onClick={() => start(phase.mode)}>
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
                </div>
              </div>
              <div className="border-t border-border px-4 py-3 sm:px-5" data-testid="mg-save">
                {record.isError ? (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border border-bad/30 bg-bad-soft px-3 py-2 text-sm text-bad-text"
                  >
                    <span className="min-w-0 flex-1">
                      This run was not saved: {errorMessage(record.error)}
                    </span>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => record.variables && record.mutate(record.variables)}
                    >
                      <RotateCwIcon />
                      Retry
                    </Button>
                  </div>
                ) : record.isSuccess ? (
                  <p className="flex items-start gap-1.5 text-sm text-fg-muted" role="status">
                    <CheckIcon className="mt-0.5 size-3.5 shrink-0 text-ok" aria-hidden />
                    <span>
                      Saved to your history.
                      {!record.data.newBest && record.data.previousBest !== null
                        ? ` Your best at ${modeName} is ${Math.max(record.data.previousBest, best?.score ?? record.data.previousBest)}.`
                        : ''}
                    </span>
                  </p>
                ) : (
                  <p className="flex items-center gap-2 text-sm text-fg-muted" role="status">
                    <Spinner className="size-3.5" />
                    Saving to your history…
                  </p>
                )}
              </div>
            </Card>
            {parsed.success && (
              <Card aria-labelledby="mg-review-heading" data-testid="mg-review">
                <CardHeader>
                  <CardTitle id="mg-review-heading">This run</CardTitle>
                </CardHeader>
                <Review mode={phase.mode} result={parsed.data} />
              </Card>
            )}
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
        <p className="mt-1 max-w-2xl text-sm text-fg-muted">{spec.blurb}</p>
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
              <Button
                variant="primary"
                size="lg"
                className="shrink-0 sm:ml-auto sm:px-6"
                disabled={!module.data}
                onClick={() => start(chosen.id)}
              >
                <PlayIcon />
                Start
              </Button>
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

/** For a path that names no game: the lobby has them all. */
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
