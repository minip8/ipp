import { QuizHistoryPage } from '@ipp/contracts';
import { quizAttempts, quizTopics } from '@ipp/db';
import { arrayOverlaps, inArray } from '@ipp/db/orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, flushRedis, type Harness, startApi } from './helpers/harness';

let h: Harness;
const SOFT = 'qh-software';
const QUANT = 'qh-quant';
const BOTH = 'qh-both';

beforeAll(async () => {
  await flushRedis();
  h = await startApi();
  await h.api.ctx.db.insert(quizTopics).values([
    { slug: SOFT, title: 'S', description: 'd', track: 'fundamentals', position: 7 },
    { slug: QUANT, title: 'Q', description: 'd', track: 'quant', position: 8 },
    {
      slug: BOTH,
      title: 'B',
      description: 'd',
      track: 'fundamentals',
      also: ['quant'],
      position: 9,
    },
  ]);
});
afterAll(async () => {
  const db = h?.api.ctx.db;
  if (db) {
    await db.delete(quizAttempts).where(arrayOverlaps(quizAttempts.topics, [SOFT, QUANT, BOTH]));
    await db.delete(quizTopics).where(inArray(quizTopics.slug, [SOFT, QUANT, BOTH]));
  }
  await h?.stop();
});

async function user(name: string) {
  const c = new Client(h.base, `100.100.3.${Math.floor(Math.random() * 250)}`);
  const { id } = await c.signUp(name);
  return { c, id };
}
const history = async (c: Client, query: Record<string, string>) => {
  const res = await c.get(`/api/quiz/history?${new URLSearchParams(query)}`);
  expect(res.status, res.text).toBe(200);
  return QuizHistoryPage.parse(res.json);
};

describe('GET /api/quiz/history', () => {
  it('pages through every attempt once, however close in time, and counts them all', async () => {
    const { c, id: userId } = await user('Longhistory');
    // Bulk inserts share one `now()`, so the order within them rests on the id alone.
    const rows = (topic: string, n: number, status: 'active' | 'finished') =>
      Array.from({ length: n }, () => ({
        userId,
        mode: 'practice' as const,
        topics: [topic],
        questionIds: [],
        status,
      }));
    const { db } = h.api.ctx;
    await db.insert(quizAttempts).values(rows(SOFT, 45, 'finished'));
    await db.insert(quizAttempts).values(rows(QUANT, 4, 'finished'));
    await db.insert(quizAttempts).values(rows(BOTH, 2, 'active'));

    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const page: QuizHistoryPage = await history(c, {
        track: 'software',
        ...(cursor ? { cursor } : {}),
      });
      expect(page).toMatchObject({ matching: 47, inTrack: 47, all: 51 });
      seen.push(...page.items.map((a) => a.id));
      cursor = page.nextCursor;
    } while (cursor);
    expect(seen).toHaveLength(47);
    expect(new Set(seen).size).toBe(47);

    const unfinished = await history(c, { track: 'quant', status: 'active' });
    expect(unfinished).toMatchObject({ matching: 2, inTrack: 6, all: 51, nextCursor: null });
    expect(unfinished.items.every((a) => a.topics[0] === BOTH)).toBe(true);
    // A topic of the other track is not a way round the track.
    expect(await history(c, { track: 'quant', topic: SOFT })).toMatchObject({
      matching: 0,
      items: [],
    });
    expect(await history(c, { track: 'software', topic: SOFT })).toMatchObject({ matching: 45 });
  });

  it('is the user’s own, also with the cursor of another', async () => {
    const { c, id: userId } = await user('Owner');
    await h.api.ctx.db.insert(quizAttempts).values({
      userId,
      mode: 'exam',
      topics: [SOFT],
      questionIds: [],
    });
    const [mine] = (await history(c, { track: 'software' })).items;
    const { c: other } = await user('Other');
    const cursor = `2999-01-01T00:00:00.000001Z_${mine?.id}`;
    for (const q of [{}, { cursor }] as Record<string, string>[])
      expect(await history(other, { track: 'software', ...q })).toMatchObject({
        items: [],
        all: 0,
      });
    for (const bad of ['nope', `2999-01-01_${mine?.id}`, "2999-01-01T00:00:00Z_' or 1=1"])
      expect(
        (await c.get(`/api/quiz/history?track=software&cursor=${encodeURIComponent(bad)}`)).status,
      ).toBe(400);
    expect((await c.get('/api/quiz/history')).status).toBe(400);
  });
});
