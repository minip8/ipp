import { randomUUID } from 'node:crypto';
import { Progress } from '@ipp/contracts';
import {
  drillRuns,
  interviews,
  localRuns,
  minigameRuns,
  pads,
  quizAnswers,
  quizAttempts,
  quizStandaloneAnswers,
  runs,
} from '@ipp/db';
import { eq } from '@ipp/db/orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { progressCalendar } from '../src/progress/service';
import { Client, flushRedis, type Harness, startApi } from './helpers/harness';

let h: Harness;
let ip = 0;
beforeAll(async () => {
  await flushRedis();
  h = await startApi();
});
afterAll(async () => h?.stop());

const client = () => new Client(h.base, `198.51.102.${++ip}`);
async function person(name: string) {
  const c = client();
  const { id } = await c.signUp(name);
  return { c, id };
}
async function progress(c: Client, offsetMin = 0) {
  const res = await c.get(`/api/progress?offsetMin=${offsetMin}`);
  expect(res.status, res.text).toBe(200);
  return Progress.parse(res.json);
}
async function create(c: Client, body: object) {
  const res = await c.post('/api/pads', { language: 'python', ...body });
  expect(res.status, res.text).toBe(200);
  return res.json as { id: string; shareToken: string };
}
const accepted = (padId: string, userId: string, problemSlug: string, createdAt: Date) =>
  h.api.ctx.db.insert(runs).values({
    padId,
    userId,
    problemSlug,
    mode: 'submit',
    language: 'python',
    source: 'pass',
    status: 'finished',
    verdict: 'accepted',
    deadlineAt: createdAt,
    createdAt,
  });
const local = (userId: string, problemSlug: string, ranAt: Date) =>
  h.api.ctx.db.insert(localRuns).values({
    id: randomUUID(),
    userId,
    problemSlug,
    mode: 'submit',
    language: 'python',
    source: 'pass',
    verdict: 'accepted',
    passed: 1,
    total: 1,
    timeMs: 1,
    ranAt,
  });
const ANSWER = {
  response: { type: 'single' as const, choice: 'b' },
  score: 1,
  correct: true,
  gradedBy: 'auto' as const,
};
const GAME = { game: 'arithmetic-sprint' as const, mode: 'x', score: 7, result: {}, elapsedMs: 1 };

describe('progress', () => {
  it('begins its weeks on the caller’s Monday', () => {
    // A Sunday evening in UTC is Monday in Tokyo.
    const now = new Date('2026-12-27T20:00:00Z');
    expect(progressCalendar(now, 0)).toMatchObject({
      today: '2026-12-27',
      week: '2026-12-21',
      from: '2026-10-05',
    });
    expect(progressCalendar(now, 540)).toEqual({
      today: '2026-12-28',
      week: '2026-12-28',
      lastWeek: '2026-12-21',
      from: '2026-10-12',
      since: new Date('2026-10-11T15:00:00Z'),
    });
  });

  it('counts each thing once, by the caller’s day and week', async () => {
    const { c, id } = await person('Ada');
    const { db } = h.api.ctx;
    const offset = 540;
    const { today, week, lastWeek, since } = progressCalendar(new Date(), offset);
    // Just after midnight where the caller is, so the day before in UTC.
    const start = (day: string) => new Date(Date.parse(day) - offset * 60_000 + 60_000);
    const solo = await create(c, { problemSlug: 'two-sum', interviewer: { enabled: false } });
    await db
      .update(pads)
      .set({ startedAt: start(week) })
      .where(eq(pads.id, solo.id));
    // The same problem here and in the editor, on two days of last week and one of this.
    await accepted(solo.id, id, 'two-sum', start(week));
    await local(id, 'two-sum', start(week));
    await local(id, 'two-sum', start(lastWeek));
    await local(id, 'two-sum', new Date(start(lastWeek).getTime() + 86_400_000));
    await local(id, 'lru-cache', new Date(since.getTime() - 1000));
    // A staged interview and its stage are one interview.
    const [staged] = await db
      .insert(interviews)
      .values({
        ownerId: id,
        title: 'Loop',
        track: 'software',
        stages: [],
        interviewer: {} as never,
        startedAt: start(week),
      })
      .returning();
    const stage = await create(c, { problemSlug: 'lru-cache', interviewer: { enabled: true } });
    await db
      .update(pads)
      .set({ interviewId: staged?.id, stageIndex: 0, startedAt: start(week) })
      .where(eq(pads.id, stage.id));
    const [attempt] = await db
      .insert(quizAttempts)
      .values({
        userId: id,
        mode: 'practice',
        topics: ['test-topic'],
        questionIds: ['tq-single'],
        startedAt: start(week),
      })
      .returning();
    const answer = { questionId: 'tq-single', ...ANSWER, answeredAt: start(week) };
    await db.insert(quizAnswers).values({ attemptId: attempt?.id ?? '', ...answer });
    await db.insert(quizStandaloneAnswers).values({ userId: id, ...answer });
    await db.insert(minigameRuns).values({ userId: id, ...GAME, finishedAt: start(lastWeek) });

    const p = await progress(c, offset);
    expect(p.today).toBe(today);
    expect(p.week).toEqual({ solved: 1, questions: 2, interviews: 1, games: 0 });
    expect(p.lastWeek).toEqual({ solved: 1, questions: 0, interviews: 0, games: 1 });
    expect(p.days).toHaveLength(3);
    expect(p.days.at(-1)).toEqual({
      day: week,
      problems: 1,
      questions: 2,
      interviews: 1,
      games: 0,
    });
    // One row for the interview and none for its stage; a topic's answers of a day are one row.
    expect(p.recent.map((r) => r.type).sort()).toEqual(
      ['bank', 'editor', 'editor', 'editor', 'editor', 'game', 'interview', 'pad', 'quiz'].sort(),
    );
    expect((await c.get('/api/progress?offsetMin=9999')).status).toBe(400);
  });

  it('is of the caller alone: the two sides of a room see their own runs, and a guest nothing', async () => {
    const host = await person('Host');
    const cand = await person('Cand');
    const room = await create(host.c, { kind: 'room', problemSlug: 'two-sum' });
    await cand.c.post('/api/pads/join', { shareToken: room.shareToken });
    const guest = client();
    await guest.post('/api/pads/join-guest', { shareToken: room.shareToken, name: 'G' });
    expect((await guest.get('/api/progress')).status).toBe(403);
    await h.api.ctx.db
      .update(pads)
      .set({ clockWaiting: false, hostNotes: 'CANARY' })
      .where(eq(pads.id, room.id));
    await accepted(room.id, cand.id, 'two-sum', new Date());
    expect((await progress(cand.c)).week).toMatchObject({ solved: 1, interviews: 1 });
    expect((await progress(host.c)).week).toMatchObject({ solved: 0, interviews: 1 });
    expect((await cand.c.get('/api/progress')).text).not.toContain('CANARY');
  });

  it('stops at 20 rows, the newest of all kinds', async () => {
    const { c, id } = await person('Busy');
    const at = (min: number) => new Date(Date.now() - min * 60_000);
    await h.api.ctx.db.insert(drillRuns).values(
      Array.from({ length: 25 }, (_, i) => ({
        userId: id,
        durationSec: 60,
        level: 'standard' as never,
        categories: [],
        fullMix: true,
        byCategory: [],
        correct: i,
        wrong: 0,
        skipped: 0,
        score: i,
        elapsedMs: 1,
        finishedAt: at(2 * i),
      })),
    );
    await local(id, 'two-sum', at(1));
    const { recent } = await progress(c);
    expect(recent).toHaveLength(20);
    expect(recent.slice(0, 3).map((r) => r.type)).toEqual(['drill', 'editor', 'drill']);
  });
});
