import { z } from 'zod';
import { Id, IsoDate } from './common';
import { RunDelivery } from './run-delivery';

export const DRILL_CATEGORIES = [
  'add-subtract',
  'multiply',
  'divide',
  'fractions',
  'percentages',
  'estimation',
] as const;
export const DrillCategory = z.enum(DRILL_CATEGORIES);
export type DrillCategory = z.infer<typeof DrillCategory>;

export const DRILL_CATEGORY_INFO: Record<DrillCategory, { label: string }> = {
  'add-subtract': { label: 'Addition & subtraction' },
  multiply: { label: 'Multiplication' },
  divide: { label: 'Division' },
  fractions: { label: 'Fractions' },
  percentages: { label: 'Percentages' },
  estimation: { label: 'Estimation' },
};

export const DRILL_LEVELS = ['warmup', 'standard', 'hard'] as const;
export const DrillLevel = z.enum(DRILL_LEVELS);
export type DrillLevel = z.infer<typeof DrillLevel>;

export const DRILL_LEVEL_LABEL: Record<DrillLevel, string> = {
  warmup: 'Warm-up',
  standard: 'Standard',
  hard: 'Hard',
};

export const DRILL_DURATIONS = [60, 120, 300] as const;
export const DrillDuration = z.union([z.literal(60), z.literal(120), z.literal(300)]);
export type DrillDuration = z.infer<typeof DrillDuration>;

const DRILL_MAX_ANSWERS_PER_SEC = 3;
const DRILL_GRACE_MS = 5_000;

export const DrillConfig = z.object({
  durationSec: DrillDuration,
  level: DrillLevel,
  categories: z
    .array(DrillCategory)
    .min(1)
    .refine((c) => new Set(c).size === c.length, { message: 'a category is listed twice' })
    .transform((c) => DRILL_CATEGORIES.filter((k) => c.includes(k))),
});
export type DrillConfig = z.infer<typeof DrillConfig>;

export const isFullMix = (c: Pick<DrillConfig, 'categories'>) =>
  c.categories.length === DRILL_CATEGORIES.length;

const Count = z.int().min(0).max(100_000);

export const DrillCategoryResult = z.object({
  category: DrillCategory,
  correct: Count,
  wrong: Count,
  skipped: Count,
});
export type DrillCategoryResult = z.infer<typeof DrillCategoryResult>;

export const drillScore = (r: { correct: number; wrong: number }) => r.correct - r.wrong;

export const RecordDrillRunRequest = z
  .object({
    config: DrillConfig,
    byCategory: z.array(DrillCategoryResult).max(DRILL_CATEGORIES.length),
    elapsedMs: z.int().min(0),
    delivery: RunDelivery.optional(),
  })
  .superRefine((r, ctx) => {
    const seen = new Set<string>();
    let answers = 0;
    for (const c of r.byCategory) {
      if (seen.has(c.category)) ctx.addIssue({ code: 'custom', message: 'a category is repeated' });
      seen.add(c.category);
      if (!r.config.categories.includes(c.category))
        ctx.addIssue({ code: 'custom', message: `${c.category} was not part of this run` });
      answers += c.correct + c.wrong;
    }
    if (r.elapsedMs > r.config.durationSec * 1000 + DRILL_GRACE_MS)
      ctx.addIssue({ code: 'custom', message: 'the run is longer than its clock' });
    // Against the time actually played, so a run stopped early cannot claim a full run's answers.
    const played = Math.min(r.elapsedMs + DRILL_GRACE_MS, r.config.durationSec * 1000);
    if (answers > Math.ceil((played / 1000) * DRILL_MAX_ANSWERS_PER_SEC))
      ctx.addIssue({ code: 'custom', message: 'too many answers for the time' });
  });
export type RecordDrillRunRequest = z.infer<typeof RecordDrillRunRequest>;

export const DrillRun = z.object({
  id: Id,
  config: DrillConfig,
  byCategory: z.array(DrillCategoryResult),
  correct: z.int(),
  wrong: z.int(),
  skipped: z.int(),
  score: z.int(),
  elapsedMs: z.int(),
  finishedAt: IsoDate,
});
export type DrillRun = z.infer<typeof DrillRun>;

export const DrillBest = z.object({
  durationSec: DrillDuration,
  level: DrillLevel,
  score: z.int(),
  finishedAt: IsoDate,
});
export type DrillBest = z.infer<typeof DrillBest>;

export const DRILL_HISTORY_LIMIT = 50;

export const DrillHistory = z.object({
  runs: z.array(DrillRun),
  bests: z.array(DrillBest),
  totalRuns: z.int(),
});
export type DrillHistory = z.infer<typeof DrillHistory>;

export const RecordDrillRunResponse = z.object({ run: DrillRun, newBest: z.boolean() });
export type RecordDrillRunResponse = z.infer<typeof RecordDrillRunResponse>;
