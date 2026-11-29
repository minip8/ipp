import {
  DIGIT_SPAN_START,
  MINIGAME_HISTORY_LIMIT,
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
  // Most tests record many runs; the rate limit has its own test.
  h.api.ctx.config.limits.minigameRuns.userBurst = { limit: 1000, windowSec: 60 };
});

async function user(name: string) {
  const c = new Client(h.base, `198.51.101.${++ipCounter}`);
  await c.signUp(name);
  return c;
}

const digits = (n: number) => '1234567890123'.slice(0, n);

/**
 * A forward digit span run that recalls every length up to `span` and then misses twice: the
 * only game these tests need, standing for all of them (each has its own contract tests).
 */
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
      // Whatever the client claims is ignored, and anything the game does not report is dropped.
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
    // Longer than the game allows.
    await bad({ ...span(5), elapsedMs: 24 * 3_600_000 });
    await bad({ ...span(5), result: { trials: [] } });
    await bad({ ...span(5), result: null });
    // Not the staircase: a nine-digit sequence out of nowhere.
    await bad({
      ...span(5),
      result: { trials: [{ shown: '123456789', typed: '123456789' }] },
    });
    // A trial after the run ended on two misses.
    const over = span(4);
    over.result.trials.push({ shown: '12345', typed: '12345' });
    await bad(over);
    expect((await c.post('/api/minigames/runs', 'not json')).status).toBe(400);
    expect((await history(c)).totalRuns).toBe(0);
  });

  it('keeps a best per game and mode, the earliest run on a tie', async () => {
    const c = await user('Best');
    const first = await record(c, span(5));
    expect(first.newBest).toBe(true);
    const tie = await record(c, span(5));
    expect([tie.newBest, tie.previousBest]).toEqual([false, 5]);
    expect((await record(c, span(4))).newBest).toBe(false);
    const higher = await record(c, span(7));
    expect([higher.newBest, higher.previousBest]).toEqual([true, 5]);
    // Another mode is separate.
    const reverse = await record(c, span(4, 'reverse'));
    expect([reverse.newBest, reverse.previousBest]).toEqual([true, null]);
    // A first run that scores nothing is no new best (but is the best there is).
    const nothing = await record(c, span(0, 'sorted'));
    expect([nothing.run.score, nothing.newBest]).toEqual([0, false]);

    const hist = await history(c);
    expect(hist.totalRuns).toBe(6);
    // In the order the game lists its modes.
    expect(hist.bests.map((b) => [b.mode, b.score])).toEqual([
      ['forward', 7],
      ['reverse', 4],
      ['sorted', 0],
    ]);

    const d = await user('Tie');
    const a = await record(d, span(6));
    await record(d, span(6));
    expect((await history(d)).bests).toEqual([
      { game: 'digit-span', mode: 'forward', score: 6, finishedAt: a.run.finishedAt },
    ]);
  });

  it('lists one game at a time and needs to be told which', async () => {
    const c = await user('Which');
    await record(c, span(5));
    expect((await history(c, 'tower')).runs).toEqual([]);
    for (const path of ['/api/minigames/runs', '/api/minigames/runs?game=chess'])
      expect((await c.get(path)).status).toBe(400);
    expect((await c.del('/api/minigames/runs')).status).toBe(400);
  });

  it('deletes one run or all of a game, handing a best on', async () => {
    const c = await user('Tidy');
    const low = await record(c, span(4));
    const high = await record(c, span(6));
    const other = await user('Other');
    const theirs = await record(other, span(8));

    // Someone else's run, a made-up id and a non-id are all a 404.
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

  it('refuses anonymous callers and guests', async () => {
    const anon = new Client(h.base, `198.51.101.${++ipCounter}`);
    expect((await anon.get('/api/minigames')).status).toBe(401);
    expect((await anon.get('/api/minigames/runs?game=digit-span')).status).toBe(401);
    expect((await anon.post('/api/minigames/runs', span(5))).status).toBe(401);

    const host = await user('Host');
    const room = await host.post('/api/pads', {
      kind: 'room',
      language: 'python',
      problemSlug: 'two-sum',
    });
    const guest = new Client(h.base, `198.51.101.${++ipCounter}`);
    const joined = await guest.post('/api/pads/join-guest', {
      shareToken: room.json.shareToken,
      name: 'Casey',
    });
    expect(joined.status).toBe(200);
    for (const res of [
      await guest.get('/api/minigames'),
      await guest.get('/api/minigames/runs?game=digit-span'),
      await guest.post('/api/minigames/runs', span(5)),
      await guest.del('/api/minigames/runs?game=digit-span'),
    ])
      expect([res.status, res.json?.error?.code]).toEqual([403, 'account_required']);
  });

  it('rate limits recording', async () => {
    h.api.ctx.config.limits.minigameRuns.userBurst = { limit: 2, windowSec: 60 };
    const c = await user('Hasty');
    await record(c, span(3));
    await record(c, span(4));
    const limited = await c.post('/api/minigames/runs', span(5));
    expect(limited.status).toBe(429);
    expect(limited.json.error.retryAfter).toBeGreaterThan(0);
    expect((await history(c)).totalRuns).toBe(2);
  });

  it('lists the latest runs newest first and counts them all', async () => {
    const c = await user('Keen');
    const ids: string[] = [];
    for (let i = 0; i < MINIGAME_HISTORY_LIMIT + 3; i++)
      ids.push((await record(c, span(3 + (i % 4)))).run.id);
    const hist = await history(c);
    expect(hist.totalRuns).toBe(MINIGAME_HISTORY_LIMIT + 3);
    expect(hist.runs.map((r) => r.id)).toEqual(ids.reverse().slice(0, MINIGAME_HISTORY_LIMIT));
  });
});
