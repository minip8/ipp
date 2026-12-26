import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { verification } from '@ipp/db';
import { eq } from '@ipp/db/orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_LIMITS } from '../src/config';
import { TEST_WEB_ORIGIN } from './helpers/env';
import { Client, flushRedis, type Harness, startApi, until } from './helpers/harness';

const PASSWORD = 'correct horse battery';
const NEW_PASSWORD = 'staple battery horse';

interface Sent {
  key: string | undefined;
  to: string[];
  text: string;
}

let h: Harness;
let mailServer: Server;
let sent: Sent[] = [];
/** The mail service answers only when this resolves. */
let mailHeld: Promise<void> = Promise.resolve();
let mailStatus = 200;
let ipCounter = 0;

beforeAll(async () => {
  await flushRedis();
  mailServer = createServer((req, res) => {
    let body = '';
    req.on('data', (d) => {
      body += d;
    });
    req.on('end', () => {
      sent.push({ key: req.headers.authorization, ...JSON.parse(body) });
      void mailHeld.then(() => res.writeHead(mailStatus).end('{}'));
    });
  });
  await new Promise<void>((r) => mailServer.listen(0, '127.0.0.1', r));
  const { port } = mailServer.address() as AddressInfo;
  h = await startApi({
    captureLogs: true,
    config: {
      mail: { apiUrl: `http://127.0.0.1:${port}/`, apiKey: 'mail-key', from: 'a@example.com' },
      google: { clientId: 'id', clientSecret: 'secret' },
    },
  });
});
afterAll(async () => {
  await h?.stop();
  mailServer?.close();
});
beforeEach(() => {
  h.api.ctx.config.limits = structuredClone(DEFAULT_LIMITS);
  sent = [];
  mailHeld = Promise.resolve();
  mailStatus = 200;
});

const client = () => new Client(h.base, `198.51.104.${++ipCounter}`);
const ask = (email: string) => client().post('/api/auth/request-password-reset', { email });
const reset = (token: string, newPassword = NEW_PASSWORD) =>
  client().post('/api/auth/reset-password', { token, newPassword });

async function person(name: string) {
  const c = client();
  return { c, ...(await c.signUp(name)) };
}

async function tokenFor(email: string) {
  const before = sent.length;
  expect((await ask(email)).status).toBe(200);
  await until(() => sent.length > before);
  const mail = sent.at(-1) as Sent;
  const link = new URL(/https?:\S+/.exec(mail.text)?.[0] ?? '');
  expect(link.origin + link.pathname).toBe(`${TEST_WEB_ORIGIN}/reset-password`);
  return { mail, token: link.searchParams.get('token') as string };
}

describe('asking for a reset', () => {
  it('mails only the address of an account, and the token is not kept or logged', async () => {
    const { email, id } = await person('Forgetful');
    const { mail, token } = await tokenFor(email.toUpperCase());
    expect(mail).toMatchObject({ key: 'Bearer mail-key', to: [email] });
    const [row] = await h.api.ctx.db.select().from(verification).where(eq(verification.value, id));
    expect(JSON.stringify(row)).not.toContain(token);
    expect(h.logs.join('')).not.toContain(token);
    expect(h.logs.join('')).not.toContain(email);
  });

  it('answers the same, and as soon, whether or not there is an account', async () => {
    const { email } = await person('Known');
    let release = () => {};
    mailHeld = new Promise((r) => {
      release = r;
    });
    const known = await ask(email);
    const unknown = await ask('nobody-here@example.com');
    expect(known.status).toBe(200);
    expect([unknown.status, unknown.text]).toEqual([known.status, known.text]);
    // The answer came although the mail service has not answered yet.
    await until(() => sent.length === 1);
    release();

    mailStatus = 500;
    expect((await ask(email)).text).toBe(known.text);
    await until(() => h.logs.some((l) => l.includes('password reset mail not sent')));

    // The limit is per address asked for, and says nothing either.
    for (const address of [email, 'nobody-here@example.com']) {
      let res = await ask(address);
      for (let i = 0; i < 3 && res.status === 200; i++) res = await ask(address);
      expect(res.status, address).toBe(429);
    }
  });

  it('never mails a guest', async () => {
    const { c } = await person('Host');
    const pad = (await c.post('/api/pads', { kind: 'room', language: 'python', blank: true })).json;
    const guest = client();
    await guest.post('/api/pads/join-guest', { shareToken: pad.shareToken, name: 'Casey' });
    const { email } = (await guest.get('/api/me')).json.user;
    await ask(email);
    // One that is mailed, asked for later. Mail of the test before may still arrive: look at whom.
    const marker = (await person('Marker')).email;
    await ask(marker);
    const mailed = (address: string) => sent.some((m) => m.to.includes(address));
    await until(() => mailed(marker));
    expect(mailed(email)).toBe(false);
  });

  it('is off, and says so, when no mail service is configured', async () => {
    const plain = await startApi({ config: { mail: null } });
    try {
      const c = new Client(plain.base, '198.51.104.250');
      expect((await c.get('/api/config')).json.passwordReset).toBe(false);
      expect((await c.post('/api/auth/request-password-reset', { email: 'a@b.co' })).status).toBe(
        404,
      );
    } finally {
      await plain.stop();
    }
    expect((await client().get('/api/config')).json.passwordReset).toBe(true);
  });
});

describe('resetting', () => {
  it('changes the password once, and ends sessions, editors and other links', async () => {
    const { c, email } = await person('Resetter');
    const start = (await client().post('/api/ext/connect', { label: 'VS Code' })).json;
    await c.post(`/api/editors/connect/${start.userCode}`, { approve: true });
    const editor = (await client().post('/api/ext/connect/token', { deviceCode: start.deviceCode }))
      .json.token as string;
    const library = async () =>
      (
        await client().req('GET', '/api/ext/library', undefined, {
          authorization: `Bearer ${editor}`,
        })
      ).status;
    expect(await library()).toBe(200);

    const waiting = (await client().post('/api/ext/connect', { label: 'VS Code' })).json;
    await c.post(`/api/editors/connect/${waiting.userCode}`, { approve: true });

    const { token: older } = await tokenFor(email);
    const { token } = await tokenFor(email);
    expect((await reset(token, 'short')).status).toBe(400);
    expect((await reset('made-up')).status).toBe(400);
    expect((await reset(token)).status).toBe(200);

    expect((await c.get('/api/me')).status).toBe(401);
    expect(await library()).toBe(401);
    expect(
      (await client().post('/api/ext/connect/token', { deviceCode: waiting.deviceCode })).json,
    ).toEqual({ status: 'denied' });
    expect((await reset(token, 'and once more')).status).toBe(400);
    expect((await reset(older, 'and once more')).status).toBe(400);
    const signIn = (password: string) =>
      client().post('/api/auth/sign-in/email', { email, password });
    expect((await signIn(PASSWORD)).status).toBe(401);
    expect((await signIn(NEW_PASSWORD)).status).toBe(200);
  });
});

describe('a social sign-in that fails', () => {
  it('comes back to the page it started on with the destination kept', async () => {
    const c = client();
    const page = `${TEST_WEB_ORIGIN}/sign-up?next=${encodeURIComponent('/connect?code=BCDF-2345')}`;
    const start = await c.post('/api/auth/sign-in/social', {
      provider: 'google',
      callbackURL: `${TEST_WEB_ORIGIN}/connect?code=BCDF-2345`,
      errorCallbackURL: page,
    });
    const state = new URL(start.json.url).searchParams.get('state');
    const res = await fetch(
      `${h.base}/api/auth/callback/google?error=access_denied&state=${state}`,
      {
        redirect: 'manual',
        headers: { cookie: [...c.cookies].map(([k, v]) => `${k}=${v}`).join('; ') },
      },
    );
    const back = new URL(res.headers.get('location') ?? '');
    expect(back.origin + back.pathname).toBe(`${TEST_WEB_ORIGIN}/sign-up`);
    expect(Object.fromEntries(back.searchParams)).toEqual({
      next: '/connect?code=BCDF-2345',
      error: 'access_denied',
    });
  });
});
