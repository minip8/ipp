import { randomUUID } from 'node:crypto';
import { type Mark, type MarkKind, Marks } from '@ipp/contracts';
import { pads, userMarks } from '@ipp/db';
import { eq } from '@ipp/db/orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  Client,
  EventSocket,
  flushRedis,
  type Harness,
  startApi,
  testConfig,
} from './helpers/harness';
import { RealInterviewerRig, requestText } from './helpers/real-interviewer';

const NOTE = 'CANARY-NOTE forgot the empty case';

let h: Harness;
let rig: RealInterviewerRig;
let ip = 0;
beforeAll(async () => {
  await flushRedis();
  rig = new RealInterviewerRig(testConfig());
  h = await startApi({ interviewerFactory: rig.factory });
});
afterAll(async () => h?.stop());

const client = () => new Client(h.base, `198.51.101.${++ip}`);
async function person(name: string) {
  const c = client();
  const { id } = await c.signUp(name);
  return { c, id };
}
async function marksOf(c: Client, kind: MarkKind = 'problem') {
  const res = await c.get(`/api/marks?kind=${kind}`);
  expect(res.status, res.text).toBe(200);
  return Marks.parse(res.json);
}
const put = (c: Client, id: string, body: object, kind: MarkKind = 'problem') =>
  c.put(`/api/marks/${kind}/${id}`, body);
async function mark(c: Client, id: string, body: object, kind: MarkKind = 'problem') {
  const res = await put(c, id, body, kind);
  expect(res.status, res.text).toBe(200);
  return res.json as Mark;
}
async function create(c: Client, body: object) {
  const res = await c.post('/api/pads', { language: 'python', ...body });
  expect(res.status, res.text).toBe(200);
  return res.json as { id: string; shareToken: string };
}

describe('stars and notes', () => {
  it('changes the star and the note apart, and keeps no row without either', async () => {
    const { c, id } = await person('Mina');
    expect(await mark(c, 'two-sum', { note: NOTE })).toEqual({
      id: 'two-sum',
      starred: false,
      note: NOTE,
    });
    await Promise.all([
      mark(c, 'two-sum', { starred: true }),
      mark(c, 'two-sum', { note: 'second' }),
    ]);
    // The same id as another kind of thing is another mark.
    await mark(c, 'tq-single', { starred: true }, 'question');
    expect((await marksOf(c)).marks).toEqual([{ id: 'two-sum', starred: true, note: 'second' }]);
    expect((await marksOf(c, 'question')).marks).toEqual([
      { id: 'tq-single', starred: true, note: '' },
    ]);
    await mark(c, 'two-sum', { note: ' \n' });
    await mark(c, 'two-sum', { starred: false });
    const rows = await h.api.ctx.db.select().from(userMarks).where(eq(userMarks.userId, id));
    expect(rows.map((r) => r.itemId)).toEqual(['tq-single']);
  });

  it('refuses what is not in the content, too long or empty', async () => {
    const { c } = await person('Nico');
    expect((await put(c, 'no-such-problem', { starred: true })).status).toBe(404);
    expect((await put(c, 'two-sum', { starred: true }, 'question')).status).toBe(404);
    expect((await put(c, 'two-sum', { note: 'x'.repeat(2001) })).status).toBe(400);
    expect((await put(c, 'two-sum', {})).status).toBe(400);
  });

  it('gives them to no other account, no guest and no host, and deletes them with the account', async () => {
    const { c, id } = await person('Owner');
    await mark(c, 'two-sum', { note: NOTE, starred: true });
    const host = await person('Host');
    const room = await create(host.c, { kind: 'room', problemSlug: 'two-sum' });
    expect((await c.post('/api/pads/join', { shareToken: room.shareToken })).status).toBe(200);
    const guest = client();
    await guest.post('/api/pads/join-guest', { shareToken: room.shareToken, name: 'Guest' });
    expect((await guest.get('/api/marks?kind=problem')).status).toBe(403);
    expect((await put(guest, 'two-sum', { starred: true })).status).toBe(403);
    expect((await client().get('/api/marks?kind=problem')).status).toBe(401);
    // The host is not the one being interviewed, so their own notes stay open to them.
    expect(await marksOf(host.c)).toEqual({ marks: [], notesHidden: [] });
    for (const path of [
      `/api/pads/${room.id}`,
      `/api/pads/${room.id}/host`,
      '/api/problems/two-sum',
    ])
      expect((await host.c.get(path)).text, path).not.toContain('CANARY');

    const gone = await c.post('/api/account/delete', {
      confirm: 'delete my account',
      password: 'correct horse battery',
    });
    expect(gone.status, gone.text).toBe(200);
    const rows = await h.api.ctx.db.select().from(userMarks).where(eq(userMarks.userId, id));
    expect(rows).toEqual([]);
  });
});

describe('notes during an interview', () => {
  const hiddenOn = async (c: Client) => {
    const { marks, notesHidden } = await marksOf(c);
    const refused = await put(c, 'two-sum', { note: 'overwritten' });
    expect(refused.status, refused.text).toBe(409);
    expect(marks.map((m) => [m.id, m.note]).sort()).toEqual([
      ['lru-cache', 'other'],
      ['two-sum', ''],
    ]);
    expect(notesHidden).toEqual(['two-sum']);
    expect((await mark(c, 'two-sum', { starred: true })).note).toBe('');
  };
  const shownTo = async (c: Client) => {
    const { marks, notesHidden } = await marksOf(c);
    expect(marks.find((m) => m.id === 'two-sum')?.note).toBe(NOTE);
    expect(notesHidden).toEqual([]);
  };

  it('are hidden from the user on that problem, never reach the AI, and come back at the end', async () => {
    const { c } = await person('Priya');
    const apiKey = `sk-ant-api03-good-${randomUUID()}`;
    await c.saveKey(apiKey);
    await mark(c, 'two-sum', { note: NOTE });
    await mark(c, 'lru-cache', { note: 'other' });

    const solo = await create(c, { problemSlug: 'two-sum', interviewer: { enabled: false } });
    await shownTo(c);
    await c.post(`/api/pads/${solo.id}/end`);

    const pad = await create(c, { problemSlug: 'two-sum', interviewer: { enabled: true } });
    await hiddenOn(c);
    const model = rig.model(apiKey);
    const greeted = model.next('coding:greeting', 0);
    const events = await EventSocket.open(
      `${h.wsBase}/ws/pads/${pad.id}?ticket=${await c.ticket(pad.id)}`,
    );
    await greeted;
    await rig.idle(pad.id);
    const before = model.calls.length;
    events.send({ type: 'chat.send', text: 'What did I note on this one?', via: 'text' });
    await expect.poll(() => model.calls.length, { timeout: 10_000 }).toBeGreaterThan(before);
    await rig.idle(pad.id);
    events.close();
    for (const call of model.calls) expect(requestText(call.req)).not.toContain('CANARY');

    await c.post(`/api/pads/${pad.id}/end`);
    await shownTo(c);
  });

  it('are hidden from a room’s candidate, but not for good when the host never ends it', async () => {
    const { c } = await person('Cass');
    await mark(c, 'two-sum', { note: NOTE });
    await mark(c, 'lru-cache', { note: 'other' });
    const host = await person('Hal');
    const room = await create(host.c, { kind: 'room', problemSlug: 'two-sum' });
    await c.post('/api/pads/join', { shareToken: room.shareToken });
    await hiddenOn(c);
    await h.api.ctx.db
      .update(pads)
      .set({ startedAt: new Date(Date.now() - 9 * 3_600_000) })
      .where(eq(pads.id, room.id));
    await shownTo(c);
  });

  it('on quiz questions are hidden from the candidate of a quant room', async () => {
    const { c } = await person('Quinn');
    await mark(c, 'tq-single', { note: NOTE }, 'question');
    const host = await person('Hugo');
    const room = await create(host.c, { kind: 'room', format: 'quant' });
    await c.post('/api/pads/join', { shareToken: room.shareToken });
    expect(await marksOf(c, 'question')).toEqual({
      marks: [{ id: 'tq-single', starred: false, note: '' }],
      notesHidden: true,
    });
    expect((await put(c, 'tq-single', { note: 'x' }, 'question')).status).toBe(409);
    await host.c.post(`/api/pads/${room.id}/end`);
    expect((await marksOf(c, 'question')).marks[0]?.note).toBe(NOTE);
  });
});
