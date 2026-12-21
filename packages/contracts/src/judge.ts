/**
 * Wire contract between the API (TypeScript) and the judge worker (Rust), carried over Redis.
 * The Rust side mirrors these with serde; fixtures/judge-*.json are parsed by both test suites
 * so the two definitions cannot drift silently.
 *
 *   jobs      stream  judge:jobs      field "payload" = JSON JudgeJob      consumer group "judge"
 *   results   stream  judge:results   field "payload" = JSON JudgeResult   consumer group "api"
 *   progress  pubsub  judge:progress  message = JSON JudgeProgress (best effort, may be dropped)
 */
import { z } from 'zod';
import { Id, IsoDate, Json, Language } from './common';
import { Call, ProblemSignature } from './problem';

export const JUDGE_KEYS = {
  jobsStream: 'judge:jobs',
  jobsGroup: 'judge',
  resultsStream: 'judge:results',
  resultsGroup: 'api',
  progressChannel: 'judge:progress',
} as const;

export const JudgeLimits = z.object({
  compileMs: z.int(),
  runMs: z.int(),
  totalMs: z.int(),
  memoryMb: z.int(),
  outputBytes: z.int(),
});
export type JudgeLimits = z.infer<typeof JudgeLimits>;

export const JudgeTest = z.object({
  id: z.string(),
  ctorArgs: z.array(Json),
  calls: z.array(Call),
  expected: z.array(Json).nullable(),
});
export type JudgeTest = z.infer<typeof JudgeTest>;

export const JudgeJob = z.object({
  v: z.literal(1),
  runId: Id,
  language: Language,
  source: z.string(),
  mode: z.enum(['file', 'tests']),
  stdin: z.string().default(''),
  signature: ProblemSignature.nullable(),
  tests: z.array(JudgeTest),
  limits: JudgeLimits,
  enqueuedAt: IsoDate,
});
export type JudgeJob = z.infer<typeof JudgeJob>;

export const TestVerdict = z.enum([
  'pass',
  'fail',
  'ran',
  'runtime_error',
  'time_limit',
  'memory_limit',
  'output_limit',
  'skipped',
]);
export type TestVerdict = z.infer<typeof TestVerdict>;

export const JudgeTestResult = z.object({
  id: z.string(),
  verdict: TestVerdict,
  timeMs: z.number(),
  actual: z.array(Json).nullable(),
  stdout: z.string(),
  stderr: z.string(),
  message: z.string().nullable(),
});
export type JudgeTestResult = z.infer<typeof JudgeTestResult>;

export const RunVerdict = z.enum([
  'accepted',
  'wrong_answer',
  'compile_error',
  'runtime_error',
  'time_limit',
  'memory_limit',
  'output_limit',
  'invalid_submission',
  'ok',
  'internal_error',
]);
export type RunVerdict = z.infer<typeof RunVerdict>;

export const CompileOutcome = z.object({
  ok: z.boolean(),
  output: z.string(),
  timeMs: z.number(),
});
export type CompileOutcome = z.infer<typeof CompileOutcome>;

export const FileOutcome = z.object({
  exitCode: z.int().nullable(),
  signal: z.string().nullable(),
  stdout: z.string(),
  stderr: z.string(),
  truncated: z.boolean(),
  timeMs: z.number(),
});
export type FileOutcome = z.infer<typeof FileOutcome>;

export const JudgeResult = z.object({
  v: z.literal(1),
  runId: Id,
  verdict: RunVerdict,
  compile: CompileOutcome.nullable(),
  file: FileOutcome.nullable(),
  tests: z.array(JudgeTestResult),
  message: z.string().nullable(),
  timing: z.object({ queueMs: z.number(), totalMs: z.number() }),
  sandbox: z.object({ runtime: z.string(), image: z.string() }),
});
export type JudgeResult = z.infer<typeof JudgeResult>;

export const JudgeProgress = z.object({
  runId: Id,
  event: z.discriminatedUnion('type', [
    z.object({ type: z.literal('started') }),
    z.object({ type: z.literal('compiling') }),
    z.object({ type: z.literal('running'), done: z.int(), total: z.int() }),
    z.object({
      type: z.literal('output'),
      stream: z.enum(['stdout', 'stderr']),
      chunk: z.string(),
    }),
  ]),
});
export type JudgeProgress = z.infer<typeof JudgeProgress>;
