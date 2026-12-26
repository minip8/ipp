import { Assessment, AssessmentSummary, PadDetail } from '@ipp/contracts';
import { pads, padUpdates, problems, runs } from '@ipp/db';
import { eq } from '@ipp/db/orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { assessmentTimes, drawProblems } from '../src/assessments/logic';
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
  const c = new Client(h.base, `198.51.101.${++ipCounter}`);
  const me = await c.signUp(name);
  return { c, id: me.id };
}

/** The difficulties of two problems that can be solved in Python. */
async function twoDifficulties() {
  const rows = await h.api.ctx.db.select().from(problems).where(eq(problems.active, true));
  const own = rows.filter((p) => p.languages.includes('python')).slice(0, 2);
  expect(own).toHaveLength(2);
  return own.map((p) => p.difficulty);
}

const request = async (over: object = {}) => ({
  difficulties: await twoDifficulties(),
  durationMin: 60,
  language: 'python',
  ...over,
});

async function start(c: Client) {
  const res = await c.post('/api/assessments', await request());
  expect(res.status, res.text).toBe(200);
  return Assessment.parse(res.json);
}

async function accept(padId: string, userId: string, slug: string, createdAt: Date) {
  await h.api.ctx.db.insert(runs).values({
    padId,
    userId,
    problemSlug: slug,
    mode: 'submit',
    language: 'python',
    source: 'pass',
    status: 'finished',
    verdict: 'accepted',
    deadlineAt: createdAt,
    createdAt,
    finishedAt: createdAt,
  });
}

describe('mock assessments', () => {
  it('starts every problem as a solo pad with the server’s one start and length', async () => {
    const { c } = await user('Ann');
    const a = await start(c);
    expect(a.status).toBe('active');
    expect(new Set(a.problems.map((p) => p.slug)).size).toBe(2);
    expect(Date.parse(a.deadline) - Date.parse(a.startedAt)).toBe(3_600_000);
    for (const p of a.problems) {
      const detail = PadDetail.parse((await c.get(`/api/pads/${p.padId}`)).json);
      expect(detail.pad).toMatchObject({
        startedAt: a.startedAt,
        durationMin: 60,
        kind: 'practice',
        interviewId: null,
      });
      expect(detail.pad.interviewer.enabled).toBe(false);
      expect(detail.assessment?.problems.map((x) => x.padId)).toEqual(
        a.problems.map((x) => x.padId),
      );
    }
    const list = AssessmentSummary.array().parse((await c.get('/api/assessments')).json);
    expect(list.map((x) => x.id)).toEqual([a.id]);
  });

  it('is its owner’s alone, also when someone was invited to one of the pads', async () => {
    const owner = await user('Bea');
    const other = await user('Cal');
    const a = await start(owner.c);
    const padId = a.problems[0]?.padId ?? '';
    const pad = (await owner.c.get(`/api/pads/${padId}`)).json.pad;
    expect((await other.c.post('/api/pads/join', { shareToken: pad.shareToken })).status).toBe(200);
    expect((await other.c.get(`/api/pads/${padId}`)).json.assessment).toBeNull();
    for (const res of [
      await other.c.get(`/api/assessments/${a.id}`),
      await other.c.post(`/api/assessments/${a.id}/end`),
      await other.c.get('/api/assessments/nonsense'),
    ])
      expect(res.status, res.text).toBe(404);
    expect((await other.c.get('/api/assessments')).json).toEqual([]);
    expect((await new Client(h.base, '198.51.101.250').get('/api/assessments')).status).toBe(401);
    expect((await owner.c.get(`/api/assessments/${a.id}`)).json.status).toBe('active');
  });

  it('gives no one more time: neither clock control moves the shared deadline', async () => {
    const { c } = await user('Ida');
    const a = await start(c);
    for (const p of a.problems) {
      for (const change of [{ action: 'extend', minutes: 15 }, { action: 'restart' }])
        expect((await c.post(`/api/pads/${p.padId}/host/clock`, change)).status).toBe(403);
      expect((await c.post(`/api/pads/${p.padId}/clock`, { minutes: 10 })).status).toBe(409);
    }
    expect((await c.get(`/api/assessments/${a.id}`)).json.deadline).toBe(a.deadline);
  });

  it('refuses the interviewer, and an ended pad stays ended', async () => {
    const { c } = await user('Dee');
    const a = await start(c);
    const padId = a.problems[0]?.padId ?? '';
    const on = await c.patch(`/api/pads/${padId}`, { interviewer: { enabled: true } });
    expect([on.status, on.json.error?.code ?? on.json.code]).toEqual([409, 'in_assessment']);
    await c.post(`/api/pads/${padId}/end`);
    expect((await c.get(`/api/assessments/${a.id}`)).json.status).toBe('active');
    const done = Assessment.parse((await c.post(`/api/assessments/${a.id}/end`)).json);
    expect(done.status).toBe('ended');
    expect(done.problems.map((p) => p.status)).toEqual(['ended', 'ended']);
    expect((await c.post(`/api/assessments/${a.id}/end`)).status).toBe(200);
    expect((await c.patch(`/api/pads/${padId}`, { language: 'cpp' })).status).toBe(409);
  });

  it('counts every problem against the limit on new pads', async () => {
    const { c } = await user('Eve');
    h.api.ctx.config.limits.padCreate.userBurst = { limit: 3, windowSec: 60 };
    await start(c);
    const again = await c.post('/api/assessments', await request());
    expect(again.status).toBe(429);
    expect((await c.get('/api/assessments')).json).toHaveLength(1);
  });

  it('creates nothing when there are too few problems', async () => {
    const { c } = await user('Fay');
    await h.api.ctx.db.update(problems).set({ companies: [] });
    const res = await c.post('/api/assessments', await request({ reportedOnly: true }));
    expect(res.status, res.text).toBe(409);
    expect((await c.get('/api/pads')).json).toEqual([]);
  });

  it('tells solved in time from solved late, and written from never opened', async () => {
    const { c, id } = await user('Gus');
    const a = await start(c);
    const [one, two] = a.problems;
    if (!one || !two) throw new Error('two problems');
    const outcomes = async () =>
      Assessment.parse((await c.get(`/api/assessments/${a.id}`)).json).problems.map(
        (p) => p.outcome,
      );
    const write = (seq: number) =>
      h.api.ctx.db
        .insert(padUpdates)
        .values({ padId: one.padId, seq, update: new Uint8Array([0, 0]) });
    await write(1);
    expect(await outcomes()).toEqual(['untouched', 'untouched']);
    await write(2);
    expect(await outcomes()).toEqual(['attempted', 'untouched']);
    const fromDeadline = (ms: number) => new Date(Date.parse(a.deadline) + ms);
    await accept(one.padId, id, one.slug, fromDeadline(1000));
    await accept(two.padId, id, two.slug, fromDeadline(-1000));
    expect(await outcomes()).toEqual(['late', 'solved']);
    await accept(one.padId, id, one.slug, fromDeadline(-2000));
    expect(await outcomes()).toEqual(['solved', 'solved']);
  });

  it('goes with its last pad', async () => {
    const { c } = await user('Hal');
    const a = await start(c);
    const [one, two] = a.problems.map((p) => p.padId);
    await c.del(`/api/pads/${one}`);
    expect((await c.get(`/api/assessments/${a.id}`)).json.problems).toHaveLength(1);
    await c.del(`/api/pads/${two}`);
    expect((await c.get(`/api/assessments/${a.id}`)).status).toBe(404);
    expect(await h.api.ctx.db.select().from(pads).where(eq(pads.assessmentId, a.id))).toEqual([]);
  });
});

describe('drawing the problems', () => {
  const pool = [
    { slug: 'a', difficulty: 'easy' as const },
    { slug: 'b', difficulty: 'easy' as const },
    { slug: 'c', difficulty: 'medium' as const },
  ];
  it('never draws one twice, and a solved one only when it must', () => {
    for (let i = 0; i < 20; i++) {
      expect(drawProblems(pool, ['easy', 'medium'], new Set(['a']))?.[0]?.slug).toBe('b');
      const both = drawProblems(pool, ['easy', 'easy'], new Set(['a']));
      expect(both?.map((p) => p.slug)).toEqual(['b', 'a']);
    }
    expect(drawProblems(pool, ['medium', 'medium'], new Set())).toBeNull();
  });
});

describe('time spent', () => {
  const at = (sec: number) => new Date(1_000_000 + sec * 1000);
  const act = (padId: string, sec: number, opened = false) => ({ padId, at: at(sec), opened });
  it('goes to the pad worked on, and never past the deadline', () => {
    const times = assessmentTimes(
      [act('a', 5, true), act('b', 100, true), act('a', 60), act('b', 150), act('a', 5000)],
      at(0),
      at(600),
    );
    expect(Object.fromEntries(times)).toEqual({ a: 100 + 450, b: 50 });
    expect(assessmentTimes([], at(0), at(600)).size).toBe(0);
  });
});
