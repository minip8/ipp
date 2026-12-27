/**
 * The VS Code extension and the website. An editor holds a token of its own, good only for
 * `/api/ext/*`; a browser session approves it, lists it and revokes it.
 */
import { z } from 'zod';
import { CAPS, Id, IsoDate, Language, Slug } from './common';
import { RunVerdict } from './judge';
import { Difficulty, EditorProblem, ProblemProgress, ProblemSummary } from './problem';

export const EDITOR_CONNECT = { expiresInSec: 600, intervalSec: 3 } as const;

/** No vowels and no look-alikes: people compare it by eye. */
export const EDITOR_CODE_ALPHABET = 'BCDFGHJKLMNPQRSTVWXZ23456789';
export const EditorUserCode = z
  .string()
  .regex(new RegExp(`^[${EDITOR_CODE_ALPHABET}]{4}-[${EDITOR_CODE_ALPHABET}]{4}$`));

const Label = z.string().trim().min(1).max(80);

export const StartEditorConnectRequest = z.object({ label: Label });
export type StartEditorConnectRequest = z.infer<typeof StartEditorConnectRequest>;
export const StartEditorConnectResponse = z.object({
  /** The editor's secret: whoever holds it collects the token. */
  deviceCode: z.string(),
  /** Shown in the editor and on the website, for the user to compare. */
  userCode: EditorUserCode,
  url: z.url(),
  expiresInSec: z.int(),
  intervalSec: z.int(),
});
export type StartEditorConnectResponse = z.infer<typeof StartEditorConnectResponse>;

export const EditorUser = z.object({ id: z.string(), name: z.string() });
export type EditorUser = z.infer<typeof EditorUser>;

export const ClaimEditorTokenRequest = z.object({ deviceCode: z.string().min(1).max(100) });
export const ClaimEditorTokenResponse = z.discriminatedUnion('status', [
  z.object({ status: z.literal('pending') }),
  z.object({ status: z.literal('denied') }),
  /** Also a code that was already used. */
  z.object({ status: z.literal('expired') }),
  z.object({ status: z.literal('approved'), token: z.string(), user: EditorUser }),
]);
export type ClaimEditorTokenResponse = z.infer<typeof ClaimEditorTokenResponse>;

export const EditorConnectInfo = z.object({ userCode: EditorUserCode, label: z.string() });
export type EditorConnectInfo = z.infer<typeof EditorConnectInfo>;
export const DecideEditorConnectRequest = z.object({ approve: z.boolean() });

export const ConnectedEditor = z.object({
  id: Id,
  label: z.string(),
  createdAt: IsoDate,
  lastUsedAt: IsoDate,
});
export type ConnectedEditor = z.infer<typeof ConnectedEditor>;

export const EditorLibrary = z.object({
  problems: z.array(ProblemSummary),
  progress: ProblemProgress,
});
export type EditorLibrary = z.infer<typeof EditorLibrary>;

/** `problem` is null when the editor already has this version. */
export const EditorProblemResponse = z.object({
  version: z.string(),
  problem: EditorProblem.nullable(),
});
export type EditorProblemResponse = z.infer<typeof EditorProblemResponse>;

/** Code of the user's own solo attempts on the website: the newest of each language they changed. */
export const EditorAttempts = z.object({
  attempts: z.array(z.object({ language: Language, source: z.string(), editedAt: IsoDate })),
});
export type EditorAttempts = z.infer<typeof EditorAttempts>;

/** A run on the user's own machine. The verdict is their word: nothing is ranked by it. */
const localRunFields = {
  /** Made by the editor, so sending a run again never counts it twice. */
  id: Id,
  problemSlug: Slug,
  mode: z.enum(['samples', 'submit']),
  language: Language,
  verdict: RunVerdict,
  passed: z.int().min(0).max(10_000),
  total: z.int().min(0).max(10_000),
  /** The slowest test. */
  timeMs: z.number().min(0).max(3_600_000),
  ranAt: IsoDate,
};
export const RecordLocalRunRequest = z
  .object({
    ...localRunFields,
    source: z
      .string()
      .max(CAPS.sourceBytes)
      // Postgres text cannot hold it.
      .refine((s) => !s.includes('\0'), 'contains a null character'),
  })
  .refine((r) => r.passed <= r.total, { message: 'more tests passed than ran' })
  .refine((r) => r.verdict !== 'accepted' || (r.total > 0 && r.passed === r.total), {
    message: 'accepted without passing every test',
  });
export type RecordLocalRunRequest = z.infer<typeof RecordLocalRunRequest>;

export const LocalRun = z.object(localRunFields);
export type LocalRun = z.infer<typeof LocalRun>;
export const LocalRunDetail = LocalRun.extend({ source: z.string() });
export type LocalRunDetail = z.infer<typeof LocalRunDetail>;
export const LOCAL_RUNS_SHOWN = 50;

/** Where the caller's days begin, in minutes east of UTC. */
export const LocalRunDaysQuery = z.object({
  offsetMin: z.coerce.number().int().min(-840).max(840).default(0),
});

/** One problem's runs of one day, as a row of the practice history. */
export const LocalRunDay = z.object({
  problemSlug: Slug,
  problemTitle: z.string(),
  /** Null for a problem that no longer exists. */
  difficulty: Difficulty.nullable(),
  day: z.iso.date(),
  lastRanAt: IsoDate,
  best: LocalRun.pick({ mode: true, language: true, verdict: true, passed: true, total: true }),
});
export type LocalRunDay = z.infer<typeof LocalRunDay>;
export const LOCAL_RUN_DAYS_SHOWN = 200;
