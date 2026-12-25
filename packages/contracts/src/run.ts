/** Client-facing view of a code run. Hidden-test detail is stripped by the API, never by the browser. */
import { z } from 'zod';
import { Id, IsoDate, Json, Language, Slug } from './common';
import { CompileOutcome, FileOutcome, JudgeTestResult, RunVerdict, TestVerdict } from './judge';
import { Call } from './problem';

export const RunMode = z.enum(['file', 'samples', 'custom', 'submit']);
export type RunMode = z.infer<typeof RunMode>;

export const CustomTest = z.object({
  ctorArgs: z.array(Json).default([]),
  calls: z.array(Call).min(1),
});
export type CustomTest = z.infer<typeof CustomTest>;

export const CreateRunRequest = z.object({
  mode: RunMode,
  language: Language,
  source: z.string(),
  stdin: z.string().default(''),
  customTests: z.array(CustomTest).default([]),
});
export type CreateRunRequest = z.infer<typeof CreateRunRequest>;

export const PublicTestResult = z.discriminatedUnion('hidden', [
  JudgeTestResult.extend({ hidden: z.literal(false) }),
  z.object({ hidden: z.literal(true), id: z.string(), verdict: TestVerdict, timeMs: z.number() }),
]);
export type PublicTestResult = z.infer<typeof PublicTestResult>;

export const Run = z.object({
  id: Id,
  padId: Id,
  userId: z.string(),
  problemSlug: Slug.nullable().optional(),
  mode: RunMode,
  language: Language,
  status: z.enum(['queued', 'running', 'finished']),
  verdict: RunVerdict.nullable(),
  compile: CompileOutcome.nullable(),
  file: FileOutcome.nullable(),
  tests: z.array(PublicTestResult),
  passed: z.int(),
  total: z.int(),
  message: z.string().nullable(),
  createdAt: IsoDate,
  finishedAt: IsoDate.nullable(),
  /**
   * Stopped by someone in the pad: finished, with no verdict. Not a verdict of its own, which tabs
   * from before could not read.
   */
  cancelled: z.boolean().optional(),
});
export type Run = z.infer<typeof Run>;
