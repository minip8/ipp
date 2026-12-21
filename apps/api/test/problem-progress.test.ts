import { ProblemProgress } from '@ipp/contracts';
import { runs } from '@ipp/db';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_LIMITS } from '../src/config';
import { Client, flushRedis, type Harness, startApi } from './helpers/harness';

let h: Harness;
let ipCounter = 0;
beforeAll(async () => {
  await flushRedis();
  h = await startApi();
});
afterAll(async () => h?.stop());
beforeEach(() => {
  h.api.ctx.config.limits = structuredClone(DEFAULT_LIMITS);
});

async function user(name: string) {
  const c = new Client(h.base, `198.51.100.${++ipCounter}`);
  const me = await c.signUp(name);
  return { c, id: me.id };
}

async function progress(c: Client) {
  const res = await c.get('/api/progress/problems');
  expect(res.status, res.text).toBe(200);
  return ProblemProgress.parse(res.json);
}

async function storeRun(
  padId: string,
  userId: string,
  problemSlug: string | null,
  mode: 'file' | 'samples' | 'custom' | 'submit',
  verdict: string,
  createdAt = new Date(),
) {
  await h.api.ctx.db.insert(runs).values({
    padId,
    userId,
    problemSlug,
    mode,
    language: 'python',
    source: 'pass',
    status: 'finished',
    verdict,
    deadlineAt: new Date(Date.now() + 60_000),
    createdAt,
    finishedAt: createdAt,
  });
}

describe('problem progress', () => {
  it('counts only the caller’s own runs: a room host is not credited with the candidate’s', async () => {
    const host = await user('Host');
    const candidate = await user('Candidate');
    const room = await host.c.post('/api/pads', {
      kind: 'room',
      language: 'python',
      problemSlug: 'two-sum',
    });
    expect(room.status, room.text).toBe(200);
    const joined = await candidate.c.post('/api/pads/join', { shareToken: room.json.shareToken });
    expect(joined.status, joined.text).toBe(200);
    expect(await progress(host.c)).toEqual([]);
    expect(await progress(candidate.c)).toEqual([]);

    await storeRun(room.json.id, candidate.id, 'two-sum', 'submit', 'accepted');
    await storeRun(room.json.id, candidate.id, 'lru-cache', 'samples', 'runtime_error');
    await storeRun(room.json.id, candidate.id, null, 'file', 'accepted');
    expect(
      (await progress(candidate.c))
        .map((p) => [p.slug, p.status])
        .sort(([a], [b]) => String(a).localeCompare(String(b))),
    ).toEqual([
      ['lru-cache', 'attempted'],
      ['two-sum', 'solved'],
    ]);
    expect(await progress(host.c)).toEqual([]);
  });
});
