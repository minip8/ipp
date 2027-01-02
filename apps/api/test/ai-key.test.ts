import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { AiKeyStatus, PadDetail, Report } from '@ipp/contracts';
import { sql } from '@ipp/db/orm';
import { Redis } from 'ioredis';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AI_KEY_HKDF_INFO, decryptKey, deriveKeyEncryptionKey, encryptKey } from '../src/ai/keys';
import { loadConfig } from '../src/config';
import { defaultInterviewerFactory } from '../src/interviewer/wiring';
import { TEST_REDIS_URL } from './helpers/env';
import {
  Client,
  EventSocket,
  FakeInterviewer,
  flushRedis,
  type Harness,
  sleep,
  startApi,
  TEST_AI_KEY,
  TEST_AI_KEY_2,
  testConfig,
  until,
} from './helpers/harness';

let h: Harness;
let fake: FakeInterviewer;
let redis: Redis;
const seen: string[] = [];

beforeAll(async () => {
  await flushRedis();
  fake = new FakeInterviewer();
  h = await startApi({ fake, captureLogs: true });
  redis = new Redis(TEST_REDIS_URL);
});
afterAll(async () => {
  redis?.disconnect();
  await h?.stop();
});

let ipSeq = 1;
async function user(name: string) {
  const c = new Client(h.base, `192.0.2.${ipSeq++}`);
  const req = c.req.bind(c);
  c.req = async (...args: Parameters<Client['req']>) => {
    const res = await req(...args);
    seen.push(res.text);
    return res;
  };
  const { id } = await c.signUp(name);
  return { c, id };
}

async function openEvents(c: Client, padId: string) {
  const ws = await EventSocket.open(`${h.wsBase}/ws/pads/${padId}?ticket=${await c.ticket(padId)}`);
  return ws;
}

const rawRecord = (userId: string) => redis.get(`ipptest:aikey:${userId}`);

async function newPad(c: Client, interviewer: object = {}) {
  return (
    await c.post('/api/pads', {
      problemSlug: 'two-sum',
      language: 'python',
      interviewer: { enabled: true, ...interviewer },
    })
  ).json as { id: string; shareToken: string };
}

async function waitReport(c: Client, padId: string): Promise<Report> {
  let r = await c.get(`/api/pads/${padId}/report`);
  for (let i = 0; i < 100 && r.json.status === 'pending'; i++) {
    await sleep(50);
    r = await c.get(`/api/pads/${padId}/report`);
  }
  return Report.parse(r.json);
}

describe('encryption', () => {
  const kek = deriveKeyEncryptionKey('x'.repeat(40));

  it('is bound to the user, the secret and the purpose label', () => {
    const rec = encryptKey(kek, 'user-1', TEST_AI_KEY);
    expect(() => decryptKey(kek, 'user-2', rec)).toThrow();
    expect(() => decryptKey(deriveKeyEncryptionKey('y'.repeat(40)), 'user-1', rec)).toThrow();
    const tampered = { ...rec, ct: Buffer.from('x'.repeat(rec.ct.length)).toString('base64') };
    expect(() => decryptKey(kek, 'user-1', tampered)).toThrow();
    expect(AI_KEY_HKDF_INFO).toMatch(/api-key/);
    expect(kek.equals(Buffer.from('x'.repeat(40)).subarray(0, 32))).toBe(false);
  });
});

describe('key endpoints', () => {
  it('status, save, replace, delete; only the last four characters ever come back', async () => {
    const { c, id } = await user('Keeper');
    const empty = AiKeyStatus.parse((await c.get('/api/ai-key')).json);
    expect(empty).toMatchObject({ state: 'missing', last4: null, expiresAt: null, problem: null });
    expect(empty).toMatchObject({ model: 'claude-opus-5-5', ttlHours: 24, provider: null });

    const saved = await c.put('/api/ai-key', { apiKey: `  ${TEST_AI_KEY}\n` });
    expect(saved.status).toBe(200);
    const st = AiKeyStatus.parse(saved.json);
    expect(st).toMatchObject({
      state: 'active',
      provider: 'anthropic',
      last4: 'QWER',
      problem: null,
    });
    const ttl = Date.parse(st.expiresAt ?? '') - Date.now();
    expect(ttl).toBeGreaterThan(23.9 * 3600_000);
    expect(ttl).toBeLessThanOrEqual(24 * 3600_000);
    expect(h.verifier.calls.at(-1)).toBe(TEST_AI_KEY);

    const first = await rawRecord(id);
    expect(first).toBeTruthy();
    expect(first).not.toContain('TESTKEY');
    await c.put('/api/ai-key', { apiKey: TEST_AI_KEY });
    const second = await rawRecord(id);
    expect(JSON.parse(second ?? '{}').ct).not.toBe(JSON.parse(first ?? '{}').ct);
    expect(JSON.parse(second ?? '{}').id).not.toBe(JSON.parse(first ?? '{}').id);

    expect((await c.put('/api/ai-key', { apiKey: TEST_AI_KEY_2 })).json.last4).toBe('ZXCV');

    const del = await c.del('/api/ai-key');
    expect(del.status).toBe(200);
    expect(del.json.state).toBe('missing');
    expect(await rawRecord(id)).toBeNull();
    expect((await c.del('/api/ai-key')).json.state).toBe('missing');
  });

  it('rate limits saving per user and per address (it is not a key-checking oracle)', async () => {
    const l = h.api.ctx.config.limits.aiKeySave;
    const { c } = await user('Oracle');
    const before = h.verifier.calls.length;
    const statuses: number[] = [];
    for (let i = 0; i < l.userBurst.limit + 3; i++) {
      const res = await c.put('/api/ai-key', {
        apiKey: `sk-ant-api03-guess${i}-000000000000000000000000000000`,
      });
      statuses.push(res.status);
      if (res.status === 429) {
        expect(res.json.error.code).toBe('rate_limited');
        expect(res.json.error.retryAfter).toBeGreaterThan(0);
      }
    }
    expect(statuses.filter((s) => s === 422)).toHaveLength(l.userBurst.limit);
    expect(statuses.slice(l.userBurst.limit).every((s) => s === 429)).toBe(true);
    expect(h.verifier.calls.length - before).toBe(l.userBurst.limit);
    expect((await c.put('/api/ai-key', { apiKey: TEST_AI_KEY })).status).toBe(429);
    expect((await c.del('/api/ai-key')).status).toBe(200);

    const ip = '198.18.0.1';
    let accepted = 0;
    let limited = false;
    for (let n = 0; n < Math.ceil(l.ipBurst.limit / 2) + 2 && !limited; n++) {
      const u = new Client(h.base, ip);
      await u.signUp(`Sock${n}`);
      for (let i = 0; i < 2; i++) {
        const res = await u.put('/api/ai-key', { apiKey: TEST_AI_KEY });
        if (res.status === 429) limited = true;
        else accepted++;
      }
    }
    expect(limited).toBe(true);
    expect(accepted).toBe(l.ipBurst.limit);
  });
});

describe('whose key', () => {
  it('a pad runs on its owner key; collaborators use it and learn nothing about it', async () => {
    const owner = await user('Owner');
    const collab = await user('Collab');
    await owner.c.saveKey(TEST_AI_KEY);
    await collab.c.saveKey(TEST_AI_KEY_2);
    const pad = await newPad(owner.c);
    await collab.c.post('/api/pads/join', { shareToken: pad.shareToken });

    const detail = await collab.c.get(`/api/pads/${pad.id}`);
    expect(PadDetail.parse(detail.json)).toMatchObject({
      interviewerAvailable: true,
      interviewerKey: 'active',
    });
    expect(detail.text).not.toContain('QWER');
    expect((await collab.c.get('/api/ai-key')).json.last4).toBe('ZXCV');

    const ws = await openEvents(collab.c, pad.id);
    fake.keysUsed = [];
    ws.send({ type: 'chat.send', text: 'Is the array sorted?' });
    await ws.waitFor('message.created', (e) => e.message.role === 'interviewer');
    expect(fake.keysUsed).toEqual([TEST_AI_KEY]);
    seen.push(...ws.raw);
    ws.close();

    fake.keysUsed = [];
    const graded = await collab.c.post('/api/quiz/questions/tq-short/answers', {
      response: { type: 'short', text: 'Destructors release resources.' },
    });
    expect(graded.json.gradedBy).toBe('ai');
    expect(fake.keysUsed).toEqual([TEST_AI_KEY_2]);
  });

  it('without the owner key the interviewer is silent even if a collaborator has one', async () => {
    const owner = await user('NoKeyOwner');
    const collab = await user('KeyedCollab');
    await collab.c.saveKey(TEST_AI_KEY_2);
    const pad = await newPad(owner.c);
    await collab.c.post('/api/pads/join', { shareToken: pad.shareToken });
    expect((await collab.c.get(`/api/pads/${pad.id}`)).json).toMatchObject({
      interviewerAvailable: false,
      interviewerKey: 'missing',
    });
    const ws = await openEvents(collab.c, pad.id);
    fake.keysUsed = [];
    ws.send({ type: 'chat.send', text: 'hello?' });
    await ws.waitFor('message.created', (e) => e.message.role === 'candidate');
    await until(() => fake.of('candidate_message', pad.id).length === 1);
    await sleep(200);
    expect(fake.keysUsed).toEqual([]);
    expect(
      ws.events.some((e) => e.type === 'message.created' && e.message.role === 'interviewer'),
    ).toBe(false);
    seen.push(...ws.raw);
    ws.close();
  });
});

describe('without a key, and when Anthropic rejects it', () => {
  it('a key rejected at runtime: one notice, status "rejected", then silence', async () => {
    const owner = await user('Revoked');
    await owner.c.saveKey();
    const pad = await newPad(owner.c);
    const ws = await openEvents(owner.c, pad.id);
    fake.rejectNext = 'invalid';
    ws.send({ type: 'chat.send', text: 'first' });
    const notice = await ws.waitFor('message.created', (e) => e.message.role === 'interviewer');
    expect(notice.message.text).toMatch(/rejected/);
    expect((await ws.waitFor('interviewer.status')).key).toBe('rejected');

    const st = AiKeyStatus.parse((await owner.c.get('/api/ai-key')).json);
    expect(st).toMatchObject({
      state: 'rejected',
      last4: 'QWER',
      problem: 'invalid',
      expiresAt: null,
    });
    const rec = (await rawRecord(owner.id)) ?? '';
    expect(rec).not.toContain('"ct"');
    expect((await owner.c.get(`/api/pads/${pad.id}`)).json).toMatchObject({
      interviewerAvailable: false,
      interviewerKey: 'rejected',
    });

    fake.keysUsed = [];
    ws.send({ type: 'chat.send', text: 'second' });
    await until(() => fake.of('candidate_message', pad.id).length === 2);
    await sleep(200);
    expect(fake.keysUsed).toEqual([]);
    const interviewerMsgs = (await owner.c.get(`/api/pads/${pad.id}`)).json.messages.filter(
      (m: { role: string }) => m.role === 'interviewer',
    );
    expect(interviewerMsgs).toHaveLength(1);

    await owner.c.post(`/api/pads/${pad.id}/end`);
    expect((await waitReport(owner.c, pad.id)).assessmentUnavailable).toBe('key_rejected');

    await owner.c.saveKey(TEST_AI_KEY_2);
    expect((await owner.c.get('/api/ai-key')).json).toMatchObject({
      state: 'active',
      last4: 'ZXCV',
    });
    seen.push(...ws.raw);
    ws.close();
  });
});

describe('providers', () => {
  const OPENAI_KEY = 'sk-proj-good-OPENAIKEY-0123456789abcdefghijklmn-OPAI';

  it('a v2 record relabelled to another provider no longer decrypts (the provider is bound)', async () => {
    const { c, id } = await user('Relabel');
    await c.saveKey(OPENAI_KEY, 'openai');
    const rec = JSON.parse((await rawRecord(id)) ?? '{}');
    await redis.set(
      `ipptest:aikey:${id}`,
      JSON.stringify({ ...rec, provider: 'openrouter' }),
      'PX',
      60_000,
    );
    expect(await fake.deps.resolveKey({ userId: id })).toEqual({ ok: false, state: 'missing' });
    expect(await rawRecord(id)).toBeNull();
  });
});

describe('the key never leaks', () => {
  it('not in any response, WebSocket frame, log line or Postgres row', async () => {
    const needles = [
      TEST_AI_KEY,
      TEST_AI_KEY_2,
      'TESTKEY',
      'SECONDKEY',
      'OPENAIKEY',
      'GEMINIKEY',
      'ROUTERKEY',
    ];
    expect(seen.length).toBeGreaterThan(50);
    expect(h.logs.length).toBeGreaterThan(50);
    const haystacks: [string, string][] = [
      ['responses and frames', seen.join('\n')],
      ['logs', h.logs.join('\n')],
    ];
    const tables = await h.api.ctx.db.execute<{ table_name: string }>(
      sql`select table_name from information_schema.tables where table_schema = 'public'`,
    );
    for (const { table_name } of tables) {
      const rows = await h.api.ctx.db.execute<{ t: string | null }>(
        sql`select string_agg(x::text, E'\n') as t from ${sql.identifier(table_name)} x`,
      );
      haystacks.push([`table ${table_name}`, rows[0]?.t ?? '']);
    }
    expect(tables.length).toBeGreaterThan(10);
    for (const [where, text] of haystacks)
      for (const n of needles) expect(text.includes(n), `${n} found in ${where}`).toBe(false);
  });
});

describe('no operator key', () => {
  it('the API source never reads a provider key from the environment', () => {
    const root = join(import.meta.dirname, '../src');
    const files: string[] = [];
    const walk = (d: string) => {
      for (const f of readdirSync(d)) {
        const p = join(d, f);
        if (statSync(p).isDirectory()) walk(p);
        else if (p.endsWith('.ts')) files.push(p);
      }
    };
    walk(root);
    for (const f of files) {
      const src = readFileSync(f, 'utf8');
      expect(src, f).not.toMatch(/env(\.|\[['"])(ANTHROPIC|OPENAI|GEMINI|GOOGLE|OPENROUTER)/);
      expect(src, f).not.toMatch(/anthropicApiKey|apiKey:\s*config/);
    }
  });

  it('with ANTHROPIC_API_KEY / ANTHROPIC_KEY set, no model call is made without a user key, and user calls carry the user key', async () => {
    const OPERATOR = 'sk-ant-api03-OPERATOR-KEY-must-never-be-used-000000';
    const saved = { a: process.env.ANTHROPIC_API_KEY, b: process.env.ANTHROPIC_KEY };
    process.env.ANTHROPIC_API_KEY = OPERATOR;
    process.env.ANTHROPIC_KEY = OPERATOR;
    try {
      const config = loadConfig({ ...testConfig(), env: 'test' });
      expect(JSON.stringify(config)).not.toContain(OPERATOR);
      const calls: string[] = [];
      vi.stubGlobal('fetch', async (_url: unknown, init?: RequestInit) => {
        calls.push(JSON.stringify(Object.fromEntries(new Headers(init?.headers))));
        return new Response(
          JSON.stringify({ type: 'error', error: { type: 'overloaded_error', message: 'x' } }),
          { status: 529, headers: { 'content-type': 'application/json' } },
        );
      });
      let key:
        | { ok: true; keyId: string; provider: 'anthropic'; apiKey: string }
        | { ok: false; state: 'missing' } = {
        ok: false,
        state: 'missing',
      };
      const factory = defaultInterviewerFactory(config);
      const iv = factory({
        now: () => new Date(),
        resolveKey: async () => key,
        keyRejected: async () => {},
        loadContext: async () => {
          throw new Error('no pad');
        },
        saveMessage: async () => {
          throw new Error('no');
        },
        appendPrivateNote: async () => {},
        emit: () => {},
        checkBudget: async () => ({ ok: true }),
        log: { info() {}, warn() {}, error() {} },
      });
      const q = {
        id: 'q',
        topic: 't',
        subtopic: 's',
        difficulty: 'easy' as const,
        prompt: 'p',
        explanation: '',
        tags: [],
        companies: [],
        type: 'short' as const,
        reference: 'r',
        keyPoints: ['a'],
        hints: [],
        followUps: [],
      };
      expect(await iv.gradeShortAnswer('u', q, 'a')).toBeNull();
      iv.handle('11111111-1111-4111-8111-111111111111', { type: 'session_started' });
      await sleep(50);
      expect(calls).toEqual([]);

      key = { ok: true, keyId: 'k', provider: 'anthropic', apiKey: TEST_AI_KEY };
      expect(await iv.gradeShortAnswer('u', q, 'a')).toBeNull();
      expect(calls.length).toBeGreaterThan(0);
      for (const c of calls) {
        expect(c).toContain(TEST_AI_KEY);
        expect(c).not.toContain(OPERATOR);
      }
    } finally {
      vi.unstubAllGlobals();
      for (const [k, v] of [
        ['ANTHROPIC_API_KEY', saved.a],
        ['ANTHROPIC_KEY', saved.b],
      ] as const) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  });
});
