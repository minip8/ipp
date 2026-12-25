import {
  HISTORY_PAGE_SIZE,
  historyRowKey,
  Interview,
  InterviewHistoryPage,
  InterviewOverview,
  type InterviewStage,
  PADS_LIST_MAX,
  PadSummary,
  type ReportAssessment,
} from '@ipp/contracts';
import { interviews, padMembers, pads, reports } from '@ipp/db';
import { eq } from '@ipp/db/orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { Client, FakeInterviewer, flushRedis, type Harness, startApi } from './helpers/harness';

let h: Harness;
const db = () => h.api.ctx.db;

beforeAll(async () => {
  await flushRedis();
  h = await startApi({ fake: new FakeInterviewer() });
});
afterAll(() => h?.stop());

let seq = 0;
async function account(name: string) {
  const c = new Client(h.base, `100.67.0.${++seq}`);
  const { id } = await c.signUp(name);
  return Object.assign(c, { userId: id });
}

const coding: InterviewStage = { kind: 'coding', language: 'python', durationMin: 30 };
const day = (n: number) => new Date(Date.UTC(2026, 0, 1) + n * 86_400_000);

async function addPads(ownerId: string, rows: Partial<typeof pads.$inferInsert>[]) {
  const made = await db()
    .insert(pads)
    .values(
      rows.map((r) => ({
        ownerId,
        title: 'Two Sum',
        language: 'python' as const,
        status: 'ended' as const,
        interviewer: {
          enabled: true,
          style: 'neutral' as const,
          proactivity: 'normal' as const,
          voice: false,
        },
        shareToken: `history-${++seq}`,
        ...r,
      })),
    )
    .returning();
  await db()
    .insert(padMembers)
    .values(made.map((p) => ({ padId: p.id, userId: ownerId, role: 'owner' as const })));
  return made;
}

async function addInterviews(ownerId: string, rows: Partial<typeof interviews.$inferInsert>[]) {
  return db()
    .insert(interviews)
    .values(
      rows.map((r) => ({
        ownerId,
        title: 'Loop',
        track: 'software' as const,
        stages: [coding, coding],
        interviewer: { style: 'neutral' as const, proactivity: 'normal' as const, voice: false },
        status: 'ended' as const,
        ...r,
      })),
    )
    .returning();
}

const assessment = (
  recommendation: ReportAssessment['recommendation'],
  evidence = 'EVIDENCE',
): ReportAssessment => ({
  recommendation,
  summary: 'SUMMARY',
  scores: [{ dimension: 'communication', score: 2, evidence }],
  strengths: [],
  improvements: [],
});
const stats = {
  durationSec: 1,
  runs: 0,
  submissions: 0,
  accepted: false,
  candidateMessages: 0,
  interviewerMessages: 0,
};
const addReport = (padId: string, a: ReportAssessment | null) =>
  db()
    .insert(reports)
    .values({ padId, status: a ? 'ready' : 'pending', stats, assessment: a });

async function overview(c: Client, track = 'software') {
  const res = await c.get(`/api/interviews/overview?track=${track}`);
  expect(res.status, res.text).toBe(200);
  return InterviewOverview.parse(res.json);
}
async function history(c: Client, query = '') {
  const res = await c.get(`/api/interviews/history?track=software${query}`);
  expect(res.status, res.text).toBe(200);
  return InterviewHistoryPage.parse(res.json);
}

describe('a long history', () => {
  it('is paged whole, without a repeat, also past a row deleted on the way', async () => {
    const c = await account('Long');
    // Several in the same millisecond, so that the order between them has to hold too.
    const loops = await addInterviews(
      c.userId,
      Array.from({ length: 40 }, (_, i) => ({ startedAt: day(Math.floor(i / 4)) })),
    );
    const own = await addPads(
      c.userId,
      Array.from({ length: 30 }, (_, i) => ({ startedAt: day(Math.floor(i / 4)) })),
    );
    const seen: string[] = [];
    const first = await history(c);
    seen.push(...first.rows.map(historyRowKey));
    expect(first).toMatchObject({ total: 70 });
    expect(first.rows).toHaveLength(HISTORY_PAGE_SIZE);
    const last = first.rows.at(-1);
    if (last?.kind === 'pad') await db().delete(pads).where(eq(pads.id, last.pad.id));
    else if (last) await db().delete(interviews).where(eq(interviews.id, last.interview.id));
    for (let next = first.next; next; ) {
      const page = await history(c, `&cursor=${next}`);
      seen.push(...page.rows.map(historyRowKey));
      next = page.next;
    }
    expect(seen).toHaveLength(70);
    expect(new Set(seen)).toEqual(
      new Set([...loops.map((x) => `iv:${x.id}`), ...own.map((p) => `pad:${p.id}`)]),
    );
    expect((await overview(c)).finished).toBe(69);
  });

  it('holds still while a room under way has its clock started again, and then has it once', async () => {
    const c = await account('Clock');
    await addPads(
      c.userId,
      Array.from({ length: 30 }, (_, i) => ({ startedAt: day(10 + i) })),
    );
    const [room] = await addPads(c.userId, [{ kind: 'room', status: 'active', startedAt: day(0) }]);
    const restart = (at: Date) =>
      db()
        .update(pads)
        .set({ startedAt: at })
        .where(eq(pads.id, room?.id ?? ''));
    const key = `pad:${room?.id}`;
    const walk = async (between?: () => Promise<unknown>) => {
      const first = await history(c);
      await between?.();
      const second = await history(c, `&cursor=${first.next}`);
      expect(second.next).toBeNull();
      return [...first.rows, ...second.rows].map(historyRowKey);
    };
    // From below the cursor to above it, and back.
    for (const at of [day(99), day(0)]) {
      const keys = await walk(() => restart(at));
      expect(keys).toHaveLength(30);
      expect(new Set(keys).size).toBe(30);
      expect((await overview(c)).active.map(historyRowKey)).toEqual([key]);
    }
    await restart(day(20));
    await db()
      .update(pads)
      .set({ status: 'ended', endedAt: day(21) })
      .where(eq(pads.id, room?.id ?? ''));
    const keys = await walk();
    expect(keys).toHaveLength(31);
    expect(keys.filter((k) => k === key)).toHaveLength(1);
  });

  it('never drops what is under way, in the new lists or in those for earlier builds', async () => {
    const c = await account('Buried');
    const [open] = await addInterviews(c.userId, [{ status: 'active', startedAt: day(0) }]);
    const [pad] = await addPads(c.userId, [{ status: 'active', startedAt: day(0) }]);
    await addInterviews(
      c.userId,
      Array.from({ length: 110 }, (_, i) => ({ startedAt: day(1 + i) })),
    );
    await addPads(
      c.userId,
      Array.from({ length: PADS_LIST_MAX + 10 }, (_, i) => ({ startedAt: day(1 + i) })),
    );
    const o = await overview(c);
    expect(o.active.map(historyRowKey).toSorted()).toEqual(
      [`iv:${open?.id}`, `pad:${pad?.id}`].toSorted(),
    );
    expect(o.finished).toBe(110 + PADS_LIST_MAX + 10);

    const oldPads = z.array(PadSummary).parse((await c.get('/api/pads')).json);
    expect(oldPads.at(-1)?.id).toBe(pad?.id);
    expect(oldPads).toHaveLength(PADS_LIST_MAX + 1);
    const oldInterviews = z.array(Interview).parse((await c.get('/api/interviews')).json);
    expect(oldInterviews.at(-1)?.id).toBe(open?.id);
    expect(oldInterviews).toHaveLength(101);
  });

  it('keeps solo pads out of the interviews, and out of their limit', async () => {
    const c = await account('Solo');
    const off = {
      enabled: false,
      style: 'neutral' as const,
      proactivity: 'normal' as const,
      voice: false,
    };
    const [solo] = await addPads(c.userId, [{ interviewer: off, startedAt: day(0) }]);
    await addPads(
      c.userId,
      Array.from({ length: PADS_LIST_MAX }, (_, i) => ({ startedAt: day(1 + i) })),
    );
    const listed = z.array(PadSummary).parse((await c.get('/api/pads')).json);
    expect(listed.filter((p) => p.solo).map((p) => p.id)).toEqual([solo?.id]);
    expect((await overview(c)).finished).toBe(PADS_LIST_MAX);
  });
});

describe('who sees what', () => {
  it('is the user’s own history alone, for accounts', async () => {
    const [a, b] = [await account('Mine'), await account('Other')];
    await addInterviews(a.userId, [{ startedAt: day(1) }]);
    expect((await history(b)).total).toBe(0);
    expect((await overview(b)).finished).toBe(0);
    const nobody = new Client(h.base, '100.67.1.1');
    for (const path of ['overview', 'history'])
      expect((await nobody.get(`/api/interviews/${path}?track=software`)).status).toBe(401);
  });

  it('never gives a room’s report in a row or in the scores, to its candidate or its host', async () => {
    const [host, candidate] = [await account('Host'), await account('Candidate')];
    const [room, practice] = await addPads(host.userId, [
      { kind: 'room', startedAt: day(2) },
      { startedAt: day(1) },
    ]);
    if (!room || !practice) throw new Error('no pads');
    for (const p of [room, practice]) {
      await addReport(p.id, assessment('no_hire'));
      await db()
        .insert(padMembers)
        .values({ padId: p.id, userId: candidate.userId, role: 'collaborator' });
    }
    const seen = await history(candidate);
    expect(seen.total).toBe(2);
    expect(JSON.stringify(seen)).not.toMatch(/no_hire|EVIDENCE|SUMMARY/);
    expect(seen.scores).toEqual([]);
    // Nor may a filter tell.
    expect((await history(candidate, '&outcome=no_hire')).total).toBe(0);

    const own = await history(host);
    expect(own.rows.map((r) => r.kind === 'pad' && r.result)).toEqual([
      null,
      { report: 'ready', recommendation: 'no_hire' },
    ]);
    expect(own.scores?.map((s) => s.padId)).toEqual([practice.id]);
    expect(JSON.stringify(own)).not.toMatch(/EVIDENCE|SUMMARY/);
  });
});

describe('filters', () => {
  it('count what they match, over every page', async () => {
    const c = await account('Filters');
    const loops = await addInterviews(c.userId, [
      { title: 'Graph loop', startedAt: day(3) },
      { title: 'One round', stages: [coding], startedAt: day(2) },
    ]);
    const stagePads = await addPads(c.userId, [
      { interviewId: loops[0]?.id, stageIndex: 0, startedAt: day(3) },
      { interviewId: loops[1]?.id, stageIndex: 0, startedAt: day(2) },
    ]);
    await addPads(c.userId, [{ kind: 'room', title: 'Blank room', startedAt: day(1) }]);
    await addReport(stagePads[0]?.id ?? '', assessment('lean_hire'));
    await addReport(stagePads[1]?.id ?? '', null);
    const keys = async (query: string) => (await history(c, query)).rows.map(historyRowKey);
    const [staged, single] = loops.map((x) => `iv:${x.id}`);
    expect(await keys('&kind=staged')).toEqual([staged]);
    expect(await keys('&kind=coding')).toEqual([single]);
    expect(await keys('&outcome=hire')).toEqual([staged]);
    expect(await keys('&outcome=no_hire')).toEqual([]);
    expect(await keys('&q=loop%20GRAPH')).toEqual([staged]);
    expect(await keys('&kind=room&q=two')).toEqual([]);
    expect((await history(c, '&kind=room')).total).toBe(1);
  });

  it('refuses a cursor or a filter it does not know', async () => {
    const c = await account('Bad');
    for (const q of ['cursor=x', 'kind=x', 'outcome=x', `q=${'x'.repeat(200)}`])
      expect((await c.get(`/api/interviews/history?track=software&${q}`)).status).toBe(400);
    expect((await c.get('/api/interviews/history')).status).toBe(400);
  });
});
