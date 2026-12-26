import { HocuspocusProvider, HocuspocusProviderWebsocket } from '@hocuspocus/provider';
import { InviteInfo, PadDetail, RoomAccess, YDOC } from '@ipp/contracts';
import { pads, timelineEvents } from '@ipp/db';
import { eq } from '@ipp/db/orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import * as Y from 'yjs';
import { DEFAULT_LIMITS } from '../src/config';
import { padRoutes } from '../src/routes/pads';
import {
  Client,
  EventSocket,
  FakeInterviewer,
  flushRedis,
  type Harness,
  sleep,
  startApi,
  until,
} from './helpers/harness';

let h: Harness;
let ipCounter = 0;
const newClient = () => new Client(h.base, `198.51.100.${++ipCounter}`);

beforeAll(async () => {
  await flushRedis();
  h = await startApi({ fake: new FakeInterviewer() });
});
afterAll(async () => h?.stop());
beforeEach(() => {
  h.api.ctx.config.limits = structuredClone(DEFAULT_LIMITS);
});

async function account(name: string) {
  const c = newClient();
  return { c, id: (await c.signUp(name)).id };
}

async function guest(token: string, name: string) {
  const c = newClient();
  const res = await c.post('/api/pads/join-guest', { shareToken: token, name });
  expect(res.status).toBe(200);
  return c;
}

const newRoom = async (host: Client, body: Record<string, unknown> = { problemSlug: 'two-sum' }) =>
  (await host.post('/api/pads', { kind: 'room', language: 'python', ...body })).json;

const observerLink = async (host: Client, padId: string) => {
  const { pad } = RoomAccess.parse((await host.post(`/api/pads/${padId}/host/observers`)).json);
  return pad.observerToken as string;
};

const detail = async (c: Client, padId: string) =>
  PadDetail.parse((await c.get(`/api/pads/${padId}`)).json);

const events = async (c: Client, padId: string) =>
  EventSocket.open(`${h.wsBase}/ws/pads/${padId}?ticket=${await c.ticket(padId)}`);

async function openDoc(c: Client, padId: string) {
  const doc = new Y.Doc();
  const socket = new HocuspocusProviderWebsocket({
    url: `${h.wsBase}/collab`,
    WebSocketPolyfill: WebSocket,
  });
  const provider = new HocuspocusProvider({
    websocketProvider: socket,
    name: YDOC.name(padId),
    document: doc,
    token: () => c.ticket(padId),
  });
  provider.attach();
  await new Promise<void>((resolve) => provider.on('synced', () => resolve()));
  return {
    doc,
    close() {
      provider.destroy();
      socket.destroy();
    },
  };
}

describe('what only the host may do', () => {
  /** Routes of the host that are not under `/host`. */
  const ELSEWHERE = [
    ['POST', '/pads/:id/problem'],
    ['POST', '/pads/:id/review'],
    ['POST', '/pads/:id/clock'],
    ['POST', '/pads/:id/end'],
    ['GET', '/pads/:id/report'],
    ['POST', '/pads/:id/report/assessment'],
    ['GET', '/pads/:id/playback'],
  ];

  it.each(['coding', 'quant'])('every route refuses the others (%s)', async (format) => {
    const { c: host } = await account('Hana');
    const pad = await newRoom(host, format === 'quant' ? { format } : undefined);
    const observer = await account('Olga');
    await observer.c.post('/api/pads/join', { shareToken: await observerLink(host, pad.id) });
    const candidate = await account('Cleo');
    await candidate.c.post('/api/pads/join', { shareToken: pad.shareToken });
    const stranger = await account('Sven');
    const routes = [
      ...padRoutes(h.api.ctx)
        .routes.filter((r) => r.path.startsWith('/pads/:id/host'))
        .map((r) => [r.method, r.path]),
      ...ELSEWHERE,
    ] as [string, string][];
    expect(routes.length).toBeGreaterThan(20);
    for (const [method, path] of routes) {
      const url = `/api${path.replace(':id', pad.id).replace(':userId', candidate.id)}`;
      const body = method === 'GET' ? undefined : { minutes: 10, text: 'x', notes: 'x' };
      const got = [];
      for (const { c } of [candidate, observer, stranger])
        got.push((await c.req(method, url, body)).status);
      expect([method, path, ...got]).toEqual([method, path, 403, 403, 404]);
    }
    for (const { c } of [candidate, observer]) {
      const renamed = await c.patch(`/api/pads/${pad.id}`, { title: 'Mine' });
      expect(renamed.status).toBe(403);
    }
  });
});

describe('an observer', () => {
  it('reads and chats, and is never taken for the candidate', async () => {
    const { c: host } = await account('Hana');
    const pad = await newRoom(host);
    await host.put(`/api/pads/${pad.id}/host/notes`, { notes: 'PRIVATE-NOTE' });
    const token = await observerLink(host, pad.id);
    const seen = InviteInfo.parse((await host.get(`/api/pads/invite/${token}`)).json);
    expect(seen.observer).toBe(true);

    const observer = await account('Olga');
    await observer.c.post('/api/pads/join', { shareToken: token });
    // The clock waits for a candidate.
    expect((await detail(host, pad.id)).pad.clockWaiting).toBe(true);
    const candidate = await guest(pad.shareToken, 'Casey');
    expect((await detail(host, pad.id)).pad.clockWaiting).toBe(false);

    const own = await observer.c.get(`/api/pads/${pad.id}`);
    expect(PadDetail.parse(own.json)).toMatchObject({ role: 'collaborator', observer: true });
    for (const secret of ['PRIVATE-NOTE', token, pad.shareToken])
      expect(own.text).not.toContain(secret);
    expect((await detail(candidate, pad.id)).members).toContainEqual(
      expect.objectContaining({ userId: observer.id, observer: true }),
    );

    const os = await events(observer.c, pad.id);
    const cs = await events(candidate, pad.id);
    for (const s of [os, cs])
      s.send({ type: 'telemetry', kind: 'paste', chars: s === os ? 666 : 7 });
    os.send({ type: 'language', language: 'cpp' });
    expect((await os.waitFor('error')).code).toBe('observer');
    os.send({ type: 'chat.send', text: 'Watching along' });
    const { message } = await cs.waitFor('message.created');
    expect(message).toMatchObject({ observer: true, role: 'interviewer', userId: observer.id });
    const pastes = () =>
      h.api.ctx.db
        .select({ event: timelineEvents.event })
        .from(timelineEvents)
        .where(eq(timelineEvents.padId, pad.id))
        .then((rows) => rows.flatMap((r) => (r.event.type === 'paste' ? [r.event.chars] : [])));
    await until(async () => (await pastes()).length > 0);
    expect(await pastes()).toEqual([7]);

    const run = { mode: 'file', language: 'python', source: 'print(1)', stdin: '' };
    const refused = [
      await observer.c.post(`/api/pads/${pad.id}/runs`, run),
      await observer.c.patch(`/api/pads/${pad.id}`, { language: 'cpp' }),
    ];
    const started = await candidate.post(`/api/pads/${pad.id}/runs`, run);
    refused.push(await observer.c.post(`/api/runs/${started.json.id}/cancel`));
    expect(refused.map((r) => [r.status, r.json.error.code])).toEqual(
      Array(3).fill([403, 'observer']),
    );
    expect((await detail(host, pad.id)).pad.language).toBe('python');

    await host.post(`/api/pads/${pad.id}/end`);
    await host.put(`/api/pads/${pad.id}/host/feedback`, { text: 'FOR-CASEY' });
    await cs.waitFor('pad.feedback');
    expect((await detail(candidate, pad.id)).feedback?.text).toBe('FOR-CASEY');
    expect((await detail(observer.c, pad.id)).feedback).toBeNull();
    await sleep(100);
    expect(os.raw.join()).not.toContain('FOR-CASEY');
    const report = (await host.get(`/api/pads/${pad.id}/report`)).json;
    expect(report.stats).toMatchObject({ candidateMessages: 0, interviewerMessages: 0 });
    const [listed] = (await observer.c.get('/api/pads')).json;
    expect(listed).toMatchObject({ role: 'collaborator', observer: true });
    expect((await host.get('/api/pads')).json[0].people).toEqual(['Casey']);
    os.close();
    cs.close();
  });

  it('cannot write in the shared document', async () => {
    const { c: host } = await account('Hana');
    const pad = await newRoom(host);
    const observer = await guest(await observerLink(host, pad.id), 'Olga');
    const candidate = await guest(pad.shareToken, 'Casey');
    const [from, to] = [await openDoc(observer, pad.id), await openDoc(candidate, pad.id)];
    from.doc.getText(YDOC.notes).insert(0, 'OBSERVER-WROTE');
    const back = await openDoc(host, pad.id);
    to.doc.getText(YDOC.notes).insert(0, 'candidate wrote');
    await until(async () => back.doc.getText(YDOC.notes).toString().includes('candidate wrote'));
    await sleep(200);
    expect(back.doc.getText(YDOC.notes).toString()).toBe('candidate wrote');
    for (const d of [from, to, back]) d.close();
  });

  it('is let in by a link of their own, which only the host has and a removal replaces', async () => {
    const { c: host } = await account('Hana');
    const pad = await newRoom(host);
    const token = await observerLink(host, pad.id);
    expect(await observerLink(host, pad.id)).toBe(token);
    const observer = await account('Olga');
    await observer.c.post('/api/pads/join', { shareToken: token });
    // The candidates' link does not make a candidate of someone who is in already.
    await observer.c.post('/api/pads/join', { shareToken: pad.shareToken });
    expect((await detail(observer.c, pad.id)).observer).toBe(true);
    const access = await host.del(`/api/pads/${pad.id}/host/members/${observer.id}`);
    const now = RoomAccess.parse(access.json).pad;
    expect([now.shareToken, now.observerToken]).not.toContain(null);
    for (const old of [token, pad.shareToken])
      expect((await observer.c.post('/api/pads/join', { shareToken: old })).status).toBe(404);
    expect((await observer.c.get(`/api/pads/${pad.id}`)).status).toBe(404);
  });
});

describe('taking turns', () => {
  async function interviewed() {
    const grace = await account('Grace');
    const casey = await account('Casey');
    const other = await account('Other');
    const observer = await account('Olga');
    const pad = await newRoom(grace.c);
    await observer.c.post('/api/pads/join', { shareToken: await observerLink(grace.c, pad.id) });
    for (const { c } of [casey, other])
      await c.post('/api/pads/join', { shareToken: pad.shareToken });
    return { grace, casey, other, observer, pad };
  }

  it('a candidate hosts the next room, and only the host before is asked in', async () => {
    const { grace, casey, other, observer, pad } = await interviewed();
    const follow = (c: Client, body = {}) =>
      c.post('/api/pads', {
        kind: 'room',
        language: 'python',
        blank: true,
        follows: pad.id,
        ...body,
      });
    expect((await follow(casey.c)).json.error.code).toBe('pad_active');
    await grace.c.post(`/api/pads/${pad.id}/end`);
    const stranger = await account('Sven');
    const refused = [];
    for (const { c } of [grace, observer, stranger]) refused.push((await follow(c)).status);
    expect(refused).toEqual([403, 403, 404]);
    expect((await follow(casey.c, { kind: 'practice' })).status).toBe(400);

    const sockets = [await events(grace.c, pad.id), await events(other.c, pad.id)] as const;
    const next = (await follow(casey.c, { blank: false, problemSlug: 'two-sum' })).json;
    const offer = { hostName: 'Casey', mine: false, shareToken: next.shareToken };
    expect((await sockets[0].waitFor('pad.next')).next).toEqual(offer);
    expect((await detail(grace.c, pad.id)).next).toEqual(offer);
    expect((await detail(casey.c, pad.id)).next).toEqual({ ...offer, mine: true });
    for (const { c } of [other, observer]) expect((await detail(c, pad.id)).next).toBeNull();
    expect(sockets[1].raw.join()).not.toContain(next.shareToken);
    for (const s of sockets) s.close();

    // Grace, who had every note of the room before, is now a candidate like any other.
    await casey.c.put(`/api/pads/${next.id}/host/notes`, { notes: 'CASEY-NOTES' });
    await grace.c.post('/api/pads/join', { shareToken: next.shareToken });
    const seen = await grace.c.get(`/api/pads/${next.id}`);
    expect(PadDetail.parse(seen.json).role).toBe('collaborator');
    expect(seen.text).not.toContain('CASEY-NOTES');
    expect((await grace.c.get(`/api/pads/${next.id}/host`)).status).toBe(403);
    expect((await casey.c.get(`/api/pads/${pad.id}/host`)).status).toBe(403);

    // Someone removed must not find the new link in the old room.
    await casey.c.del(`/api/pads/${next.id}/host/members/${grace.id}`);
    expect((await detail(grace.c, pad.id)).next).toBeNull();
  });

  it('is offered while the next room is open', async () => {
    const { grace, casey, pad } = await interviewed();
    await grace.c.post(`/api/pads/${pad.id}/end`);
    const next = await newRoom(casey.c, { format: 'quant', follows: pad.id });
    expect((await detail(grace.c, pad.id)).next?.shareToken).toBe(next.shareToken);
    await casey.c.post(`/api/pads/${next.id}/end`);
    expect((await detail(grace.c, pad.id)).next).toBeNull();
    await grace.c.del(`/api/pads/${pad.id}`);
    const [row] = await h.api.ctx.db
      .select({ follows: pads.followsId })
      .from(pads)
      .where(eq(pads.id, next.id));
    expect(row).toEqual({ follows: null });
  });
});
