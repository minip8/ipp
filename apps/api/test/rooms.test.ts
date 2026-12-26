import { HocuspocusProvider, HocuspocusProviderWebsocket } from '@hocuspocus/provider';
import {
  BLANK_SCAFFOLDS,
  HostView,
  InviteInfo,
  Pad,
  PadDetail,
  PadProblem,
  PadSummary,
  Playback,
  Report,
  RoomAccess,
  SolutionReview,
  YDOC,
} from '@ipp/contracts';
import { padMembers, pads, problems, reports, runs, timelineEvents, user } from '@ipp/db';
import { eq } from '@ipp/db/orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import * as Y from 'yjs';
import { DEFAULT_LIMITS } from '../src/config';
import { FakeJudge } from './helpers/fake-judge';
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
let fake: FakeInterviewer;
let judge: FakeJudge;
let ipCounter = 0;
const nextIp = () => `198.51.100.${++ipCounter}`;

beforeAll(async () => {
  await flushRedis();
  fake = new FakeInterviewer();
  h = await startApi({ fake });
  judge = new FakeJudge();
  await judge.start();
});
afterAll(async () => {
  await judge?.stop();
  await h?.stop();
});
beforeEach(() => {
  h.api.ctx.config.limits = structuredClone(DEFAULT_LIMITS);
});

async function room(body: Record<string, unknown> = { problemSlug: 'two-sum' }, key = false) {
  const host = new Client(h.base, nextIp());
  const me = await host.signUp('Hana');
  if (key) await host.saveKey();
  const res = await host.post('/api/pads', { kind: 'room', language: 'python', ...body });
  expect(res.status).toBe(200);
  return { host, hostId: me.id, pad: res.json };
}

async function guest(shareToken: string, name = 'Casey') {
  const c = new Client(h.base, nextIp());
  const res = await c.post('/api/pads/join-guest', { shareToken, name });
  return { c, res };
}

async function openDoc(
  c: Client,
  padId: string,
  token = () => c.ticket(padId).catch(() => 'gone'),
) {
  const doc = new Y.Doc();
  const socket = new HocuspocusProviderWebsocket({
    url: `${h.wsBase}/collab`,
    WebSocketPolyfill: WebSocket,
  });
  const provider = new HocuspocusProvider({
    websocketProvider: socket,
    name: YDOC.name(padId),
    document: doc,
    token: async () => token(),
  });
  provider.attach();
  await new Promise<void>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('collab sync timed out')), 10_000);
    provider.on('synced', () => {
      clearTimeout(t);
      resolve();
    });
    provider.on('authenticationFailed', ({ reason }: { reason: string }) =>
      reject(new Error(`auth failed: ${reason}`)),
    );
  });
  return {
    doc,
    close() {
      provider.destroy();
      socket.destroy();
    },
  };
}

const events = async (c: Client, padId: string) =>
  EventSocket.open(`${h.wsBase}/ws/pads/${padId}?ticket=${await c.ticket(padId)}`);

describe('creating a room', () => {
  it('has no AI in the conversation, and may start blank', async () => {
    const { host, pad } = await room({
      problemSlug: 'two-sum',
      interviewer: { enabled: true, style: 'tough', proactivity: 'high', voice: true },
    });
    expect(pad).toMatchObject({ kind: 'room', problemSlug: 'two-sum', title: 'Two Sum' });
    expect(pad.interviewer).toMatchObject({ enabled: false, voice: false });
    expect(pad.shareToken).toEqual(expect.any(String));
    const patched = await host.patch(`/api/pads/${pad.id}`, { interviewer: { enabled: true } });
    expect(patched.json.interviewer.enabled).toBe(false);

    const blank = await host.post('/api/pads', { kind: 'room', language: 'cpp', blank: true });
    expect(blank.json).toMatchObject({ kind: 'room', problemSlug: null, title: 'Interview room' });
    const detail = PadDetail.parse((await host.get(`/api/pads/${blank.json.id}`)).json);
    expect(detail.problem).toBeNull();
    expect(detail.members).toEqual([
      { userId: detail.pad.ownerId, name: 'Hana', role: 'owner', guest: false },
    ]);
    const doc = await openDoc(host, blank.json.id);
    expect(doc.doc.getText(YDOC.code('cpp')).toString()).toBe(BLANK_SCAFFOLDS.cpp);
    doc.close();

    const list = (await host.get('/api/pads')).json;
    expect(list.map((p: { kind: string }) => p.kind)).toEqual(['room', 'room']);
    expect(list[0]).toMatchObject({ problemSlug: null, problemTitle: null, difficulty: null });

    const practice = await host.post('/api/pads', { problemSlug: 'two-sum', language: 'python' });
    expect(practice.json).toMatchObject({ kind: 'practice', problemSlug: 'two-sum' });
    expect(practice.json.interviewer.enabled).toBe(true);
    expect((await host.post('/api/pads', { language: 'python', blank: true })).status).toBe(400);
    expect(
      (
        await host.post('/api/pads', {
          kind: 'room',
          language: 'python',
          blank: true,
          problemSlug: 'two-sum',
        })
      ).status,
    ).toBe(400);
  });
});

describe('joining by the invite link', () => {
  it('a guest can use the room and nothing else', async () => {
    const { pad } = await room();
    const { c } = await guest(pad.shareToken);
    for (const [method, path, body] of [
      ['POST', '/api/pads', { problemSlug: 'two-sum', language: 'python' }],
      ['GET', '/api/pads', undefined],
      ['GET', '/api/ai-key', undefined],
      ['PUT', '/api/ai-key', { apiKey: 'sk-ant-good-000000000000000000000000' }],
      ['GET', '/api/quiz/topics', undefined],
      ['POST', '/api/quiz/attempts', { topics: ['test-topic'], mode: 'practice', count: 5 }],
    ] as const) {
      const res = await c.req(method, path, body);
      expect([method, path, res.status, res.json?.error?.code]).toEqual([
        method,
        path,
        403,
        'account_required',
      ]);
    }
    const owner = new Client(h.base, nextIp());
    await owner.signUp('Owner');
    const practice = (await owner.post('/api/pads', { problemSlug: 'two-sum', language: 'python' }))
      .json;
    expect((await c.post('/api/pads/join', { shareToken: practice.shareToken })).status).toBe(403);
    const stranger = new Client(h.base, nextIp());
    const viaGuest = await stranger.post('/api/pads/join-guest', {
      shareToken: practice.shareToken,
      name: 'Nope',
    });
    expect(viaGuest.status).toBe(404);
    expect(stranger.cookies.size).toBe(0);
    expect((await c.post(`/api/pads/${pad.id}/end`)).status).toBe(403);
    expect((await c.get(`/api/pads/${pad.id}/host`)).status).toBe(403);
    expect((await c.post(`/api/pads/${pad.id}/problem`, { problemSlug: null })).status).toBe(403);
    expect((await c.post(`/api/pads/${pad.id}/review`, {})).status).toBe(403);
    expect((await c.put(`/api/pads/${pad.id}/host/notes`, { notes: 'x' })).status).toBe(403);
  });

  it('guests are created only through a room link', async () => {
    const anon = new Client(h.base, nextIp());
    const direct = await anon.post('/api/auth/sign-in/anonymous', {});
    expect(direct.status).toBe(404);
    expect(anon.cookies.size).toBe(0);
    const bad = await anon.post('/api/pads/join-guest', { shareToken: 'nope', name: 'X' });
    expect(bad.status).toBe(404);
    expect(anon.cookies.size).toBe(0);
    const { pad } = await room();
    expect(
      (await anon.post('/api/pads/join-guest', { shareToken: pad.shareToken, name: ' ' })).status,
    ).toBe(400);
    expect(anon.cookies.size).toBe(0);
  });

  it('an account joins a room as itself; an ended or full room takes nobody new', async () => {
    const { host, pad } = await room();
    const friend = new Client(h.base, nextIp());
    const f = await friend.signUp('Farid');
    expect((await friend.post('/api/pads/join', { shareToken: pad.shareToken })).json).toEqual({
      padId: pad.id,
    });
    const detail = PadDetail.parse((await host.get(`/api/pads/${pad.id}`)).json);
    expect(detail.members[1]).toEqual({
      userId: f.id,
      name: 'Farid',
      role: 'collaborator',
      guest: false,
    });

    const before = (await h.api.ctx.db.select().from(user).where(eq(user.isAnonymous, true)))
      .length;
    await h.api.ctx.db.transaction(async (tx) => {
      for (let i = 0; i < 11; i++) {
        const id = `filler-${pad.id}-${i}`;
        await tx.insert(user).values({ id, name: `F${i}`, email: `${id}@example.com` });
        await tx.insert(padMembers).values({ padId: pad.id, userId: id, role: 'collaborator' });
      }
    });
    const full = await guest(pad.shareToken, 'Late');
    expect([full.res.status, full.res.json.error.code]).toEqual([409, 'pad_full']);
    expect(full.c.cookies.size).toBe(0);
    const after = (await h.api.ctx.db.select().from(user).where(eq(user.isAnonymous, true))).length;
    expect(after).toBe(before);

    const second = await room();
    await second.host.post(`/api/pads/${second.pad.id}/end`);
    const late = await guest(second.pad.shareToken, 'Late');
    expect([late.res.status, late.res.json.error.code]).toEqual([409, 'pad_ended']);
    expect(
      InviteInfo.parse((await late.c.get(`/api/pads/invite/${second.pad.shareToken}`)).json).status,
    ).toBe('ended');
  });
});

describe('who may be in the room', () => {
  const idOf = async (c: Client) => (await c.get('/api/me')).json.user.id as string;
  const invite = async (c: Client, token: string) =>
    InviteInfo.parse((await c.get(`/api/pads/invite/${token}`)).json);

  it('the invite link gives the pad id to its members only, ended or not', async () => {
    const { host, pad } = await room();
    const { c } = await guest(pad.shareToken);
    const { c: stranger } = await guest((await room()).pad.shareToken, 'Elsewhere');
    const anon = new Client(h.base, nextIp());
    for (const status of ['active', 'ended']) {
      expect((await invite(c, pad.shareToken)).member).toEqual({
        padId: pad.id,
        role: 'collaborator',
      });
      expect((await invite(host, pad.shareToken)).member?.role).toBe('owner');
      for (const other of [stranger, anon]) {
        const res = await other.get(`/api/pads/invite/${pad.shareToken}`);
        expect(res.json).toMatchObject({ status, member: null });
        expect(res.text).not.toContain(pad.id);
      }
      await host.post(`/api/pads/${pad.id}/end`);
    }
  });

  it('the host removes someone: every socket closes and neither link nor ticket lets them back', async () => {
    const { host, pad } = await room();
    const { c } = await guest(pad.shareToken);
    const { c: other } = await guest(pad.shareToken, 'Dana');
    const id = await idOf(c);
    const unused = await c.ticket(pad.id);
    const unusedForDoc = await c.ticket(pad.id);
    const [hs, cs, os] = [
      await events(host, pad.id),
      await events(c, pad.id),
      await events(other, pad.id),
    ];
    const hd = await openDoc(host, pad.id);
    const cd = await openDoc(c, pad.id);
    const closed = new Promise((r) => cs.ws.once('close', r));

    const res = await host.del(`/api/pads/${pad.id}/host/members/${id}`);
    const access = RoomAccess.parse(res.json);
    expect(access.members.map((m) => m.name)).toEqual(['Hana', 'Dana']);
    expect(access.pad.shareToken).not.toBe(pad.shareToken);
    expect(await closed).toBe(4404);
    await until(() => h.api.ctx.collab.connectionCount(pad.id) === 1);
    expect((await os.waitFor('member.left')).userId).toBe(id);
    const told = await hs.waitFor('pad.updated');
    expect(told.pad.shareToken).toBe(access.pad.shareToken);
    expect(JSON.stringify([os.events, cs.events])).not.toContain(access.pad.shareToken);

    expect((await c.get(`/api/pads/${pad.id}`)).status).toBe(404);
    expect((await c.post('/api/ws-ticket', { padId: pad.id })).status).toBe(404);
    await expect(
      EventSocket.open(`${h.wsBase}/ws/pads/${pad.id}?ticket=${unused}`),
    ).rejects.toThrow();
    await expect(openDoc(c, pad.id, async () => unusedForDoc)).rejects.toThrow('forbidden');
    expect((await c.post('/api/pads/join', { shareToken: pad.shareToken })).status).toBe(404);
    expect((await guest(pad.shareToken, 'Casey')).res.status).toBe(404);
    expect((await c.get(`/api/pads/invite/${pad.shareToken}`)).status).toBe(404);
    expect((await guest(access.pad.shareToken as string, 'Eve')).res.status).toBe(200);
    cd.doc.getText(YDOC.notes).insert(0, 'after removal');
    await sleep(200);
    expect(hd.doc.getText(YDOC.notes).toString()).toBe('');
    for (const x of [hs, os, hd, cd]) x.close();
  });

  it('a join under way when the link is replaced does not get in', async () => {
    const { pad } = await room();
    const friend = new Client(h.base, nextIp());
    const { id } = await friend.signUp('Slow');
    const { db } = h.api.ctx;
    let joining: ReturnType<Client['post']> | undefined;
    await db.transaction(async (tx) => {
      await tx
        .update(pads)
        .set({ shareToken: `replaced-${pad.id}` })
        .where(eq(pads.id, pad.id));
      joining = friend.post('/api/pads/join', { shareToken: pad.shareToken });
      await sleep(200);
    });
    expect((await joining)?.status).toBe(404);
    expect(await db.select().from(padMembers).where(eq(padMembers.userId, id))).toEqual([]);
  });

  it('two people cannot both take the last place', async () => {
    const { pad } = await room();
    const { db } = h.api.ctx;
    for (let i = 0; i < 11; i++) {
      const id = `seat-${pad.id}-${i}`;
      await db.insert(user).values({ id, name: `S${i}`, email: `${id}@example.com` });
      await db.insert(padMembers).values({ padId: pad.id, userId: id, role: 'collaborator' });
    }
    const both = await Promise.all([guest(pad.shareToken, 'A'), guest(pad.shareToken, 'B')]);
    expect(both.map((x) => x.res.status).sort()).toEqual([200, 409]);
  });

  it('only the host removes people or replaces the link, and nobody removes the host', async () => {
    const { host, hostId, pad } = await room();
    const { c } = await guest(pad.shareToken);
    const other = await room();
    const victim = await idOf(c);
    for (const who of [c, other.host]) {
      for (const res of [
        await who.del(`/api/pads/${pad.id}/host/members/${victim}`),
        await who.post(`/api/pads/${pad.id}/host/invite`),
      ])
        expect([403, 404]).toContain(res.status);
    }
    expect((await host.del(`/api/pads/${pad.id}/host/members/${hostId}`)).status).toBe(404);
    expect((await invite(host, pad.shareToken)).member?.role).toBe('owner');

    const replaced = RoomAccess.parse((await host.post(`/api/pads/${pad.id}/host/invite`)).json);
    expect((await guest(pad.shareToken)).res.status).toBe(404);
    expect((await c.get(`/api/pads/${pad.id}`)).status).toBe(200);
    await host.post(`/api/pads/${pad.id}/end`);
    expect((await host.post(`/api/pads/${pad.id}/host/invite`)).status).toBe(409);
    await host.del(`/api/pads/${pad.id}/host/members/${victim}`);
    expect((await invite(host, replaced.pad.shareToken as string)).status).toBe('ended');
  });

  it('the others hear of a new name, and of someone leaving', async () => {
    const { host, pad } = await room();
    const { c } = await guest(pad.shareToken);
    const id = await idOf(c);
    const hs = await events(host, pad.id);
    await c.post('/api/pads/join-guest', { shareToken: pad.shareToken, name: 'Casey Jones' });
    expect((await hs.waitFor('member.joined')).member).toEqual({
      userId: id,
      name: 'Casey Jones',
      role: 'collaborator',
      guest: true,
    });
    await c.del(`/api/pads/${pad.id}`);
    expect((await hs.waitFor('member.left')).userId).toBe(id);
    hs.close();
  });
});

describe('the clock of a room', () => {
  const ago = (min: number) => new Date(Date.now() - min * 60_000);
  const made = (id: string, min: number, waiting: boolean) =>
    h.api.ctx.db
      .update(pads)
      .set({ startedAt: ago(min), clockWaiting: waiting })
      .where(eq(pads.id, id));
  const padOf = async (c: Client, id: string) =>
    PadDetail.parse((await c.get(`/api/pads/${id}`)).json).pad;
  const age = (iso: string) => Date.now() - Date.parse(iso);

  for (const format of ['coding', 'quant'])
    it(`starts when the first candidate joins, once (${format})`, async () => {
      const { host, pad } = await room(
        format === 'quant' ? { format } : { problemSlug: 'two-sum' },
      );
      expect(pad.clockWaiting).toBe(true);
      await made(pad.id, 10, true);
      const hs = await events(host, pad.id);
      expect((await padOf(host, pad.id)).clockWaiting).toBe(true);
      await guest(pad.shareToken);
      const told = await hs.waitFor('pad.updated');
      expect(told.pad.clockWaiting).toBe(false);
      expect(age(told.pad.startedAt)).toBeLessThan(5000);
      await made(pad.id, 5, false);
      const { c } = await guest(pad.shareToken, 'Second');
      expect(age((await padOf(c, pad.id)).startedAt)).toBeGreaterThan(4 * 60_000);
      await host.post(`/api/pads/${pad.id}/end`);
      const report = Report.parse((await host.get(`/api/pads/${pad.id}/report`)).json);
      expect(report.stats.durationSec).toBeLessThan(6 * 60);
      hs.close();
    });

  it('a room from before keeps the start it had', async () => {
    const { host, pad } = await room();
    await made(pad.id, 10, false);
    await guest(pad.shareToken);
    expect(age((await padOf(host, pad.id)).startedAt)).toBeGreaterThan(9 * 60_000);
  });

  it('the host alone restarts it and adds time, and everyone hears', async () => {
    const { host, pad } = await room({ problemSlug: 'two-sum', durationMin: 45 });
    const { c } = await guest(pad.shareToken);
    await made(pad.id, 30, false);
    const clock = (who: Client, body: object) => who.post(`/api/pads/${pad.id}/host/clock`, body);
    expect((await clock(c, { action: 'restart' })).status).toBe(403);
    expect((await clock(host, { action: 'extend', minutes: 500 })).status).toBe(400);
    const cs = await events(c, pad.id);
    await Promise.all([
      clock(host, { action: 'extend', minutes: 5 }),
      clock(host, { action: 'extend', minutes: 15 }),
    ]);
    expect((await padOf(c, pad.id)).durationMin).toBe(65);
    await clock(host, { action: 'restart' });
    const told = await cs.waitFor('pad.updated', (e) => age(e.pad.startedAt) < 5000);
    expect([told.pad.durationMin, told.pad.shareToken]).toEqual([65, null]);
    cs.close();
    await h.api.ctx.db.update(pads).set({ durationMin: 600 }).where(eq(pads.id, pad.id));
    expect((await clock(host, { action: 'extend', minutes: 5 })).status).toBe(409);
    await host.post(`/api/pads/${pad.id}/end`);
    const late = await clock(host, { action: 'restart' });
    expect([late.status, late.json.error.code]).toEqual([409, 'pad_ended']);
    const open = await room({ blank: true, durationMin: null });
    const url = `/api/pads/${open.pad.id}/host/clock`;
    expect((await open.host.post(url, { action: 'extend', minutes: 5 })).status).toBe(409);
  });
});

describe('the clock of a practice pad', () => {
  const practice = async (durationMin: number | null = 45) => {
    const c = new Client(h.base, nextIp());
    await c.signUp('Solo');
    const body = { problemSlug: 'two-sum', language: 'python', durationMin };
    return { c, pad: (await c.post('/api/pads', body)).json as Pad };
  };
  const extend = async (c: Client, id: string, minutes = 10) => {
    const res = await c.post(`/api/pads/${id}/clock`, { minutes });
    return res.status === 200 ? Pad.parse(res.json).durationMin : (res.json.error.code as string);
  };

  it('its owner adds time, and the report says so', async () => {
    const { c, pad } = await practice();
    expect(await Promise.all([extend(c, pad.id), extend(c, pad.id)])).toEqual(
      expect.arrayContaining([55, 65]),
    );
    expect(await extend(c, pad.id, 500)).toBe('validation_error');
    await c.post(`/api/pads/${pad.id}/end`);
    expect(await extend(c, pad.id)).toBe('pad_ended');
    const report = Report.parse((await c.get(`/api/pads/${pad.id}/report`)).json);
    expect(report.stats).toMatchObject({ plannedMin: 45, addedMin: 20 });
    const playback = Playback.parse((await c.get(`/api/pads/${pad.id}/playback`)).json);
    // Two at the same moment may be listed either way round.
    expect(playback.extensions.map((e) => e.event)).toHaveLength(2);
    expect(playback.extensions.map((e) => e.event)).toEqual(
      expect.arrayContaining([
        { type: 'extended', minutes: 10, durationMin: 55 },
        { type: 'extended', minutes: 10, durationMin: 65 },
      ]),
    );
    expect(playback.events.some((e) => e.event.type === 'extended')).toBe(false);
  });

  it('not a friend, not in a room or a quant round, and not without a limit or beyond the most', async () => {
    const { c, pad } = await practice();
    const friend = new Client(h.base, nextIp());
    await friend.signUp('Friend');
    expect(await extend(friend, pad.id)).toBe('not_found');
    await friend.post('/api/pads/join', { shareToken: pad.shareToken });
    expect(await extend(friend, pad.id)).toBe('forbidden');
    await h.api.ctx.db.update(pads).set({ durationMin: 595 }).where(eq(pads.id, pad.id));
    expect(await extend(c, pad.id)).toBe('clock_limit');
    const open = await practice(null);
    expect(await extend(open.c, open.pad.id)).toBe('clock_limit');
    const { host, pad: hosted } = await room({ problemSlug: 'two-sum' });
    expect(await extend(host, hosted.id)).toBe('clock_limit');
    const quant = await room({ format: 'quant' });
    expect(await extend(quant.host, quant.pad.id)).toBe('wrong_format');
  });
});

describe('names', () => {
  it('a list names the others in a room, to its members', async () => {
    const { host, pad } = await room({ problemSlug: 'two-sum', title: 'Second round' });
    const friend = new Client(h.base, nextIp());
    await friend.signUp('Farid');
    await friend.post('/api/pads/join', { shareToken: pad.shareToken });
    await guest(pad.shareToken, 'Casey');
    const row = async (c: Client) => PadSummary.parse((await c.get('/api/pads')).json[0]);
    expect(await row(host)).toMatchObject({
      title: 'Second round',
      titled: true,
      people: ['Farid', 'Casey'],
    });
    expect((await row(friend)).people).toEqual(['Hana', 'Casey']);
  });

  it('the host names a room at any time, and only the host', async () => {
    const { host, pad } = await room();
    const { c } = await guest(pad.shareToken);
    expect(pad.titled).toBe(false);
    await host.post(`/api/pads/${pad.id}/end`);
    expect((await c.patch(`/api/pads/${pad.id}`, { title: 'Mine' })).status).toBe(403);
    const named = await host.patch(`/api/pads/${pad.id}`, { title: ' Casey, round 2 ' });
    expect(named.json).toMatchObject({ title: 'Casey, round 2', titled: true });
    expect(
      (await host.patch(`/api/pads/${pad.id}`, { title: 'x', language: 'cpp' })).json.error.code,
    ).toBe('pad_ended');
    const cleared = await host.patch(`/api/pads/${pad.id}`, { title: '' });
    expect(cleared.json).toMatchObject({ title: 'Two Sum', titled: false });
  });

  it('a guest who makes an account keeps the pad, and their name in the report', async () => {
    const { host, pad } = await room();
    const { c } = await guest(pad.shareToken);
    await host.post(`/api/pads/${pad.id}/end`);
    const { id } = await c.signUp('Caseyjones');
    const detail = PadDetail.parse((await c.get(`/api/pads/${pad.id}`)).json);
    expect(detail.members.map((m) => [m.userId === id, m.guest])).toContainEqual([true, false]);
    const { events } = Playback.parse((await host.get(`/api/pads/${pad.id}/playback`)).json);
    expect(events.flatMap((e) => (e.event.type === 'joined' ? [e.event.userId] : []))).toEqual([
      id,
    ]);
  });
});

describe('feedback for the candidate', () => {
  it('is theirs from the moment it is sent, and nothing else of the host is', async () => {
    const { host, pad } = await room();
    const { c } = await guest(pad.shareToken);
    const send = (who: Client, text: string) =>
      who.put(`/api/pads/${pad.id}/host/feedback`, { text });
    const seen = async () =>
      PadDetail.parse((await c.get(`/api/pads/${pad.id}`)).json).feedback?.text ?? null;
    await host.put(`/api/pads/${pad.id}/host/notes`, { notes: 'Private: weak on edge cases' });
    const early = await send(host, 'Too soon');
    expect([early.status, early.json.error.code]).toEqual([409, 'pad_active']);
    await host.post(`/api/pads/${pad.id}/end`);
    expect(await seen()).toBeNull();
    expect((await send(c, 'I was great')).status).toBe(403);
    expect((await send(host, '  ')).status).toBe(400);

    const cs = await events(c, pad.id);
    expect((await send(host, 'Clear thinking.')).status).toBe(200);
    expect((await cs.waitFor('pad.feedback')).feedback.text).toBe('Clear thinking.');
    expect(await seen()).toBe('Clear thinking.');

    // Sending again replaces it.
    await send(host, 'Clear thinking. Test the empty input next time.');
    await cs.waitFor('pad.feedback', (e) => e.feedback.text.includes('empty input'));
    expect(await seen()).toBe('Clear thinking. Test the empty input next time.');
    const all = (await c.get(`/api/pads/${pad.id}`)).text + JSON.stringify(cs.events);
    expect(all).not.toContain('weak on edge cases');
    const stranger = new Client(h.base, nextIp());
    await stranger.signUp('Stranger');
    expect((await stranger.get(`/api/pads/${pad.id}`)).status).toBe(404);
    cs.close();
  });
});

describe('in the room', () => {
  it('chat is between the host and the candidate; the AI is never triggered', async () => {
    const { host, hostId, pad } = await room({ problemSlug: 'two-sum' }, true);
    const { c } = await guest(pad.shareToken);
    const candidateId = (await c.get('/api/me')).json.user.id;
    const hs = await events(host, pad.id);
    const cs = await events(c, pad.id);
    const used = fake.keysUsed.length;

    hs.send({ type: 'chat.send', text: 'Welcome! Talk me through your approach.' });
    const first = await cs.waitFor('message.created');
    expect(first.message).toMatchObject({ role: 'interviewer', userId: hostId, kind: 'chat' });
    cs.send({ type: 'chat.send', text: 'A hash map from value to index.' });
    const second = await hs.waitFor('message.created', (e) => e.message.role === 'candidate');
    expect(second.message).toMatchObject({
      userId: candidateId,
      text: 'A hash map from value to index.',
    });

    await sleep(300);
    expect(fake.of('candidate_message', pad.id)).toEqual([]);
    expect(fake.of('session_started', pad.id)).toEqual([]);
    expect(fake.keysUsed.length).toBe(used);
    expect(hs.events.filter((e) => e.type === 'message.created')).toHaveLength(2);
    hs.close();
    cs.close();
  });

  it('the host changes the problem: each problem keeps its own code', async () => {
    const { host, pad } = await room({ problemSlug: 'two-sum' });
    const { c } = await guest(pad.shareToken);
    const hd = await openDoc(host, pad.id);
    const cd = await openDoc(c, pad.id);
    const cs = await events(c, pad.id);
    const py = cd.doc.getText(YDOC.code('python'));
    const twoSumStart = py.toString();
    py.insert(py.length, '# two sum work\n');
    await until(() => hd.doc.getText(YDOC.code('python')).toString().includes('# two sum work'));

    const other = (await host.get('/api/problems')).json.find(
      (p: { slug: string; languages: string[] }) =>
        p.slug !== 'two-sum' && p.languages.includes('python'),
    );
    const moved = await host.post(`/api/pads/${pad.id}/problem`, { problemSlug: other.slug });
    expect(moved.status).toBe(200);
    const body = PadProblem.parse(moved.json);
    expect(body.pad.problemSlug).toBe(other.slug);
    expect(body.pad.shareToken).toBe(pad.shareToken);
    expect(body.problem?.slug).toBe(other.slug);
    const told = await cs.waitFor('pad.problem');
    expect(told.pad.problemSlug).toBe(other.slug);
    expect(told.pad.shareToken).toBeNull();
    expect(told.problem?.title).toBe(other.title);
    expect(JSON.stringify(told)).not.toContain('referenceSolutions');
    await until(
      () => cd.doc.getText(YDOC.code('python')).toString() === told.problem?.scaffolds.python,
    );
    expect(cd.doc.getText(YDOC.code('python')).toString()).not.toContain('two sum work');

    py.insert(py.length, '# second problem work\n');
    await until(() =>
      hd.doc.getText(YDOC.code('python')).toString().includes('# second problem work'),
    );
    expect(
      (await host.post(`/api/pads/${pad.id}/problem`, { problemSlug: null })).json.problem,
    ).toBeNull();
    await until(() => cd.doc.getText(YDOC.code('python')).toString() === BLANK_SCAFFOLDS.python);
    await host.post(`/api/pads/${pad.id}/problem`, { problemSlug: 'two-sum' });
    await until(
      () => cd.doc.getText(YDOC.code('python')).toString() === `${twoSumStart}# two sum work\n`,
    );
    await host.post(`/api/pads/${pad.id}/problem`, { problemSlug: other.slug });
    await until(() =>
      cd.doc.getText(YDOC.code('python')).toString().endsWith('# second problem work\n'),
    );

    const detail = PadDetail.parse((await c.get(`/api/pads/${pad.id}`)).json);
    expect(detail.problem?.slug).toBe(other.slug);
    const run = await c.post(`/api/pads/${pad.id}/runs`, {
      mode: 'samples',
      language: 'python',
      source: py.toString(),
    });
    expect(run.json.problemSlug).toBe(other.slug);
    await cs.waitFor('run.finished', (e) => e.run.id === run.json.id);

    expect(
      (await host.post(`/api/pads/${pad.id}/problem`, { problemSlug: 'no-such-problem' })).status,
    ).toBe(404);
    const same = await host.post(`/api/pads/${pad.id}/problem`, { problemSlug: other.slug });
    expect(same.status).toBe(200);
    hd.close();
    cd.close();
    cs.close();
    await host.post(`/api/pads/${pad.id}/end`);
    const ended = await host.post(`/api/pads/${pad.id}/problem`, { problemSlug: 'two-sum' });
    expect([ended.status, ended.json.error.code]).toEqual([409, 'pad_ended']);

    const playback = Playback.parse((await host.get(`/api/pads/${pad.id}/playback`)).json);
    expect(
      playback.events.flatMap((e) => (e.event.type === 'problem' ? [e.event.problemSlug] : [])),
    ).toEqual([other.slug, null, 'two-sum', other.slug]);
  });
});

describe('host only', () => {
  it('interviewer notes, reference solutions and private notes', async () => {
    const { host, pad } = await room();
    const view = HostView.parse((await host.get(`/api/pads/${pad.id}/host`)).json);
    expect(view.problem?.slug).toBe('two-sum');
    expect(view.problem?.interviewerNotes.length).toBeGreaterThan(20);
    expect(view.problem?.referenceSolutions.python).toContain('class Solution');
    expect(view.notes).toBe('');

    const saved = await host.put(`/api/pads/${pad.id}/host/notes`, {
      notes: 'Strong start. Missed duplicates.',
    });
    expect(saved.json).toEqual({ notes: 'Strong start. Missed duplicates.', version: 1 });
    expect(
      (await host.put(`/api/pads/${pad.id}/host/notes`, { notes: 'x'.repeat(20_001) })).status,
    ).toBe(400);
    expect(HostView.parse((await host.get(`/api/pads/${pad.id}/host`)).json).notes).toBe(
      'Strong start. Missed duplicates.',
    );

    const { c } = await guest(pad.shareToken);
    const detail = (await c.get(`/api/pads/${pad.id}`)).text;
    expect(detail).not.toContain('Missed duplicates');
    expect(detail).not.toContain('hostNotes');
    expect(detail).not.toContain(view.problem?.interviewerNotes.slice(0, 40) ?? 'x');

    await host.post(`/api/pads/${pad.id}/problem`, { problemSlug: null });
    expect(HostView.parse((await host.get(`/api/pads/${pad.id}/host`)).json)).toEqual({
      problem: null,
      notes: 'Strong start. Missed duplicates.',
      notesVersion: 1,
      used: ['two-sum'],
      round: null,
    });
  });

  it('private notes written on an older version do not replace newer ones', async () => {
    const { host, pad } = await room();
    const save = (body: object) => host.put(`/api/pads/${pad.id}/host/notes`, body);
    const both = await Promise.all([
      save({ notes: 'laptop', baseVersion: 0 }),
      save({ notes: 'tablet', baseVersion: 0 }),
    ]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    const won = both.find((r) => r.status === 200)?.json;
    const view = HostView.parse((await host.get(`/api/pads/${pad.id}/host`)).json);
    expect([view.notes, view.notesVersion]).toEqual([won.notes, 1]);
    expect(both.find((r) => r.status === 409)?.json.error.code).toBe('notes_changed');
    // A tab from before versions still saves, and is noticed by the others.
    expect((await save({ notes: 'old tab' })).json.version).toBe(2);
    expect((await save({ notes: 'late', baseVersion: 1 })).status).toBe(409);
  });

  it("the AI second opinion runs on the host's key and goes to the host alone", async () => {
    const { host, pad } = await room({ problemSlug: 'two-sum' });
    const { c } = await guest(pad.shareToken);
    const cs = await events(c, pad.id);
    const noKey = await host.post(`/api/pads/${pad.id}/review`, {});
    expect([noKey.status, noKey.json.error.code]).toEqual([409, 'ai_key_missing']);

    await host.saveKey();
    await host.put(`/api/pads/${pad.id}/host/notes`, { notes: 'Check the empty input.' });
    cs.send({ type: 'chat.send', text: 'I think this is done.' });
    await cs.waitFor('message.created');
    const res = await host.post(`/api/pads/${pad.id}/review`, {
      question: ' Is the loop bound right? ',
    });
    expect(res.status).toBe(200);
    const review = SolutionReview.parse(res.json);
    expect(review).toMatchObject({ verdict: 'incorrect', language: 'python' });
    expect(review.answer).toBe('About "Is the loop bound right?": yes.');
    const seen = fake.roomContexts.at(-1);
    expect(seen?.problem?.interviewerNotes.length).toBeGreaterThan(0);
    expect(seen?.hostNotes).toBe('Check the empty input.');
    expect(seen?.transcript.map((m) => [m.role, m.text])).toEqual([
      ['candidate', 'I think this is done.'],
    ]);
    expect(seen?.code).toContain('class Solution');
    await sleep(200);
    expect(cs.events.map((e) => e.type)).toEqual(['message.created']);
    expect(PadDetail.parse((await c.get(`/api/pads/${pad.id}`)).json).messages).toHaveLength(1);
    cs.close();

    h.api.ctx.config.limits.review.userBurst = { limit: 2, windowSec: 60 };
    expect((await host.post(`/api/pads/${pad.id}/review`, {})).status).toBe(200);
    expect((await host.post(`/api/pads/${pad.id}/review`, {})).status).toBe(429);
  });

  it("the report and playback are the host's; the assessment is written on request", async () => {
    const { host, pad } = await room({ problemSlug: 'two-sum' });
    const { c } = await guest(pad.shareToken);
    await host.put(`/api/pads/${pad.id}/host/notes`, { notes: 'Lean hire.' });
    const used = fake.keysUsed.length;
    expect((await host.post(`/api/pads/${pad.id}/end`)).json.status).toBe('ended');

    expect((await c.get(`/api/pads/${pad.id}/report`)).status).toBe(403);
    expect((await c.get(`/api/pads/${pad.id}/playback`)).status).toBe(403);
    expect((await c.get(`/api/pads/${pad.id}`)).status).toBe(200);

    const report = Report.parse((await host.get(`/api/pads/${pad.id}/report`)).json);
    expect(report).toMatchObject({
      status: 'ready',
      assessment: null,
      assessmentUnavailable: 'not_requested',
      hostNotes: 'Lean hire.',
    });
    expect(fake.keysUsed.length).toBe(used);
    expect((await host.get(`/api/pads/${pad.id}/playback`)).status).toBe(200);

    const noKey = await host.post(`/api/pads/${pad.id}/report/assessment`);
    expect([noKey.status, noKey.json.error.code]).toEqual([409, 'ai_key_missing']);
    await host.saveKey();
    const asked = await host.post(`/api/pads/${pad.id}/report/assessment`);
    expect(asked.status).toBe(200);
    await until(async () => {
      const r = Report.parse((await host.get(`/api/pads/${pad.id}/report`)).json);
      return r.status === 'ready' && r.assessment !== null;
    });
    expect(fake.roomContexts.at(-1)?.hostNotes).toBe('Lean hire.');
    expect((await host.put(`/api/pads/${pad.id}/host/notes`, { notes: 'Hire.' })).status).toBe(200);
  });

  it('a room that used several problems keeps each one’s result apart', async () => {
    const { host, hostId, pad } = await room({ problemSlug: 'two-sum' });
    const { db } = h.api.ctx;
    const [other] = (await host.get('/api/problems')).json.filter(
      (p: { slug: string; languages: string[] }) =>
        p.slug !== 'two-sum' && p.languages.includes('python'),
    );
    const [row] = await db.select().from(problems).where(eq(problems.slug, other.slug));
    if (!row) throw new Error('no second problem');
    const unrun = { ...row, slug: 'never-run', title: 'Never run' };
    await db.insert(problems).values(unrun).onConflictDoNothing();
    // Without a result it would be a run that was stopped.
    const result = (verdict: 'accepted' | 'wrong_answer') => ({
      v: 1 as const,
      runId: crypto.randomUUID(),
      verdict,
      compile: null,
      file: null,
      tests: [],
      message: null,
      timing: { queueMs: 0, totalMs: 0 },
      sandbox: { runtime: '', image: '' },
    });
    const submit = (problemSlug: string, verdict: 'accepted' | 'wrong_answer') =>
      db.insert(runs).values({
        padId: pad.id,
        userId: hostId,
        problemSlug,
        mode: 'submit',
        language: 'python',
        source: '',
        status: 'finished',
        verdict,
        result: result(verdict),
        deadlineAt: new Date(),
      });
    const move = async (problemSlug: string) =>
      expect((await host.post(`/api/pads/${pad.id}/problem`, { problemSlug })).status).toBe(200);
    await submit('two-sum', 'accepted');
    await move(unrun.slug);
    await move(other.slug);
    await submit(other.slug, 'wrong_answer');
    await host.post(`/api/pads/${pad.id}/end`);

    const read = async () => Report.parse((await host.get(`/api/pads/${pad.id}/report`)).json);
    const report = await read();
    expect(report.stats).toMatchObject({ accepted: false, submissions: 2 });
    expect(report.problems.map((p) => [p.slug, p.solved])).toEqual([
      ['two-sum', true],
      [unrun.slug, false],
      [other.slug, false],
    ]);
    const listed = (await host.get('/api/pads')).json.find((p: { id: string }) => p.id === pad.id);
    expect(listed.accepted).toBe(false);

    // The clock started after the host had passed over a problem nobody ever ran.
    const [, , last] = await db
      .select({ at: timelineEvents.at })
      .from(timelineEvents)
      .where(eq(timelineEvents.padId, pad.id))
      .orderBy(timelineEvents.at);
    if (!last) throw new Error('no events');
    await db
      .update(pads)
      .set({ startedAt: new Date(last.at.getTime() - 1) })
      .where(eq(pads.id, pad.id));
    expect((await read()).problems.map((p) => p.slug)).toEqual(['two-sum', other.slug]);

    // A report stored by an earlier version called the room solved.
    const stats = { ...report.stats, accepted: true };
    await db.update(reports).set({ stats }).where(eq(reports.padId, pad.id));
    expect((await read()).stats.accepted).toBe(false);
    await db.delete(problems).where(eq(problems.slug, unrun.slug));
  });

  it('a submission from before runs named their problem still counts', async () => {
    const host = new Client(h.base, nextIp());
    const { id: userId } = await host.signUp('Early');
    const pad = (await host.post('/api/pads', { problemSlug: 'two-sum', language: 'python' })).json;
    await h.api.ctx.db.insert(runs).values({
      padId: pad.id,
      userId,
      problemSlug: null,
      mode: 'submit',
      language: 'python',
      source: '',
      status: 'finished',
      verdict: 'accepted',
      deadlineAt: new Date(),
    });
    expect((await host.get('/api/pads')).json[0].accepted).toBe(true);
    await host.post(`/api/pads/${pad.id}/end`);
    const report = Report.parse((await host.get(`/api/pads/${pad.id}/report`)).json);
    expect(report.stats.accepted).toBe(true);
    expect(report.problems).toEqual([]);
  });

  it('deleting a room removes guests who are in no other room', async () => {
    const { host, pad } = await room();
    const other = await room();
    const one = await guest(pad.shareToken, 'One');
    const two = await guest(pad.shareToken, 'Two');
    await two.c.post('/api/pads/join', { shareToken: other.pad.shareToken });
    const idOf = async (c: Client) => (await c.get('/api/me')).json.user.id as string;
    const [a, b] = [await idOf(one.c), await idOf(two.c)];
    await host.del(`/api/pads/${pad.id}`);
    expect(await h.api.ctx.db.select().from(user).where(eq(user.id, a))).toEqual([]);
    expect(await h.api.ctx.db.select().from(user).where(eq(user.id, b))).toHaveLength(1);
    expect((await one.c.get('/api/me')).status).toBe(401);
    expect(await h.api.ctx.db.select().from(pads).where(eq(pads.id, pad.id))).toEqual([]);
    expect(await h.api.ctx.db.select().from(runs).where(eq(runs.padId, pad.id))).toEqual([]);
  });
});
