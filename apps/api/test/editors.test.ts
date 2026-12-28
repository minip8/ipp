import { randomUUID } from 'node:crypto';
import {
  type ClaimEditorTokenResponse,
  EditorAttempts,
  EditorProblemResponse,
  LocalRunDay,
  ProblemProgress,
  type StartEditorConnectResponse,
} from '@ipp/contracts';
import { messages, pads, padUpdates, problems } from '@ipp/db';
import { eq } from '@ipp/db/orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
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
  h.api.ctx.config.limits.editorConnect.ipBurst.limit = 1000;
});

const SLUG = 'two-sum';

async function account(name: string) {
  const c = new Client(h.base, `198.51.101.${++ipCounter}`);
  const me = await c.signUp(name);
  return { c, id: me.id };
}

/** An editor sends no cookie and no Origin. */
async function ext(method: string, path: string, token?: string, body?: unknown) {
  const res = await fetch(`${h.base}/api${path}`, {
    method,
    headers: {
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, text, json: text ? JSON.parse(text) : null };
}

const start = async () =>
  (await ext('POST', '/ext/connect', undefined, { label: 'VS Code' }))
    .json as StartEditorConnectResponse;
const claim = async (deviceCode: string) =>
  (await ext('POST', '/ext/connect/token', undefined, { deviceCode }))
    .json as ClaimEditorTokenResponse;

async function connect(c: Client): Promise<string> {
  const { userCode, deviceCode } = await start();
  const ok = await c.post(`/api/editors/connect/${userCode}`, { approve: true });
  expect(ok.status, ok.text).toBe(200);
  const got = await claim(deviceCode);
  if (got.status !== 'approved') throw new Error(got.status);
  return got.token;
}

const run = (over: object = {}) => ({
  id: randomUUID(),
  problemSlug: SLUG,
  mode: 'submit',
  language: 'python',
  verdict: 'accepted',
  passed: 3,
  total: 3,
  timeMs: 1.5,
  ranAt: new Date().toISOString(),
  source: 'class Solution: pass',
  ...over,
});
const progress = async (c: Client) =>
  ProblemProgress.parse((await c.get('/api/progress/problems')).json);

describe('connecting an editor', () => {
  it('hands the token over once, and only after an account approves', async () => {
    const { c, id } = await account('Ann');
    const { userCode, deviceCode } = await start();
    expect((await claim(deviceCode)).status).toBe('pending');
    // The short code is on screen: it must not be enough to collect the token.
    expect((await claim(userCode)).status).toBe('expired');
    expect(
      (await ext('POST', `/editors/connect/${userCode}`, undefined, { approve: true })).status,
    ).toBe(401);

    const both = await Promise.all([
      c.post(`/api/editors/connect/${userCode}`, { approve: true }),
      c.post(`/api/editors/connect/${userCode}`, { approve: true }),
    ]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 404]);
    const claims = await Promise.all([claim(deviceCode), claim(deviceCode)]);
    expect(claims.map((r) => r.status).sort()).toEqual(['approved', 'expired']);
    const got = claims.find((r) => r.status === 'approved');
    expect(got).toMatchObject({ user: { id } });
  });

  it('gives nothing when refused', async () => {
    const { c } = await account('Ben');
    const { userCode, deviceCode } = await start();
    await c.post(`/api/editors/connect/${userCode}`, { approve: false });
    expect((await claim(deviceCode)).status).toBe('denied');
    expect((await c.get('/api/editors')).json).toEqual([]);
  });
});

describe('what a token opens', () => {
  it('is refused everywhere but /ext, and a browser session is refused there', async () => {
    const { c } = await account('Cat');
    const token = await connect(c);
    expect((await ext('GET', '/ext/library', token)).status).toBe(200);
    for (const path of ['/me', '/pads', '/editors', '/ai-key', '/progress/problems'])
      expect((await ext('GET', path, token)).status, path).toBe(401);
    expect((await c.get('/api/ext/library')).status).toBe(401);
    expect((await c.get(`/api/ext/problems/${SLUG}`)).status).toBe(401);
  });

  it('stops working when its owner revokes it, and only its owner can', async () => {
    const ann = await account('Dan');
    const eve = await account('Eve');
    const token = await connect(ann.c);
    const [editor] = (await ann.c.get('/api/editors')).json;
    expect(JSON.stringify(editor)).not.toContain(token);
    await eve.c.del(`/api/editors/${editor.id}`);
    expect((await ext('GET', '/ext/library', token)).status).toBe(200);
    await ann.c.del(`/api/editors/${editor.id}`);
    expect((await ext('GET', '/ext/library', token)).status).toBe(401);
  });
});

describe('problems', () => {
  it('come with hidden tests and never with reference solutions', async () => {
    const { c } = await account('Fay');
    const token = await connect(c);
    const secret = 'REFERENCE-SOLUTION-MARKER';
    const { db } = h.api.ctx;
    const [row] = await db.select().from(problems).where(eq(problems.slug, SLUG));
    await db
      .update(problems)
      .set({ referenceSolutions: { python: secret } })
      .where(eq(problems.slug, SLUG));
    const res = await ext('GET', `/ext/problems/${SLUG}`, token);
    await db
      .update(problems)
      .set({ referenceSolutions: row?.referenceSolutions ?? {} })
      .where(eq(problems.slug, SLUG));
    expect(res.text).not.toContain(secret);
    expect(res.text).not.toContain('referenceSolutions');
    const { version, problem } = EditorProblemResponse.parse(res.json);
    expect(problem?.tests.some((t) => t.hidden)).toBe(true);
    const again = await ext('GET', `/ext/problems/${SLUG}?have=${version}`, token);
    expect(again.json).toEqual({ version, problem: null });
  });

  it('name no company, which a released editor could not read', async () => {
    const { c } = await account('Hal');
    const token = await connect(c);
    const { db } = h.api.ctx;
    const [row] = await db.select().from(problems).where(eq(problems.slug, SLUG));
    await db
      .update(problems)
      .set({ companies: [{ company: 'google', round: 'interview', match: 'reported' }] })
      .where(eq(problems.slug, SLUG));
    const library = await ext('GET', '/ext/library', token);
    const one = await ext('GET', `/ext/problems/${SLUG}`, token);
    await db
      .update(problems)
      .set({ companies: row?.companies ?? [] })
      .where(eq(problems.slug, SLUG));
    expect(library.json.problems.length).toBeGreaterThan(0);
    for (const p of library.json.problems) expect(p.companies).toEqual([]);
    expect(one.json.problem.companies).toEqual([]);
  });

  it('are refused to the candidate of a live interview on them, not to its host', async () => {
    const host = await account('Host');
    const cand = await account('Candidate');
    const room = await host.c.post('/api/pads', {
      kind: 'room',
      language: 'python',
      problemSlug: SLUG,
    });
    await cand.c.post('/api/pads/join', { shareToken: room.json.shareToken });
    const candToken = await connect(cand.c);
    expect((await ext('GET', `/ext/problems/${SLUG}`, candToken)).status).toBe(409);
    expect((await ext('GET', `/ext/problems/${SLUG}`, await connect(host.c))).status).toBe(200);
    await host.c.post(`/api/pads/${room.json.id}/end`);
    expect((await ext('GET', `/ext/problems/${SLUG}`, candToken)).status).toBe(200);
  });
});

describe('local runs', () => {
  it('solve a problem once however often they are sent', async () => {
    const { c } = await account('Gus');
    const token = await connect(c);
    await ext('POST', '/ext/runs', token, run({ mode: 'samples' }));
    expect(await progress(c)).toMatchObject([{ slug: SLUG, status: 'attempted' }]);
    const solve = run();
    const sent = await Promise.all([1, 2, 3].map(() => ext('POST', '/ext/runs', token, solve)));
    expect(sent.map((r) => r.status)).toEqual([200, 200, 200]);
    expect(await progress(c)).toMatchObject([{ slug: SLUG, status: 'solved' }]);
    expect((await c.get(`/api/problems/${SLUG}/local-runs`)).json).toHaveLength(2);
  });

  it('belong to one user, even when another sends the same id', async () => {
    const a = await account('Hal');
    const b = await account('Ivy');
    const mine = run({ source: 'mine' });
    await ext('POST', '/ext/runs', await connect(a.c), mine);
    await ext('POST', '/ext/runs', await connect(b.c), { ...mine, source: 'theirs' });
    expect((await a.c.get(`/api/local-runs/${mine.id}`)).json.source).toBe('mine');
    expect((await b.c.get(`/api/local-runs/${mine.id}`)).json.source).toBe('theirs');
    await b.c.del(`/api/local-runs/${mine.id}`);
    expect(await progress(b.c)).toEqual([]);
    expect(await progress(a.c)).toHaveLength(1);
  });

  it('refuses what cannot be true, and a clock from the future', async () => {
    const { c } = await account('Jan');
    const token = await connect(c);
    const send = (over: object) => ext('POST', '/ext/runs', token, run(over));
    expect((await send({ passed: 2 })).status).toBe(400);
    expect((await send({ source: 'a\0b' })).status).toBe(400);
    expect((await send({ source: 'é'.repeat(40_000) })).status).toBe(413);
    expect((await send({ problemSlug: 'no-such-problem' })).json.error.code).toBe(
      'unknown_problem',
    );
    expect((await send({ source: '\u0001'.repeat(60_000) })).status).toBe(200);
    await send({ ranAt: '2999-01-01T00:00:00Z' });
    const [p] = await progress(c);
    expect(new Date(p?.lastActivityAt ?? 0).getTime()).toBeLessThanOrEqual(Date.now());
  });

  it('make one row per problem and day of the user, with the best result', async () => {
    const a = await account('Kim');
    const b = await account('Lee');
    const token = await connect(a.c);
    const send = (over: object) => ext('POST', '/ext/runs', token, run(over));
    // 23:30 and 00:30 in Sydney's summer, one UTC day.
    await send({ ranAt: '2026-01-10T12:30:00Z', verdict: 'wrong_answer', passed: 2 });
    await send({ ranAt: '2026-01-10T13:30:00Z' });
    await send({ ranAt: '2026-01-10T13:40:00Z', verdict: 'wrong_answer', passed: 0 });
    await send({ ranAt: '2026-01-10T13:50:00Z', mode: 'samples' });
    await ext('POST', '/ext/runs', await connect(b.c), run({ ranAt: '2026-01-10T13:55:00Z' }));

    const days = async (c: Client, q: string) =>
      z.array(LocalRunDay).parse((await c.get(`/api/local-runs/days${q}`)).json);
    expect(await days(a.c, '?offsetMin=660')).toMatchObject([
      {
        day: '2026-01-11',
        lastRanAt: '2026-01-10T13:50:00.000Z',
        best: { mode: 'submit', verdict: 'accepted', passed: 3 },
      },
      { day: '2026-01-10', best: { verdict: 'wrong_answer', passed: 2 } },
    ]);
    expect(await days(a.c, '')).toHaveLength(1);
    expect(await days(b.c, '')).toMatchObject([{ lastRanAt: '2026-01-10T13:55:00.000Z' }]);
    expect((await a.c.get('/api/local-runs/days?offsetMin=9999')).status).toBe(400);
  });
});

describe('continuing a run on the website', () => {
  const own = 'class Solution:\r\n    mine = 1\r\n';
  const padsOf = async (c: Client) => (await c.get('/api/pads')).json as { id: string }[];

  it('makes a solo pad that starts from the code of the run', async () => {
    const { c } = await account('Mia');
    const mine = run({ source: own });
    await ext('POST', '/ext/runs', await connect(c), mine);
    const res = await c.post(`/api/local-runs/${mine.id}/continue`);
    expect(res.status, res.text).toBe(200);
    const texts = await h.api.ctx.collab.readTexts(res.json.id);
    expect(texts.code.python).toBe('class Solution:\n    mine = 1\n');
    expect(texts.code.cpp).not.toBe('');
    expect(await padsOf(c)).toMatchObject([
      { id: res.json.id, solo: true, problemSlug: SLUG, language: 'python', status: 'active' },
    ]);
    // The replay starts from an empty document, so the code must be in its history.
    const history = await h.api.ctx.db
      .select({ seq: padUpdates.seq })
      .from(padUpdates)
      .where(eq(padUpdates.padId, res.json.id));
    expect(history).toEqual([{ seq: 1 }]);
  });

  it('is only for the one who ran it', async () => {
    const a = await account('Ned');
    const b = await account('Oda');
    const mine = run({ source: own });
    await ext('POST', '/ext/runs', await connect(a.c), mine);
    expect((await b.c.post(`/api/local-runs/${mine.id}/continue`)).status).toBe(404);
    expect(await padsOf(b.c)).toEqual([]);

    const room = await a.c.post('/api/pads', { kind: 'room', language: 'python', blank: true });
    const guest = new Client(h.base, `198.51.101.${++ipCounter}`);
    await guest.post('/api/pads/join-guest', { shareToken: room.json.shareToken, name: 'Pia' });
    expect((await guest.post(`/api/local-runs/${mine.id}/continue`)).status).toBe(403);
    expect((await guest.get('/api/local-runs/days')).status).toBe(403);
  });

  it('refuses a problem that was retired', async () => {
    const { c } = await account('Quy');
    const mine = run({ source: own });
    await ext('POST', '/ext/runs', await connect(c), mine);
    const { db } = h.api.ctx;
    await db.update(problems).set({ active: false }).where(eq(problems.slug, SLUG));
    const res = await c.post(`/api/local-runs/${mine.id}/continue`);
    await db.update(problems).set({ active: true }).where(eq(problems.slug, SLUG));
    expect(res.status).toBe(404);
    expect(await padsOf(c)).toEqual([]);
  });
});

describe('the code of website attempts', () => {
  const attemptsOf = async (token: string) => {
    const res = await ext('GET', `/ext/problems/${SLUG}/attempts`, token);
    expect(res.status, res.text).toBe(200);
    return EditorAttempts.parse(res.json).attempts;
  };
  /** A solo pad with this code in it. */
  const attempt = async (c: Client, token: string, source: string) => {
    const mine = run({ source });
    await ext('POST', '/ext/runs', token, mine);
    return (await c.post(`/api/local-runs/${mine.id}/continue`)).json.id as string;
  };

  it('is the newest of each language, without starter code, and only their own', async () => {
    const a = await account('Rae');
    const b = await account('Sol');
    const token = await connect(a.c);
    expect(await attemptsOf(token)).toEqual([]);
    await attempt(a.c, token, 'first = 1\n');
    await attempt(a.c, token, 'second = 2\n');
    expect(await attemptsOf(token)).toMatchObject([{ language: 'python', source: 'second = 2\n' }]);
    expect(await attemptsOf(await connect(b.c))).toEqual([]);
    expect((await a.c.get(`/api/ext/problems/${SLUG}/attempts`)).status).toBe(401);
  });

  it('is never that of an interview or a room', async () => {
    const { c } = await account('Tam');
    const token = await connect(c);
    const spoken = await attempt(c, token, 'in_an_interview = 1\n');
    await h.api.ctx.db
      .insert(messages)
      .values({ padId: spoken, role: 'interviewer', kind: 'chat', text: 'Hello' });
    const room = await attempt(c, token, 'in_a_room = 1\n');
    await h.api.ctx.db.update(pads).set({ kind: 'room' }).where(eq(pads.id, room));
    expect(await attemptsOf(token)).toEqual([]);
  });
});
