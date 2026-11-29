/**
 * The shell's pure logic: the mode remembered per game, seeds, bests, the countdown every game
 * starts with, and the copy of the delete dialogs.
 */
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

// ---------------------------------------------------------------- modes

/** The mode last chosen for each game, remembered per browser. */
export const MODES_KEY = 'ipp:minigame-modes';

/** The remembered mode of a game when the game still has it, else its first mode. */
export function rememberedMode(spec: Pick<MinigameSpec, 'id' | 'modes'>, stored: unknown): string {
  const id =
    stored && typeof stored === 'object' ? (stored as Record<string, unknown>)[spec.id] : null;
  return typeof id === 'string' && minigameMode(spec, id) ? id : spec.modes[0].id;
}

/** `stored` with the mode of one game set (anything unreadable starts again). */
export function withMode(stored: unknown, game: Minigame, mode: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (stored && typeof stored === 'object')
    for (const [k, v] of Object.entries(stored)) if (typeof v === 'string') out[k] = v;
  out[game] = mode;
  return out;
}

export const modeLabel = (game: Minigame, mode: string) =>
  minigameMode(MINIGAME_SPECS[game], mode)?.label ?? mode;

// ---------------------------------------------------------------- seeds and the countdown

/** The seed of the `index`-th run on a page: `?seed=n` gives n, n+1, …; else a random one. */
export const seedFor = (urlSeed: number | null, index: number, random: () => number) =>
  urlSeed !== null ? (urlSeed + index) >>> 0 : random() >>> 0;

/** Every run opens with 3, 2, 1. */
export const COUNTDOWN_MS = 3000;

/** The digit showing `elapsedMs` into the countdown (3, 2, 1), or null once it is over. */
export function countdownDigit(elapsedMs: number): number | null {
  if (elapsedMs >= COUNTDOWN_MS) return null;
  return Math.max(1, Math.ceil((COUNTDOWN_MS - Math.max(0, elapsedMs)) / 1000));
}

// ---------------------------------------------------------------- bests and history

export const bestFor = (bests: readonly MinigameBest[], game: Minigame, mode: string) =>
  bests.find((b) => b.game === game && b.mode === mode) ?? null;

/** The highest best of a game over its modes, for its card in the lobby. */
export function topBest(bests: readonly MinigameBest[], game: Minigame): MinigameBest | null {
  let top: MinigameBest | null = null;
  for (const b of bests) if (b.game === game && (!top || b.score > top.score)) top = b;
  return top;
}

/** The run is the one a best points at (bests name the earliest run with the top score). */
export const holdsBest = (run: MinigameRun, bests: readonly MinigameBest[]) =>
  bests.some(
    (b) =>
      b.game === run.game &&
      b.mode === run.mode &&
      b.score === run.score &&
      Date.parse(b.finishedAt) === Date.parse(run.finishedAt),
  );

/** The history without one run, for a 404 on delete (already gone): bests are left to a refetch. */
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

/** `1:05` for a run's length in the history. */
export function formatElapsed(ms: number): string {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
