import {
  DRILL_CATEGORIES,
  type DrillCategoryResult,
  DrillHistory,
  RecordDrillRunResponse,
} from '@ipp/contracts';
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
  h.api.ctx.config.limits.drillRuns.userBurst = { limit: 1000, windowSec: 60 };
});

async function user(name: string) {
  const c = new Client(h.base, `198.51.100.${++ipCounter}`);
  await c.signUp(name);
  return c;
}

const ALL = [...DRILL_CATEGORIES];
type Level = 'warmup' | 'standard' | 'hard';

function run(
  score: number,
  opts: {
    durationSec?: number;
    level?: Level;
    categories?: string[];
    byCategory?: DrillCategoryResult[];
  } = {},
) {
  const durationSec = opts.durationSec ?? 60;
  return {
    config: {
      durationSec,
      level: opts.level ?? 'standard',
      categories: opts.categories ?? ALL,
    },
    byCategory: opts.byCategory ?? [
      {
        category: 'multiply',
        correct: Math.max(score, 0),
        wrong: Math.max(-score, 0),
        skipped: 0,
      },
    ],
    elapsedMs: durationSec * 1000,
  };
}

async function record(c: Client, body: unknown) {
  const res = await c.post('/api/drill/runs', body);
  expect(res.status, res.text).toBe(200);
  return RecordDrillRunResponse.parse(res.json);
}

async function history(c: Client) {
  const res = await c.get('/api/drill/runs');
  expect(res.status).toBe(200);
  return DrillHistory.parse(res.json);
}

describe('drill runs', () => {
  it('records a run, computing totals and score itself, and reads it back', async () => {
    const c = await user('Drill');
    expect(await history(c)).toEqual({ runs: [], bests: [], totalRuns: 0 });
    const before = Date.now();
    const { run: stored, newBest } = await record(c, {
      config: { durationSec: 120, level: 'hard', categories: ['percentages', 'add-subtract'] },
      byCategory: [
        { category: 'percentages', correct: 7, wrong: 2, skipped: 1 },
        { category: 'add-subtract', correct: 12, wrong: 1, skipped: 0 },
      ],
      elapsedMs: 118_500,
      score: 999,
      correct: 999,
      finishedAt: '2000-01-01T00:00:00.000Z',
    });
    expect(newBest).toBe(false);
    expect(stored).toMatchObject({
      config: { durationSec: 120, level: 'hard', categories: ['add-subtract', 'percentages'] },
      byCategory: [
        { category: 'add-subtract', correct: 12, wrong: 1, skipped: 0 },
        { category: 'percentages', correct: 7, wrong: 2, skipped: 1 },
      ],
      correct: 19,
      wrong: 3,
      skipped: 1,
      score: 16,
      elapsedMs: 118_500,
    });
    const at = new Date(stored.finishedAt).getTime();
    expect(at).toBeGreaterThanOrEqual(before - 1000);
    expect(at).toBeLessThanOrEqual(Date.now() + 1000);

    const hist = await history(c);
    expect(hist.runs).toEqual([stored]);
    expect(hist.totalRuns).toBe(1);
    expect(hist.bests).toEqual([]);
  });

  it('keeps bests per duration and level from full-mix runs only, earliest on a tie', async () => {
    const c = await user('Best');
    const first = await record(c, run(10));
    expect(first.newBest).toBe(true);
    const tie = await record(c, run(10));
    expect(tie.newBest).toBe(false);
    expect((await record(c, run(8))).newBest).toBe(false);
    expect((await record(c, run(11))).newBest).toBe(true);
    expect((await record(c, run(3, { durationSec: 300 }))).newBest).toBe(true);
    expect((await record(c, run(4, { level: 'hard' }))).newBest).toBe(true);
    const custom = await record(c, run(40, { categories: ['multiply'] }));
    expect(custom.newBest).toBe(false);
    expect((await record(c, run(0, { level: 'warmup', durationSec: 120 }))).newBest).toBe(false);

    const hist = await history(c);
    expect(hist.totalRuns).toBe(8);
    expect(hist.bests.map((b) => [b.durationSec, b.level, b.score])).toEqual([
      [60, 'standard', 11],
      [60, 'hard', 4],
      [120, 'warmup', 0],
      [300, 'standard', 3],
    ]);

    const d = await user('Tie');
    const a = await record(d, run(7, { level: 'hard' }));
    await record(d, run(7, { level: 'hard' }));
    expect((await history(d)).bests).toEqual([
      { durationSec: 60, level: 'hard', score: 7, finishedAt: a.run.finishedAt },
    ]);
  });

  it('refuses anonymous callers and guests', async () => {
    const anon = new Client(h.base, `198.51.100.${++ipCounter}`);
    expect((await anon.get('/api/drill/runs')).status).toBe(401);
    expect((await anon.post('/api/drill/runs', run(5))).status).toBe(401);

    const host = await user('Host');
    const room = await host.post('/api/pads', {
      kind: 'room',
      language: 'python',
      problemSlug: 'two-sum',
    });
    const guest = new Client(h.base, `198.51.100.${++ipCounter}`);
    const joined = await guest.post('/api/pads/join-guest', {
      shareToken: room.json.shareToken,
      name: 'Casey',
    });
    expect(joined.status).toBe(200);
    for (const res of [
      await guest.get('/api/drill/runs'),
      await guest.post('/api/drill/runs', run(5)),
    ])
      expect([res.status, res.json?.error?.code]).toEqual([403, 'account_required']);
  });

  it('stores a run sent twice once, dated when it ended', async () => {
    const c = await user('Twice');
    const userId = (await c.get('/api/me')).json.user.id;
    const delivery = { clientId: crypto.randomUUID(), userId, finishedAgoMs: 3_600_000 };
    const body = { ...run(5), delivery };
    const answers = await Promise.all([1, 2, 3].map(() => record(c, body)));
    const again = await record(c, { ...body, delivery: { ...delivery, finishedAgoMs: 7_200_000 } });
    expect(new Set([...answers, again].map((x) => x.run.id)).size).toBe(1);
    expect(again.newBest).toBe(true);
    const ago = Date.now() - Date.parse(again.run.finishedAt);
    expect(Math.abs(ago - 3_600_000)).toBeLessThan(60_000);
    expect((await history(c)).totalRuns).toBe(1);

    // The same id is another user's own, and a client without one is not deduplicated.
    const other = await user('Same');
    const otherId = (await other.get('/api/me')).json.user.id;
    await record(other, { ...body, delivery: { ...delivery, userId: otherId } });
    await record(other, run(6));
    await record(other, run(6));
    expect((await history(other)).totalRuns).toBe(3);
    expect((await history(c)).totalRuns).toBe(1);
  });

  it('does not give a kept run to whoever is signed in when it arrives', async () => {
    const [owner, next] = [await user('Owner'), await user('Next')];
    const userId = (await owner.get('/api/me')).json.user.id;
    const res = await next.post('/api/drill/runs', {
      ...run(5),
      delivery: { clientId: crypto.randomUUID(), userId, finishedAgoMs: 0 },
    });
    expect([res.status, res.json?.error?.code]).toEqual([403, 'other_account']);
    expect((await history(next)).totalRuns).toBe(0);
    expect((await history(owner)).totalRuns).toBe(0);
  });
});
