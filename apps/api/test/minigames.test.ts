import {
  DIGIT_SPAN_START,
  MinigameHistory,
  MinigameOverview,
  RecordMinigameRunResponse,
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
  h.api.ctx.config.limits.minigameRuns.userBurst = { limit: 1000, windowSec: 60 };
});

async function user(name: string) {
  const c = new Client(h.base, `198.51.101.${++ipCounter}`);
  await c.signUp(name);
  return c;
}

const digits = (n: number) => '1234567890123'.slice(0, n);

function span(n: number, mode = 'forward') {
  const trials = [];
  for (let len = DIGIT_SPAN_START; len <= n; len++) {
    const shown = digits(len);
    const typed =
      mode === 'reverse'
        ? [...shown].reverse().join('')
        : mode === 'sorted'
          ? [...shown].sort().join('')
          : shown;
    trials.push({ shown, typed });
  }
  const miss = digits(Math.max(n + 1, DIGIT_SPAN_START));
  trials.push({ shown: miss, typed: '' }, { shown: miss, typed: '' });
  return { game: 'digit-span', mode, result: { trials }, elapsedMs: 60_000 };
}

async function record(c: Client, body: unknown) {
  const res = await c.post('/api/minigames/runs', body);
  expect(res.status, res.text).toBe(200);
  return RecordMinigameRunResponse.parse(res.json);
}

async function history(c: Client, game = 'digit-span') {
  const res = await c.get(`/api/minigames/runs?game=${game}`);
  expect(res.status, res.text).toBe(200);
  return MinigameHistory.parse(res.json);
}

async function overview(c: Client) {
  const res = await c.get('/api/minigames');
  expect(res.status).toBe(200);
  return MinigameOverview.parse(res.json);
}

describe('assessment game runs', () => {
  it('records a run, computing the score itself, and reads it back', async () => {
    const c = await user('Span');
    expect(await history(c)).toEqual({ game: 'digit-span', runs: [], bests: [], totalRuns: 0 });
    expect(await overview(c)).toEqual({ games: [] });
    const before = Date.now();
    const body = span(6);
    const { run, newBest, previousBest } = await record(c, {
      ...body,
      score: 999,
      finishedAt: '2000-01-01T00:00:00.000Z',
      result: { ...body.result, extra: 'x' },
    });
    expect([newBest, previousBest]).toEqual([true, null]);
    expect(run).toMatchObject({
      game: 'digit-span',
      mode: 'forward',
      score: 6,
      result: body.result,
      elapsedMs: 60_000,
    });
    const at = new Date(run.finishedAt).getTime();
    expect(at).toBeGreaterThanOrEqual(before - 1000);
    expect(at).toBeLessThanOrEqual(Date.now() + 1000);

    const hist = await history(c);
    expect(hist.runs).toEqual([run]);
    expect(hist.totalRuns).toBe(1);
    expect(hist.bests).toEqual([
      { game: 'digit-span', mode: 'forward', score: 6, finishedAt: run.finishedAt },
    ]);
    expect(await overview(c)).toEqual({
      games: [{ game: 'digit-span', runs: 1, lastPlayedAt: run.finishedAt, bests: hist.bests }],
    });
  });

  it('refuses a body the game could not have produced', async () => {
    const c = await user('Cheat');
    const bad = async (body: unknown) => {
      const res = await c.post('/api/minigames/runs', body);
      expect([res.status, res.json?.error?.code], JSON.stringify(body)).toEqual([
        400,
        'validation_error',
      ]);
    };
    await bad({ ...span(5), game: 'chess' });
    await bad({ ...span(5), mode: 'sideways' });
    await bad({ ...span(5), elapsedMs: -1 });
    await bad({ ...span(5), elapsedMs: 24 * 3_600_000 });
    await bad({ ...span(5), result: { trials: [] } });
    await bad({ ...span(5), result: null });
    await bad({
      ...span(5),
      result: { trials: [{ shown: '123456789', typed: '123456789' }] },
    });
    const over = span(4);
    over.result.trials.push({ shown: '12345', typed: '12345' });
    await bad(over);
    expect((await c.post('/api/minigames/runs', 'not json')).status).toBe(400);
    expect((await history(c)).totalRuns).toBe(0);
  });

  it('deletes one run or all of a game, handing a best on', async () => {
    const c = await user('Tidy');
    const low = await record(c, span(4));
    const high = await record(c, span(6));
    const other = await user('Other');
    const theirs = await record(other, span(8));

    for (const id of [theirs.run.id, '00000000-0000-4000-8000-000000000000', 'nope'])
      expect((await c.del(`/api/minigames/runs/${id}`)).status).toBe(404);

    const afterOne = await c.del(`/api/minigames/runs/${high.run.id}`);
    expect(afterOne.status).toBe(200);
    const left = MinigameHistory.parse(afterOne.json);
    expect(left.runs.map((r) => r.id)).toEqual([low.run.id]);
    expect(left.bests.map((b) => b.score)).toEqual([4]);
    expect(left.totalRuns).toBe(1);

    const afterAll = await c.del('/api/minigames/runs?game=digit-span');
    expect(MinigameHistory.parse(afterAll.json)).toEqual({
      game: 'digit-span',
      runs: [],
      bests: [],
      totalRuns: 0,
    });
    expect((await history(other)).totalRuns).toBe(1);
  });

  it('shows each user only their own runs', async () => {
    const a = await user('Alice');
    const b = await user('Bob');
    const mine = await record(a, span(5));
    expect((await record(b, span(3))).newBest).toBe(true);
    expect((await history(a)).runs.map((r) => r.id)).toEqual([mine.run.id]);
    const hb = await history(b);
    expect(hb.runs.map((r) => r.id)).not.toContain(mine.run.id);
    expect(hb.bests.map((x) => x.score)).toEqual([3]);
    expect((await overview(b)).games.map((g) => g.runs)).toEqual([1]);
  });

  it('stores a run sent twice once, dated when it ended', async () => {
    const c = await user('Twice');
    const userId = (await c.get('/api/me')).json.user.id;
    const delivery = { clientId: crypto.randomUUID(), userId, finishedAgoMs: 3_600_000 };
    const body = { ...span(5), delivery };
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
    await record(other, span(6));
    await record(other, span(6));
    expect((await history(other)).totalRuns).toBe(3);
    expect((await history(c)).totalRuns).toBe(1);
  });

  it('does not give a kept run to whoever is signed in when it arrives', async () => {
    const [owner, next] = [await user('Owner'), await user('Next')];
    const userId = (await owner.get('/api/me')).json.user.id;
    const res = await next.post('/api/minigames/runs', {
      ...span(5),
      delivery: { clientId: crypto.randomUUID(), userId, finishedAgoMs: 0 },
    });
    expect([res.status, res.json?.error?.code]).toEqual([403, 'other_account']);
    expect((await history(next)).totalRuns).toBe(0);
    expect((await history(owner)).totalRuns).toBe(0);
  });
});
