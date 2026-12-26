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
  /** What each call should return (null for `void`): every call's, or left out. */
  expected: z.array(Json).optional(),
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

/**
 * Tells whether code is what a run was given, without sending the code along with every run. Not
 * cryptographic: whoever sees the run sees the code too.
 */
export function sourceHash(source: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < source.length; i++) {
    const c = source.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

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
  /** Of a submission: `sourceHash` of the code it was given. */
  sourceHash: z.string().optional(),
});
export type Run = z.infer<typeof Run>;
