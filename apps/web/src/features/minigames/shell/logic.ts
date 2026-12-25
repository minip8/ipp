import {
  MINIGAME_SPECS,
  type Minigame,
  type MinigameBest,
  type MinigameHistory,
  type MinigameRun,
  type MinigameSpec,
  minigameMode,
} from '@ipp/contracts';
import type { DeleteCopy } from '@/features/delete-history/logic';
import { formatRelative, plural } from '@/lib/format';

export const MODES_KEY = 'ipp:minigame-modes';

export function rememberedMode(spec: Pick<MinigameSpec, 'id' | 'modes'>, stored: unknown): string {
  const id =
    stored && typeof stored === 'object' ? (stored as Record<string, unknown>)[spec.id] : null;
  return typeof id === 'string' && minigameMode(spec, id) ? id : spec.modes[0].id;
}

export function withMode(stored: unknown, game: Minigame, mode: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (stored && typeof stored === 'object')
    for (const [k, v] of Object.entries(stored)) if (typeof v === 'string') out[k] = v;
  out[game] = mode;
  return out;
}

export const modeLabel = (game: Minigame, mode: string) =>
  minigameMode(MINIGAME_SPECS[game], mode)?.label ?? mode;

export const seedFor = (urlSeed: number | null, index: number, random: () => number) =>
  urlSeed !== null ? (urlSeed + index) >>> 0 : random() >>> 0;

export function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
}

/** A finished run as it is saved. A tab that slept wakes long after the run's own clock ended it. */
export const runBody = (
  game: Minigame,
  run: { mode: string; startedAt: number },
  result: unknown,
  now: number,
) => ({
  game,
  mode: run.mode,
  result,
  elapsedMs: Math.min(
    MINIGAME_SPECS[game].maxElapsedMs(run.mode),
    Math.max(0, Math.round(now - run.startedAt)),
  ),
});

export const COUNTDOWN_MS = 3000;

export function countdownDigit(elapsedMs: number): number | null {
  if (elapsedMs >= COUNTDOWN_MS) return null;
  return Math.max(1, Math.ceil((COUNTDOWN_MS - Math.max(0, elapsedMs)) / 1000));
}

export const bestFor = (bests: readonly MinigameBest[], game: Minigame, mode: string) =>
  bests.find((b) => b.game === game && b.mode === mode) ?? null;

export function topBest(bests: readonly MinigameBest[], game: Minigame): MinigameBest | null {
  let top: MinigameBest | null = null;
  for (const b of bests) if (b.game === game && (!top || b.score > top.score)) top = b;
  return top;
}

export const PRACTICE_ITEMS = 3;

/** The first seed from `seed` on whose first items show what the player should have met. */
export function practiceSeed(seed: number, shows: (seed: number) => boolean): number {
  for (let k = 0; k < 500; k++) if (shows((seed + k) >>> 0)) return (seed + k) >>> 0;
  return seed;
}

const RECENT_RUNS = 5;

interface Trend<R> {
  /** Oldest first. */
  runs: R[];
  best: R;
  recentMean: number;
  recentCount: number;
}

/** What a line of these runs says; they come newest first, all of one mode. Null: too few. */
export function trendOf<R extends { score: number }>(runs: readonly R[]): Trend<R> | null {
  if (runs.length < 2) return null;
  const old = [...runs].reverse();
  const recent = runs.slice(0, RECENT_RUNS);
  return {
    runs: old,
    best: old.reduce((a, b) => (b.score > a.score ? b : a)),
    recentMean: recent.reduce((n, r) => n + r.score, 0) / recent.length,
    recentCount: recent.length,
  };
}

const holdsBest = (run: MinigameRun, bests: readonly MinigameBest[]) =>
  bests.some(
    (b) =>
      b.game === run.game &&
      b.mode === run.mode &&
      b.score === run.score &&
      Date.parse(b.finishedAt) === Date.parse(run.finishedAt),
  );

export const withoutRun = (
  h: MinigameHistory | undefined,
  id: string,
): MinigameHistory | undefined =>
  h?.runs.some((r) => r.id === id)
    ? { ...h, runs: h.runs.filter((r) => r.id !== id), totalRuns: Math.max(0, h.totalRuns - 1) }
    : h;

export function runDeleteCopy(run: MinigameRun, bests: readonly MinigameBest[]): DeleteCopy {
  const title = MINIGAME_SPECS[run.game].title;
  const mode = modeLabel(run.game, run.mode);
  return {
    action: 'Delete run',
    title: `Delete this ${title} run?`,
    description: `${mode}, ${formatRelative(run.finishedAt)}: it scored ${run.score}. Deleting it cannot be undone.`,
    lostHeading: 'What changes',
    lost: [
      'The run leaves your history.',
      holdsBest(run, bests)
        ? `It is your best at ${mode}: the best goes to your next highest run there, or to none.`
        : 'Your bests stay as they are.',
    ],
    confirm: 'Delete run',
    pending: 'Deleting…',
    done: 'Run deleted',
    failed: 'The run was not deleted.',
  };
}

export function clearHistoryCopy(game: Minigame, totalRuns: number): DeleteCopy {
  const title = MINIGAME_SPECS[game].title;
  return {
    action: 'Clear history',
    title: `Clear your ${title} history?`,
    description: `This permanently deletes every ${title} run you have recorded. It cannot be undone.`,
    lostHeading: 'What is lost',
    lost: [
      `All ${plural(totalRuns, 'run')} of this game.`,
      'Its bests: your next run sets the first one again.',
      'Your runs of the other games stay.',
    ],
    confirm: 'Clear history',
    pending: 'Clearing…',
    done: 'History cleared',
    failed: 'The history was not cleared.',
  };
}
