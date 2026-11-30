/**
 * Assessment games: the short cognitive and speed tests of trading firms' online assessments
 * (memory span, task switching, planning puzzles, sequences, …), practised one game at a time.
 * Like the mental math drill a run is generated, played and marked in the browser
 * (apps/web/src/features/minigames); the server keeps only the result of each finished run, for
 * the user's own history and bests. There is no leaderboard, so a run is the client's word: the
 * API checks that it is one the game could produce (the game's spec, `./spec.ts`) and computes
 * the score from it, nothing more.
 */
import { z } from 'zod';
import { Id, IsoDate } from '../common';
import { arithmeticSprint } from './arithmetic-sprint';
import { balloon } from './balloon';
import { bestBet } from './best-bet';
import { codeCompare } from './code-compare';
import { deduction } from './deduction';
import { digitSpan } from './digit-span';
import { fairStake } from './fair-stake';
import { flanker } from './flanker';
import { goOrHold } from './go-or-hold';
import { gridMemory } from './grid-memory';
import { intercept } from './intercept';
import { intervals } from './intervals';
import { likelihood } from './likelihood';
import { missingShape } from './missing-shape';
import { orderBook } from './order-book';
import { quickEstimates } from './quick-estimates';
import { rotation } from './rotation';
import { sequences } from './sequences';
import { shapeCode } from './shape-code';
import { slidingBlocks } from './sliding-blocks';
import {
  MINIGAME_GRACE_MS,
  MINIGAMES,
  type Minigame as MinigameId,
  type MinigameSpec,
  minigameMode,
} from './spec';
import { stopTheNeedle } from './stop-the-needle';
import { targetNumber } from './target-number';
import { taskSwitch } from './task-switch';
import { tower } from './tower';

export * from './arithmetic-sprint';
export * from './balloon';
export * from './best-bet';
export * from './code-compare';
export * from './deduction';
export * from './digit-span';
export * from './fair-stake';
export * from './flanker';
export * from './go-or-hold';
export * from './grid-memory';
export * from './intercept';
export * from './intervals';
export * from './likelihood';
export * from './missing-shape';
export * from './order-book';
export * from './quick-estimates';
export * from './rotation';
export * from './sequences';
export * from './shape-code';
export * from './sliding-blocks';
export {
  defineMinigame,
  MINIGAME_GRACE_MS,
  MINIGAME_GROUP_INFO,
  MINIGAME_GROUPS,
  MINIGAMES,
  type MinigameGroup,
  type MinigameMode,
  type MinigameSpec,
  minigameMode,
} from './spec';
export * from './stop-the-needle';
export * from './target-number';
export * from './task-switch';
export * from './tower';

export const Minigame = z.enum(MINIGAMES);
export type Minigame = MinigameId;

export const MINIGAME_SPECS: Record<Minigame, MinigameSpec> = {
  'arithmetic-sprint': arithmeticSprint,
  sequences,
  'fair-stake': fairStake,
  'quick-estimates': quickEstimates,
  'digit-span': digitSpan,
  'grid-memory': gridMemory,
  'task-switch': taskSwitch,
  flanker,
  'code-compare': codeCompare,
  'go-or-hold': goOrHold,
  'stop-the-needle': stopTheNeedle,
  intercept,
  tower,
  'target-number': targetNumber,
  deduction,
  'sliding-blocks': slidingBlocks,
  'shape-code': shapeCode,
  'missing-shape': missingShape,
  rotation,
  balloon,
  intervals,
  likelihood,
  'order-book': orderBook,
  'best-bet': bestBet,
};

export const isMinigame = (v: unknown): v is Minigame =>
  typeof v === 'string' && (MINIGAMES as readonly string[]).includes(v);

/** Scores are whole numbers within this, whatever a game computes. */
export const MINIGAME_SCORE_LIMIT = 1_000_000;

/** The score of a result its game's spec has accepted. */
export function minigameScore(game: Minigame, mode: string, result: unknown): number {
  const raw = MINIGAME_SPECS[game].score(result, mode);
  if (!Number.isFinite(raw)) return 0;
  return Math.max(-MINIGAME_SCORE_LIMIT, Math.min(MINIGAME_SCORE_LIMIT, Math.round(raw)));
}

/**
 * `POST /api/minigames/runs`: the result of a run that has just finished. `result` is the game's
 * own shape (`MINIGAME_SPECS[game].result`); what comes out of the parse is that shape with
 * anything else stripped.
 */
export const RecordMinigameRunRequest = z
  .object({
    game: Minigame,
    mode: z.string().min(1).max(40),
    result: z.unknown(),
    /** Milliseconds from Start to the end of the run. */
    elapsedMs: z.int().min(0),
  })
  .transform((r, ctx) => {
    const spec = MINIGAME_SPECS[r.game];
    if (!minigameMode(spec, r.mode)) {
      ctx.addIssue({ code: 'custom', message: `${r.game} has no mode "${r.mode}"` });
      return z.NEVER;
    }
    if (r.elapsedMs > spec.maxElapsedMs(r.mode) + MINIGAME_GRACE_MS) {
      ctx.addIssue({ code: 'custom', message: 'the run is longer than the game allows' });
      return z.NEVER;
    }
    const parsed = spec.result.safeParse(r.result);
    if (!parsed.success) {
      for (const issue of parsed.error.issues.slice(0, 5))
        ctx.addIssue({
          code: 'custom',
          message: issue.message,
          path: ['result', ...issue.path],
        });
      return z.NEVER;
    }
    const problems = spec.check?.(parsed.data, r.mode, r.elapsedMs) ?? [];
    if (problems.length > 0) {
      for (const message of problems.slice(0, 5))
        ctx.addIssue({ code: 'custom', message, path: ['result'] });
      return z.NEVER;
    }
    return { game: r.game, mode: r.mode, result: parsed.data, elapsedMs: r.elapsedMs };
  });
/** What the browser sends (the parsed request has the same fields, `result` validated). */
export interface RecordMinigameRunBody {
  game: Minigame;
  mode: string;
  result: unknown;
  elapsedMs: number;
}

export const MinigameRun = z.object({
  id: Id,
  game: Minigame,
  mode: z.string(),
  /** `minigameScore` of the result, computed by the API. */
  score: z.int(),
  /** The game's own result shape, as recorded (parse it with the game's spec before reading it). */
  result: z.unknown(),
  elapsedMs: z.int(),
  finishedAt: IsoDate,
});
export type MinigameRun = z.infer<typeof MinigameRun>;

/** The best run of one mode of a game: the highest score, the earliest run on a tie. */
export const MinigameBest = z.object({
  game: Minigame,
  mode: z.string(),
  score: z.int(),
  finishedAt: IsoDate,
});
export type MinigameBest = z.infer<typeof MinigameBest>;

/** How many recent runs `GET /api/minigames/runs` returns. */
export const MINIGAME_HISTORY_LIMIT = 50;

/**
 * `GET /api/minigames/runs?game=<id>`: the caller's latest runs of one game (newest first) and
 * its bests, one per mode played, in the order the game lists its modes. Also the answer to
 * `DELETE /api/minigames/runs/:id` (one run; the history of its game) and
 * `DELETE /api/minigames/runs?game=<id>` (every run of the game).
 */
export const MinigameHistory = z.object({
  game: Minigame,
  runs: z.array(MinigameRun),
  bests: z.array(MinigameBest),
  /** Every run of the game the user has finished, not only the ones listed. */
  totalRuns: z.int(),
});
export type MinigameHistory = z.infer<typeof MinigameHistory>;

/** `GET /api/minigames`: what the lobby shows, for the games the user has played. */
export const MinigameOverview = z.object({
  games: z.array(
    z.object({
      game: Minigame,
      runs: z.int(),
      lastPlayedAt: IsoDate,
      bests: z.array(MinigameBest),
    }),
  ),
});
export type MinigameOverview = z.infer<typeof MinigameOverview>;

/**
 * `POST /api/minigames/runs` answers with the stored run, whether it set a new best for its game
 * and mode, and the best it had to beat (null: the first run there).
 */
export const RecordMinigameRunResponse = z.object({
  run: MinigameRun,
  newBest: z.boolean(),
  previousBest: z.int().nullable(),
});
export type RecordMinigameRunResponse = z.infer<typeof RecordMinigameRunResponse>;

/**
 * Whether a run sets a new best, given the highest score among the user's earlier runs of the
 * game and mode (null: none). The first run counts when it scores above 0; after that it must be
 * strictly higher.
 */
export const isNewMinigameBest = (score: number, previousBest: number | null) =>
  score > (previousBest ?? 0);
