import { HocuspocusProvider, HocuspocusProviderWebsocket } from '@hocuspocus/provider';
import { type ClaimEditorTokenResponse, DELETE_ACCOUNT_PHRASE, YDOC } from '@ipp/contracts';
import { account, messages, pads, session, user } from '@ipp/db';
import { eq, sql } from '@ipp/db/orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import * as Y from 'yjs';
import { DEFAULT_LIMITS } from '../src/config';
import { Client, EventSocket, flushRedis, type Harness, startApi, until } from './helpers/harness';

const PASSWORD = 'correct horse battery';
const NEW_PASSWORD = 'staple battery horse';
const CONFIRMED = { confirm: DELETE_ACCOUNT_PHRASE, password: PASSWORD };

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

const client = () => new Client(h.base, `198.51.103.${++ipCounter}`);

async function person(name: string) {
  const c = client();
  return { c, ...(await c.signUp(name)) };
}

async function signIn(email: string, password = PASSWORD) {
  const c = client();
  const res = await c.post('/api/auth/sign-in/email', { email, password });
  return { c, status: res.status };
}

async function room(c: Client) {
  const res = await c.post('/api/pads', { kind: 'room', language: 'python', blank: true });
  expect(res.status, res.text).toBe(200);
  return res.json as { id: string; shareToken: string };
}

async function guestIn(shareToken: string) {
  const c = client();
  const res = await c.post('/api/pads/join-guest', { shareToken, name: 'Casey' });
  expect(res.status, res.text).toBe(200);
  return { c, id: (await c.get('/api/me')).json.user.id as string };
}

async function openEvents(c: Client, padId: string) {
  const s = await EventSocket.open(`${h.wsBase}/ws/pads/${padId}?ticket=${await c.ticket(padId)}`);
  const closed = new Promise<number>((r) => s.ws.once('close', (code) => r(code)));
  return { s, closed };
}

async function openDoc(c: Client, padId: string) {
  const socket = new HocuspocusProviderWebsocket({
    url: `${h.wsBase}/collab`,
    WebSocketPolyfill: WebSocket,
  });
  let refused = 0;
  let synced = 0;
  const provider = new HocuspocusProvider({
    websocketProvider: socket,
    name: YDOC.name(padId),
    document: new Y.Doc(),
    token: () => c.ticket(padId).catch(() => 'gone'),
    onAuthenticationFailed: () => void refused++,
    onSynced: () => void synced++,
  });
  provider.attach();
  await until(() => synced === 1);
  return {
    refused: () => refused,
    synced: () => synced,
    close() {
      provider.destroy();
      socket.destroy();
    },
  };
}

async function connectEditor(c: Client): Promise<string> {
  const start = (await client().post('/api/ext/connect', { label: 'VS Code' })).json;
  await c.post(`/api/editors/connect/${start.userCode}`, { approve: true });
  const got = (await client().post('/api/ext/connect/token', { deviceCode: start.deviceCode }))
    .json as ClaimEditorTokenResponse;
  if (got.status !== 'approved') throw new Error(got.status);
  return got.token;
}
const library = async (token: string) =>
  (await client().req('GET', '/api/ext/library', undefined, { authorization: `Bearer ${token}` }))
    .status;

const exists = async (id: string) =>
  (await h.api.ctx.db.select().from(user).where(eq(user.id, id))).length === 1;

describe('who may manage an account', () => {
  it('refuses a guest everything but signing in, up or out', async () => {
    const { c: host } = await person('Host');
    const guest = await guestIn((await room(host)).shareToken);
    for (const [method, path, body] of [
      ['GET', '/api/account', undefined],
      ['PUT', '/api/account/name', { name: 'Eve' }],
      ['POST', '/api/account/delete', CONFIRMED],
      ['POST', '/api/auth/change-password', { currentPassword: 'x', newPassword: NEW_PASSWORD }],
      ['POST', '/api/auth/revoke-other-sessions', {}],
      ['POST', '/api/auth/link-social', { provider: 'google' }],
      ['GET', '/api/auth/list-sessions', undefined],
    ] as const) {
      const res = await guest.c.req(method, path, body);
      expect([res.status, res.json?.error?.code], path).toEqual([403, 'account_required']);
    }
    expect((await client().get('/api/account')).status).toBe(401);
    expect(await exists(guest.id)).toBe(true);
  });
});

describe('the name', () => {
  it('is never blank, neither at sign-up nor later', async () => {
    const signUp = (name: string) =>
      client().post('/api/auth/sign-up/email', {
        name,
        email: `blank-${++ipCounter}@example.com`,
        password: PASSWORD,
      });
    expect((await signUp(' \t ')).json.code).toBe('INVALID_NAME');
    expect((await signUp('  Ada \n Lovelace ')).json.user.name).toBe('Ada Lovelace');

    const { c } = await person('Before');
    expect((await c.put('/api/account/name', { name: '   ' })).status).toBe(400);
    expect((await c.put('/api/account/name', { name: ' After ' })).status).toBe(200);
    expect((await c.get('/api/me')).json.user.name).toBe('After');
    expect((await c.post('/api/auth/update-user', { name: ' ' })).status).toBe(404);
  });
});

describe('ending the other sessions', () => {
  it('signs out other devices and drops their sockets, and leaves this one signed in', async () => {
    const { c, email } = await person('Roamer');
    const { c: other } = await signIn(email);
    const pad = await room(c);
    const there = await openEvents(other, pad.id);
    const doc = await openDoc(other, pad.id);
    expect((await c.post('/api/auth/revoke-other-sessions')).status).toBe(200);
    expect((await other.get('/api/me')).status).toBe(401);
    expect((await c.get('/api/me')).status).toBe(200);
    expect(await there.closed).toBe(1012);
    await until(() => doc.refused() > 0);
    doc.close();
  });

  it('a changed password does the same, needs the old one, and limits the tries', async () => {
    const { c, email } = await person('Changer');
    const { c: other } = await signIn(email);
    const change = (currentPassword: string) =>
      c.post('/api/auth/change-password', {
        currentPassword,
        newPassword: NEW_PASSWORD,
        revokeOtherSessions: true,
      });
    expect((await change('not the password')).json.code).toBe('INVALID_PASSWORD');
    expect((await other.get('/api/me')).status).toBe(200);

    const doc = await openDoc(c, (await room(c)).id);
    expect((await change(PASSWORD)).status).toBe(200);
    expect((await other.get('/api/me')).status).toBe(401);
    expect((await c.get('/api/me')).status).toBe(200);
    // Its own sockets are dropped too, and come back by themselves.
    await until(() => doc.synced() === 2);
    doc.close();
    expect((await signIn(email)).status).toBe(401);
    expect((await signIn(email, NEW_PASSWORD)).status).toBe(200);

    let last = 0;
    for (let i = 0; i < 5; i++) last = (await change('guess again')).status;
    expect(last).toBe(429);
  });
});

describe('deleting an account', () => {
  it('needs the phrase and the password', async () => {
    const { c, id } = await person('Careful');
    for (const body of [
      {},
      { password: PASSWORD },
      { confirm: 'yes', password: PASSWORD },
      { confirm: DELETE_ACCOUNT_PHRASE },
      { confirm: DELETE_ACCOUNT_PHRASE, password: 'not the password' },
    ])
      expect([400, 403]).toContain((await c.post('/api/account/delete', body)).status);
    expect(await exists(id)).toBe(true);
    expect((await c.get('/api/me')).status).toBe(200);
  });

  it('without a password, needs a recent sign-in', async () => {
    const { db } = h.api.ctx;
    const { c, id } = await person('Social');
    await db
      .update(account)
      .set({ providerId: 'google', password: null })
      .where(eq(account.userId, id));
    expect((await c.get('/api/account')).json).toEqual({ methods: ['google'] });
    const signedIn = (minutesAgo: number) =>
      db
        .update(session)
        .set({ createdAt: new Date(Date.now() - minutesAgo * 60_000) })
        .where(eq(session.userId, id));
    await signedIn(16);
    const refused = await c.post('/api/account/delete', { confirm: DELETE_ACCOUNT_PHRASE });
    expect([refused.status, refused.json.error.code]).toEqual([403, 'sign_in_again']);
    await signedIn(14);
    expect((await c.post('/api/account/delete', { confirm: DELETE_ACCOUNT_PHRASE })).status).toBe(
      200,
    );
    expect(await exists(id)).toBe(false);
  });

  it('removes the key, the rooms and their guests, and ends every session and socket', async () => {
    const { ctx } = h.api;
    const leaver = await person('Leaver');
    const host = await person('Host');
    await leaver.c.saveKey();
    const token = await connectEditor(leaver.c);
    expect(await library(token)).toBe(200);
    const { c: phone } = await signIn(leaver.email);

    const mine = await room(leaver.c);
    const theirs = await room(host.c);
    const guest = await guestIn(mine.shareToken);
    const both = await guestIn(mine.shareToken);
    await both.c.post('/api/pads/join-guest', { shareToken: theirs.shareToken, name: 'Both' });
    await leaver.c.post('/api/pads/join', { shareToken: theirs.shareToken });
    const guestSocket = await openEvents(guest.c, mine.id);
    const inTheirs = await openEvents(leaver.c, theirs.id);
    const doc = await openDoc(leaver.c, theirs.id);
    const hostSocket = await openEvents(host.c, theirs.id);
    inTheirs.s.send({ type: 'chat.send', text: 'hello', via: 'text' });
    await hostSocket.s.waitFor('message.created');

    const res = await leaver.c.post('/api/account/delete', CONFIRMED);
    expect(res.status, res.text).toBe(200);
    expect(leaver.c.cookies.has('better-auth.session_token')).toBe(false);

    expect(await exists(leaver.id)).toBe(false);
    expect((await phone.get('/api/me')).status).toBe(401);
    expect((await signIn(leaver.email)).status).toBe(401);
    expect(await library(token)).toBe(401);
    expect(await ctx.redis.keys(`*aikey:${leaver.id}`)).toEqual([]);
    expect(await ctx.db.select().from(pads).where(eq(pads.id, mine.id))).toEqual([]);
    expect(await exists(guest.id)).toBe(false);
    expect(await guestSocket.closed).toBe(4404);
    expect(await inTheirs.closed).toBe(1012);
    await until(() => doc.refused() > 0);
    doc.close();

    // Another host's room goes on, with what was said in it and the guest who is also there.
    expect(await exists(both.id)).toBe(true);
    expect(hostSocket.s.ws.readyState).toBe(WebSocket.OPEN);
    const [said] = await ctx.db.select().from(messages).where(eq(messages.padId, theirs.id));
    expect(said).toMatchObject({ text: 'hello', userId: null });
    hostSocket.s.close();
  });

  it('leaves nothing that is being made at the same moment', async () => {
    const { ctx } = h.api;
    const { c, id } = await person('Racer');
    const [deleted, ...made] = await Promise.all([
      c.post('/api/account/delete', CONFIRMED),
      c.put('/api/ai-key', {
        apiKey: 'sk-ant-api03-good-RACEKEY-4f9c2d1e8b7a6c5d4e3f2a1b0c9d8e7f',
      }),
      ...Array.from({ length: 5 }, () =>
        c.post('/api/pads', { language: 'python', problemSlug: 'two-sum' }),
      ),
    ]);
    expect(deleted.status).toBe(200);
    expect(made).toHaveLength(6);
    expect(await exists(id)).toBe(false);
    expect(await ctx.db.select().from(pads).where(eq(pads.ownerId, id))).toEqual([]);
    expect(await ctx.redis.keys(`*aikey:${id}`)).toEqual([]);
  });

  it('no table keeps a user from being deleted', async () => {
    const blocking = await h.api.ctx.db.execute(sql`
      select conrelid::regclass::text as "table" from pg_constraint
      where contype = 'f' and confrelid = '"user"'::regclass and confdeltype not in ('c', 'n')`);
    expect([...blocking]).toEqual([]);
  });
});
