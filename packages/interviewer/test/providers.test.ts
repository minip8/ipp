import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { ModelError, scrubSecrets } from '../src/model';
import { classifyOpenAI, createModelClient, PROVIDERS } from '../src/providers';
import { FakeModel, harness, speak } from './harness';

const OPENAI_KEY = 'sk-proj-TESTopenaiKEY-0123456789abcdefghijklmnop';
const GEMINI_KEY = 'AIzaSyTESTgeminiKEY_0123456789abcdefghi';
const OPENROUTER_KEY = 'sk-or-v1-0123456789abcdef0123456789abcdef0123456789abcdef0123456789ab';

type Seen = { url: string; headers: Headers; body: Record<string, unknown> | null };

function fakeFetch(respond: (req: Seen, n: number) => Response | Promise<Response>) {
  const seen: Seen[] = [];
  const f = (async (url: string | URL | Request, init?: RequestInit) => {
    const req: Seen = {
      url: String(url),
      headers: new Headers(init?.headers),
      body: init?.body ? JSON.parse(String(init.body)) : null,
    };
    seen.push(req);
    const signal = init?.signal;
    if (signal?.aborted) throw new DOMException('aborted', 'AbortError');
    return respond(req, seen.length);
  }) as typeof fetch;
  return { f, seen };
}

function sse(text: string, opts: { finish?: string; refusal?: string; cached?: number } = {}) {
  const lines: string[] = [];
  const chunk = (o: object) => lines.push(`data: ${JSON.stringify(o)}\n\n`);
  chunk({ model: 'gpt-test-2026', choices: [{ index: 0, delta: { role: 'assistant' } }] });
  for (const part of text.match(/.{1,4}/gs) ?? [])
    chunk({ model: 'gpt-test-2026', choices: [{ index: 0, delta: { content: part } }] });
  if (opts.refusal) chunk({ choices: [{ index: 0, delta: { refusal: opts.refusal } }] });
  chunk({ choices: [{ index: 0, delta: {}, finish_reason: opts.finish ?? 'stop' }] });
  chunk({
    choices: [],
    usage: {
      prompt_tokens: 120,
      completion_tokens: 9,
      prompt_tokens_details: { cached_tokens: opts.cached ?? 100 },
    },
  });
  lines.push('data: [DONE]\n\n');
  return new Response(lines.join(''), { headers: { 'content-type': 'text/event-stream' } });
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const request = (extra: Record<string, unknown> = {}) => ({
  purpose: 'decision' as const,
  system: [
    { type: 'text' as const, text: 'core', cache_control: { type: 'ephemeral' as const } },
    { type: 'text' as const, text: 'problem' },
  ],
  messages: [
    { role: 'user' as const, content: 'data' },
    { role: 'assistant' as const, content: [{ type: 'text' as const, text: 'said' }] },
    { role: 'user' as const, content: 'more data' },
    { role: 'system' as const, content: 'task' },
  ],
  effort: 'low' as const,
  maxTokens: 1000,
  timeoutMs: 5000,
  ...extra,
});

const openai = (f: typeof fetch, model = 'gpt-test') =>
  createModelClient('openai', OPENAI_KEY, model, { fetch: f });

describe('OpenAI-compatible client', () => {
  it('streams text, sends effort, structured output and the operator channel; reads usage', async () => {
    const { f, seen } = fakeFetch(() => sse('{"ok":true}'));
    const deltas: string[] = [];
    const res = await openai(f).call(
      request({ schema: z.object({ ok: z.boolean() }), onText: (d: string) => deltas.push(d) }),
    );
    expect(res.text).toBe('{"ok":true}');
    expect(deltas.join('')).toBe('{"ok":true}');
    expect(res).toMatchObject({ refused: false, stopReason: 'stop', model: 'gpt-test-2026' });
    expect(res.usage).toEqual({
      inputTokens: 20,
      outputTokens: 9,
      cacheReadInputTokens: 100,
      cacheCreationInputTokens: 0,
    });
    expect(res.ttftMs).not.toBeNull();

    const req = seen[0] as Seen;
    expect(req.url).toBe('https://api.openai.com/v1/chat/completions');
    expect(req.headers.get('authorization')).toBe(`Bearer ${OPENAI_KEY}`);
    const body = req.body as Record<string, unknown>;
    expect(body).toMatchObject({
      model: 'gpt-test',
      stream: true,
      reasoning_effort: 'low',
      max_completion_tokens: 1000,
      stream_options: { include_usage: true, include_obfuscation: false },
    });
    expect(body.messages).toEqual([
      { role: 'developer', content: 'core\n\nproblem' },
      { role: 'user', content: 'data' },
      { role: 'assistant', content: 'said' },
      { role: 'user', content: 'more data' },
      { role: 'developer', content: 'task' },
    ]);
    const format = body.response_format as {
      type: string;
      json_schema: {
        strict: boolean;
        schema: { additionalProperties: boolean; required: string[] };
      };
    };
    expect(format.type).toBe('json_schema');
    expect(format.json_schema.strict).toBe(true);
    expect(format.json_schema.schema).toMatchObject({
      additionalProperties: false,
      required: ['ok'],
    });
  });

  it('Gemini and OpenRouter: fixed hosts, their effort parameter, system role kept', async () => {
    const { f, seen } = fakeFetch(() => sse('hi'));
    await createModelClient('gemini', GEMINI_KEY, 'gemini-x', { fetch: f }).call(request());
    await createModelClient('openrouter', OPENROUTER_KEY, 'vendor/model', { fetch: f }).call(
      request({ effort: 'high' }),
    );
    expect(seen[0]?.url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    );
    expect(seen[0]?.body).toMatchObject({ reasoning_effort: 'low', max_tokens: 1000 });
    expect(seen[0]?.body).not.toHaveProperty('max_completion_tokens');
    const messages = (seen[0]?.body?.messages ?? []) as { role: string }[];
    expect(messages[0]?.role).toBe('system');
    expect(seen[1]?.url).toBe('https://openrouter.ai/api/v1/chat/completions');
    expect(seen[1]?.body).toMatchObject({ reasoning: { effort: 'high' } });
    expect(seen[1]?.body).not.toHaveProperty('reasoning_effort');
  });

  it('retries transient failures, not key failures', async () => {
    const flaky = fakeFetch((_r, n) =>
      n === 1 ? json(503, { error: { message: 'busy' } }) : sse('ok'),
    );
    expect((await openai(flaky.f).call(request())).text).toBe('ok');
    expect(flaky.seen).toHaveLength(2);
    const bad = fakeFetch(() => json(401, { error: { message: 'Incorrect API key provided' } }));
    await expect(openai(bad.f).call(request())).rejects.toMatchObject({
      kind: 'permanent',
      status: 401,
      keyFailure: 'invalid',
    });
    expect(bad.seen).toHaveLength(1);
  });
});

describe('error classification per provider', () => {
  const pe = (
    o: Partial<{ message: string; code: string; type: string; status: string }> = {},
  ) => ({
    message: o.message ?? '',
    code: o.code ?? null,
    type: o.type ?? null,
    status: o.status ?? null,
    reasons: [] as string[],
    param: null,
  });

  it.each([
    [401, pe({ message: 'Incorrect API key provided' }), 'invalid', false],
    [403, pe({ message: 'Country, region, or territory not supported' }), 'permission', false],
    [404, pe({ code: 'model_not_found' }), 'permission', true],
    [429, pe({ type: 'insufficient_quota', code: 'credit_balance_exhausted' }), 'billing', false],
    [429, pe({ code: 'organization_spend_limit_exceeded' }), 'spend_limit', false],
    [429, pe({ code: 'project_spend_limit_exceeded' }), 'spend_limit', false],
    [429, pe({ message: 'Rate limit reached for requests' }), 'rate_limited', false],
    [500, pe(), undefined, false],
  ])('OpenAI %i %j -> %s', (status, e, expected, model) => {
    const f = classifyOpenAI(status, e);
    expect(f.keyFailure).toBe(expected);
    expect(!!f.modelUnavailable).toBe(model);
  });

  it('scrubs every supported key shape', () => {
    for (const k of [OPENAI_KEY, GEMINI_KEY, OPENROUTER_KEY, 'sk-svcacct-abcdefghijklmnop1234'])
      expect(scrubSecrets(`oops ${k} there`)).not.toContain(k);
    expect(scrubSecrets(`Authorization: Bearer ${OPENAI_KEY}`)).not.toContain('TESTopenai');
    const e = new ModelError('permanent', `bad ${GEMINI_KEY}`);
    expect(e.message).not.toContain(GEMINI_KEY);
  });
});

describe('defaults', () => {
  it('base URLs are fixed https endpoints of the provider', () => {
    expect(Object.values(PROVIDERS).map((p) => new URL(p.baseURL).protocol)).toEqual([
      'https:',
      'https:',
      'https:',
      'https:',
    ]);
  });
});

describe('a chosen model the provider refuses', () => {
  function modelAware(refuse: Set<string>) {
    const calls: { model: string; purpose: string }[] = [];
    const make = (_k: unknown, model: string) => {
      const inner = new FakeModel((req) =>
        req.purpose === 'decision'
          ? speak('Take a look at the edge cases.')
          : `Reply from ${model}.`,
      );
      return {
        model,
        async call(req: Parameters<FakeModel['call']>[0]) {
          calls.push({ model, purpose: req.purpose });
          if (refuse.has(model))
            throw new ModelError(
              'permanent',
              'key refused (permission, 404)',
              404,
              'permission',
              true,
            );
          return inner.call(req);
        },
      };
    };
    return { calls, make };
  }

  it('falls back to the default for the pad, keeps the key, and says so once', async () => {
    const m = modelAware(new Set(['claude-gone']));
    const unavailable: unknown[] = [];
    const h = harness({
      greeted: true,
      settings: { model: { provider: 'anthropic', id: 'claude-gone' } },
      clientFor: m.make,
      modelUnavailable: (padId, model) => unavailable.push({ padId, model }),
    });
    await h.say('Is the input sorted?');
    expect(h.rejected).toEqual([]);
    expect(h.key.ok).toBe(true);
    expect(unavailable).toEqual([
      { padId: h.padId, model: { provider: 'anthropic', id: 'claude-gone' } },
    ]);
    const texts = h.saved.map((s) => s.text);
    expect(texts[0]).toMatch(/claude-gone.*isn't available.*fake-model/s);
    expect(texts[1]).toBe('Reply from fake-model.');
    await h.say('And duplicates?');
    expect(h.saved.filter((s) => /isn't available/.test(s.text))).toHaveLength(1);
    expect(m.calls.map((c) => c.model)).toEqual(['claude-gone', 'fake-model', 'fake-model']);
    expect(h.usage.every((u) => u.model === 'fake-model')).toBe(true);
  });

  it('the default model refused is still a key problem (the key cannot do anything useful)', async () => {
    const m = modelAware(new Set(['fake-model']));
    const h = harness({ greeted: true, clientFor: m.make });
    await h.say('hello');
    expect(h.rejected).toEqual([{ scope: { padId: h.padId }, keyId: 'k1', problem: 'permission' }]);
  });
});
