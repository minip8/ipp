import { z } from 'zod';
import { Id, IsoDate } from '../common';
import { RunDelivery } from '../run-delivery';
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
  MINIGAME_UNTIMED_MS,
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

export const MINIGAME_SCORE_LIMIT = 1_000_000;

export function minigameScore(game: Minigame, mode: string, result: unknown): number {
  const raw = MINIGAME_SPECS[game].score(result, mode);
  if (!Number.isFinite(raw)) return 0;
  return Math.max(-MINIGAME_SCORE_LIMIT, Math.min(MINIGAME_SCORE_LIMIT, Math.round(raw)));
}

export const RecordMinigameRunRequest = z
  .object({
    game: Minigame,
    mode: z.string().min(1).max(40),
    result: z.unknown(),
    elapsedMs: z.int().min(0),
    delivery: RunDelivery.optional(),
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
    return {
      game: r.game,
      mode: r.mode,
      result: parsed.data,
      elapsedMs: r.elapsedMs,
      delivery: r.delivery,
    };
  });
export interface RecordMinigameRunBody {
  game: Minigame;
  mode: string;
  result: unknown;
  elapsedMs: number;
  delivery?: RunDelivery;
}

export const MinigameRun = z.object({
  id: Id,
  game: Minigame,
  mode: z.string(),
  score: z.int(),
  result: z.unknown(),
  elapsedMs: z.int(),
  finishedAt: IsoDate,
});
export type MinigameRun = z.infer<typeof MinigameRun>;

export const MinigameBest = z.object({
  game: Minigame,
  mode: z.string(),
  score: z.int(),
  finishedAt: IsoDate,
});
export type MinigameBest = z.infer<typeof MinigameBest>;

export const MINIGAME_HISTORY_LIMIT = 50;

export const MinigameHistory = z.object({
  game: Minigame,
  runs: z.array(MinigameRun),
  bests: z.array(MinigameBest),
  totalRuns: z.int(),
});
export type MinigameHistory = z.infer<typeof MinigameHistory>;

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
