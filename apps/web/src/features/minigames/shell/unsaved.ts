import type { RecordDrillRunRequest, RecordMinigameRunBody, RunDelivery } from '@ipp/contracts';
import { z } from 'zod';
import { storage } from '@/lib/storage';

/**
 * Finished runs the server has not stored yet, kept in localStorage under the user who played
 * them. They are never sent for anyone else: the server also checks the owner named in each.
 */
const KEY = 'ipp:unsaved-runs:';
export const UNSAVED_LIMIT = 50;

const UnsavedRun = z.object({
  clientId: z.uuid(),
  userId: z.string(),
  finishedAt: z.number(),
  run: z.discriminatedUnion('kind', [
    // What a run holds is the server's to judge: this build may be older or newer than the one
    // that kept it.
    z.object({ kind: z.literal('game'), body: z.custom<RecordMinigameRunBody>(isRecord) }),
    z.object({ kind: z.literal('drill'), body: z.custom<RecordDrillRunRequest>(isRecord) }),
  ]),
});
export type UnsavedRun = z.infer<typeof UnsavedRun>;

function isRecord(v: unknown) {
  return typeof v === 'object' && v !== null;
}

/** Runs localStorage would not take (blocked, or full): they last as long as the page. */
const memory = new Map<string, UnsavedRun>();

function stored(userId: string): UnsavedRun[] {
  const raw = storage.get<unknown>(KEY + userId, null);
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((r) => {
    const parsed = UnsavedRun.safeParse(r);
    return parsed.success && parsed.data.userId === userId ? [parsed.data] : [];
  });
}

export function unsavedRuns(userId: string): UnsavedRun[] {
  const runs = stored(userId);
  const ids = new Set(runs.map((r) => r.clientId));
  for (const r of memory.values()) if (r.userId === userId && !ids.has(r.clientId)) runs.push(r);
  return runs.sort((a, b) => a.finishedAt - b.finishedAt);
}

export function keepUnsaved(run: UnsavedRun) {
  const others = stored(run.userId).filter((r) => r.clientId !== run.clientId);
  storage.set(KEY + run.userId, [...others, run].slice(-UNSAVED_LIMIT));
  if (!stored(run.userId).some((r) => r.clientId === run.clientId)) memory.set(run.clientId, run);
}

export function dropUnsaved(run: UnsavedRun) {
  memory.delete(run.clientId);
  const runs = stored(run.userId);
  if (runs.some((r) => r.clientId === run.clientId))
    storage.set(
      KEY + run.userId,
      runs.filter((r) => r.clientId !== run.clientId),
    );
}

export const isUnsavedKey = (key: string | null, userId: string) =>
  key === null || key === KEY + userId;

export const deliveryOf = (run: UnsavedRun, now = Date.now()): RunDelivery => ({
  clientId: run.clientId,
  userId: run.userId,
  finishedAgoMs: Math.max(0, Math.round(now - run.finishedAt)),
});

/**
 * What a failed attempt says about a run. `refused`: this run can never be stored (or was, and
 * the answer was unreadable). `blocked`: nothing would be stored now. `failed`: try the next.
 */
export function verdictOf(status: number): 'refused' | 'blocked' | 'failed' {
  if ((status >= 200 && status < 300) || [400, 413, 422].includes(status)) return 'refused';
  return [0, 401, 403, 408, 429, 502, 503, 504].includes(status) ? 'blocked' : 'failed';
}
