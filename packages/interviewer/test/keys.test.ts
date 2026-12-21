import { describe, expect, it } from 'vitest';
import { ClientCache } from '../src/interviewer';
import {
  anthropicClient,
  classifyError,
  type ModelClient,
  scrubSecrets,
  verifyApiKey,
} from '../src/model';
import { FakeModel, harness, TEST_KEY } from './harness';

describe('key rejected while in use', () => {
  const refuse = () => ({
    error: 'permanent' as const,
    keyFailure: 'invalid' as const,
    status: 401,
  });

  it('posts one clear notice, reports the key, then stays silent', async () => {
    const model = new FakeModel(refuse);
    const h = harness({ model });
    await h.start();
    expect(h.rejected).toEqual([{ scope: { padId: h.padId }, keyId: 'k1', problem: 'invalid' }]);
    expect(h.saved).toHaveLength(1);
    expect(h.saved[0]?.text).toMatch(/rejected the API key/);
    expect(h.saved[0]?.text).toMatch(/AI key/);
    const calls = model.calls.length;
    await h.say('are you there?');
    await h.say('hello?');
    await h.type(20);
    await h.advance(300);
    expect(model.calls.length).toBe(calls);
    expect(h.saved).toHaveLength(1);
    expect(h.rejected).toHaveLength(1);
    expect(JSON.stringify(h.logs)).not.toContain(TEST_KEY);
    expect(h.iv.cachedClients()).toBe(0);
  });

  it('a new key brings the interviewer back; a second rejection gets its own notice', async () => {
    let fail = true;
    const model = new FakeModel((req) =>
      fail ? refuse() : req.purpose === 'decision' ? '{}' : 'Back again.',
    );
    const h = harness({ model, greeted: true });
    await h.say('hi');
    expect(h.saved.map((m) => m.text)).toEqual([expect.stringMatching(/rejected/)]);
    fail = false;
    h.key = { ok: true, keyId: 'k2', provider: 'anthropic', apiKey: `${TEST_KEY}-2` };
    await h.say('hi again');
    expect(h.replies().at(-1)?.text).toBe('Back again.');
    fail = true;
    await h.say('and again');
    expect(h.saved.filter((m) => /rejected/.test(m.text))).toHaveLength(2);
    expect(h.rejected.map((r) => r.keyId)).toEqual(['k1', 'k2']);
  });
});

describe('client cache', () => {
  const fake = (): ModelClient => new FakeModel();

  it('one client per key id and model, LRU-bounded, dropped when idle or on request', async () => {
    const made: string[] = [];
    const cache = new ClientCache(
      (k, model) => {
        made.push(`${k.apiKey}/${model}`);
        return fake();
      },
      3,
      50,
    );
    const key = (id: string) => ({
      ok: true as const,
      keyId: id,
      provider: 'anthropic' as const,
      apiKey: `k${id}`,
    });
    const a = cache.get(key('a'), 'm');
    expect(cache.get(key('a'), 'm')).toBe(a);
    expect(cache.get(key('a'), 'other')).not.toBe(a);
    cache.get(key('b'), 'm');
    cache.get(key('c'), 'm');
    expect(cache.size).toBe(3);
    cache.get(key('a'), 'm');
    expect(made).toEqual(['ka/m', 'ka/other', 'kb/m', 'kc/m', 'ka/m']);
    cache.drop('a');
    expect(cache.size).toBe(2);
    await new Promise((r) => setTimeout(r, 80));
    cache.sweep();
    expect(cache.size).toBe(0);
  });
});

describe('classifying Anthropic errors', () => {
  it('scrubs anything that looks like a key from messages', () => {
    expect(scrubSecrets(`bad key ${TEST_KEY} here`)).toBe('bad key sk-ant-[redacted] here');
    expect(classifyError(new Error(`boom ${TEST_KEY}`)).message).not.toContain(TEST_KEY);
  });
});

describe('no operator key', () => {
  it('a client is never built without an explicit key (the SDK would read the env)', () => {
    const before = process.env.ANTHROPIC_API_KEY;
    process.env.ANTHROPIC_API_KEY = 'sk-ant-operator-000000000000000000';
    try {
      expect(() => anthropicClient('')).toThrow(/no API key/);
      expect(() => anthropicClient('   ')).toThrow(/no API key/);
      expect(anthropicClient(TEST_KEY).apiKey).toBe(TEST_KEY);
    } finally {
      if (before === undefined) delete process.env.ANTHROPIC_API_KEY;
      else process.env.ANTHROPIC_API_KEY = before;
    }
  });
});

describe('verifyApiKey', () => {
  function fakeFetch(status: number, body: object) {
    const seen: { url: string; key: string | null; body: unknown }[] = [];
    const f = (async (url: string | URL | Request, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      seen.push({
        url: String(url),
        key:
          headers.get('x-api-key') ?? headers.get('authorization')?.replace(/^Bearer /, '') ?? null,
        body: JSON.parse(String(init?.body)),
      });
      return new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json', 'request-id': 'req_1' },
      });
    }) as typeof fetch;
    return { f, seen };
  }

  it('maps refusals to problems and outages to unverifiable', async () => {
    const r401 = fakeFetch(401, {
      type: 'error',
      error: { type: 'authentication_error', message: 'invalid x-api-key' },
    });
    expect(await verifyApiKey(TEST_KEY, 'm', { fetch: r401.f })).toEqual({
      ok: false,
      problem: 'invalid',
    });
    const r529 = fakeFetch(529, {
      type: 'error',
      error: { type: 'overloaded_error', message: '' },
    });
    expect(await verifyApiKey(TEST_KEY, 'm', { fetch: r529.f })).toEqual({
      ok: false,
      problem: 'unverifiable',
    });
    expect(r529.seen).toHaveLength(1);
    const down = (async () => {
      throw new TypeError('fetch failed');
    }) as unknown as typeof fetch;
    expect(await verifyApiKey(TEST_KEY, 'm', { fetch: down })).toEqual({
      ok: false,
      problem: 'unverifiable',
    });
  });
});
