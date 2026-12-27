import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadProblem } from '@ipp/content';
import type { RecordLocalRunRequest } from '@ipp/contracts';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { siteOrigin } from '../src/site/client';
import { Site } from '../src/site/site';

const { referenceSolutions: _, ...problem } = loadProblem('two-sum');
type Answer = [status: number, body: unknown];
const no = (status: number, code: string): Answer => [status, { error: { code, message: code } }];

let dir: string;
let server: Server;
let origin: string;
let answer: (path: string, body: unknown, req: IncomingMessage) => Answer;
let stored: Map<string, string>;

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'ipp-site-'));
  stored = new Map();
  server = createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const path = (req.url ?? '').replace('/api/ext', '');
    const [status, body] = answer(path, raw ? JSON.parse(raw) : null, req);
    res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterEach(() => {
  server.close();
  server.closeAllConnections();
  rmSync(dir, { recursive: true, force: true });
});

const window = () =>
  new Site({
    origin: () => origin,
    storage: dir,
    log: () => {},
    secrets: {
      get: async (k) => stored.get(k),
      store: async (k, v) => void stored.set(k, v),
      delete: async (k) => void stored.delete(k),
    },
  });
const signedIn = (id: string, token: string | null = `token-${id}`) =>
  stored.set(
    'interviewpp.account',
    JSON.stringify({ site: origin, user: { id, name: id }, token }),
  );

const run = (over: Partial<RecordLocalRunRequest> = {}): RecordLocalRunRequest => ({
  id: randomUUID(),
  problemSlug: 'two-sum',
  mode: 'submit',
  language: 'python',
  verdict: 'accepted',
  passed: 1,
  total: 1,
  timeMs: 1,
  ranAt: new Date().toISOString(),
  source: 'pass',
  ...over,
});

describe('saving runs', () => {
  it('keeps them while the site is down, across restarts, and sends each once it is back', async () => {
    signedIn('ann');
    answer = () => [502, 'bad gateway'];
    const runs = [run(), run()];
    for (const r of runs) await window().record(r);
    expect(await window().waiting()).toBe(2);

    const got: string[] = [];
    answer = (_, body) => {
      got.push((body as { id: string }).id);
      return [200, { ok: true }];
    };
    expect(await window().send()).toEqual({ state: 'saved' });
    expect(got.sort()).toEqual(runs.map((r) => r.id).sort());
    expect(await window().waiting()).toBe(0);
  });

  it('never sends one account’s runs as another', async () => {
    answer = () => no(503, 'down');
    signedIn('ann');
    await window().record(run({ source: 'by ann' }));
    signedIn('ben');
    const seen: unknown[] = [];
    answer = (_, body, req) => {
      seen.push([(body as { source: string }).source, req.headers.authorization]);
      return [200, { ok: true }];
    };
    await window().record(run({ source: 'by ben' }));
    expect(seen).toEqual([['by ben', 'Bearer token-ben']]);
    signedIn('ann');
    await window().send();
    expect(seen[1]).toEqual(['by ann', 'Bearer token-ann']);
  });

  it('keeps queueing for the user after the token is revoked', async () => {
    signedIn('ann');
    answer = () => no(401, 'unauthorized');
    expect(await window().record(run())).toEqual({ state: 'expired', waiting: 1 });
    expect(await window().record(run())).toEqual({ state: 'expired', waiting: 2 });
    signedIn('ann', 'new');
    answer = () => [200, { ok: true }];
    expect(await window().send()).toEqual({ state: 'saved' });
  });

  it('does not forget a token another window got while this one was refused', async () => {
    signedIn('ann', 'old');
    answer = () => {
      signedIn('ann', 'new');
      return no(401, 'unauthorized');
    };
    await window().record(run());
    expect((await window().account())?.token).toBe('new');
  });

  it('sets aside a run the site will never take, and goes on with the rest', async () => {
    signedIn('ann');
    answer = () => no(503, 'down');
    const bad = run({ problemSlug: 'gone', ranAt: '2026-01-01T00:00:00Z' });
    await window().record(bad);
    await window().record(run());
    const site = window();
    let sent = 0;
    answer = (_, body) => {
      if ((body as { id: string }).id === bad.id) return no(404, 'unknown_problem');
      sent++;
      return [200, { ok: true }];
    };
    expect(await site.send()).toMatchObject({ state: 'refused' });
    expect(sent).toBe(1);
    expect(await site.waiting()).toBe(0);
  });

  it('sends a run made while others are being sent', async () => {
    signedIn('ann');
    let sent = 0;
    answer = () => {
      sent++;
      return [200, { ok: true }];
    };
    const site = window();
    await Promise.all([site.record(run()), site.record(run()), site.record(run())]);
    expect(sent).toBe(3);
    expect(await site.waiting()).toBe(0);
  });
});

describe('runs made while signed out', () => {
  const connects = (got: string[]) => {
    answer = (path, body, req) => {
      if (path === '/connect')
        return [
          200,
          {
            deviceCode: 'd'.repeat(43),
            userCode: 'BCDF-GHJK',
            url: `${origin}/connect`,
            intervalSec: 0,
            expiresInSec: 60,
          },
        ];
      if (path === '/connect/token')
        return [200, { status: 'approved', token: 'new', user: { id: 'ann', name: 'ann' } }];
      got.push(`${(body as { id: string }).id} ${req.headers.authorization}`);
      return [200, { ok: true }];
    };
  };
  const signIn = (site: Site) => site.signIn('test', () => {}, new AbortController().signal);

  it('are sent once the user signs in, and nothing else is called saved', async () => {
    const got: string[] = [];
    connects(got);
    const site = window();
    await signIn(site);
    expect(await site.send()).toEqual({ state: 'nothing' });
    stored.clear();
    const runs = [run(), run()];
    for (const r of runs) expect(await site.record(r)).toEqual({ state: 'signedOut' });
    await signIn(site);
    expect(await site.send()).toEqual({ state: 'saved' });
    expect(got.sort()).toEqual(runs.map((r) => `${r.id} Bearer new`).sort());
  });

  it('are not sent after their interview was closed', async () => {
    const got: string[] = [];
    connects(got);
    const site = window();
    await site.record(run());
    site.forgetUnclaimed();
    await signIn(site);
    expect(await site.send()).toEqual({ state: 'nothing' });
    expect(got).toEqual([]);
  });
});

describe('problems', () => {
  it('come from the saved copy offline, but not to a candidate being interviewed on it', async () => {
    signedIn('ann');
    answer = () => [200, { version: 'v1', problem }];
    await window().problem('two-sum');
    const asked: string[] = [];
    answer = (path) => {
      asked.push(path);
      return [200, { version: 'v1', problem: null }];
    };
    expect((await window().problem('two-sum')).tests).toEqual(problem.tests);
    expect(asked).toEqual(['/problems/two-sum?have=v1']);
    answer = () => no(503, 'down');
    expect((await window().problem('two-sum')).slug).toBe('two-sum');
    await expect(window().problem('lru-cache')).rejects.toThrow();
    answer = () => no(409, 'in_interview');
    await expect(window().problem('two-sum')).rejects.toThrow('in_interview');
  });

  it('are saved for offline use, waiting when the site says so', async () => {
    signedIn('ann');
    let asked = 0;
    answer = (path) => {
      if (path === '/problems/gone') return no(404, 'not_found');
      if (++asked === 2) return [429, { error: { code: 'busy', message: 'x', retryAfter: 0.05 } }];
      return [200, { version: 'v1', problem }];
    };
    const site = window();
    const slugs = ['two-sum', 'gone', 'three-sum', 'four-sum'];
    const done = await site.saveOffline(slugs, () => {}, new AbortController().signal);
    expect(done).toEqual({ saved: 3, failed: 1 });
    answer = () => no(503, 'down');
    await site.problem('four-sum');
    site.clearCache();
    await expect(site.problem('four-sum')).rejects.toThrow();
  });

  it('are forgotten on signing out, and unsent runs are not', async () => {
    signedIn('ann');
    answer = (path) =>
      path === '/session'
        ? [200, { ok: true }]
        : path === '/runs'
          ? no(503, 'down')
          : [200, { version: 'v1', problem }];
    const site = window();
    await site.problem('two-sum');
    await site.record(run());
    await site.signOut();
    expect(await site.account()).toBeNull();
    signedIn('ann');
    expect(await site.waiting()).toBe(1);
    answer = () => no(503, 'down');
    await expect(site.problem('two-sum')).rejects.toThrow();
  });
});

it('offers no website attempt when the site cannot say, instead of failing the start', async () => {
  answer = () => [200, { attempts: [] }];
  expect(await window().attempts('two-sum')).toEqual([]);
  signedIn('ann');
  for (const status of [404, 401, 503]) {
    answer = () => no(status, 'no');
    signedIn('ann');
    expect(await window().attempts('two-sum')).toEqual([]);
  }
  const mine = { language: 'python', source: 'mine', editedAt: new Date().toISOString() };
  signedIn('ann');
  answer = () => [200, { attempts: [mine] }];
  expect(await window().attempts('two-sum')).toEqual([mine]);
});

it('shows an account only its own list from this machine', async () => {
  signedIn('ann');
  answer = () => [200, { problems: [], progress: [] }];
  expect((await window().known()).library).toBeNull();
  await window().library();
  expect((await window().known()).library).not.toBeNull();
  signedIn('ben');
  expect((await window().known()).library).toBeNull();
});

describe('the address', () => {
  it('must be https, or this machine', () => {
    expect(siteOrigin('https://example.com/path')).toBe('https://example.com');
    expect(siteOrigin('http://localhost:3000')).toBe('http://localhost:3000');
    for (const bad of ['http://example.com', 'http://localhost.example.com', 'file:///x', 'x'])
      expect(() => siteOrigin(bad), bad).toThrow();
  });

  it('gets no token that was made for another, not even by a redirect', async () => {
    signedIn('ann');
    const elsewhere: (string | undefined)[] = [];
    const other = createServer((req, res) => {
      elsewhere.push(req.headers.authorization);
      res.end('{}');
    });
    await new Promise<void>((r) => other.listen(0, '127.0.0.1', r));
    const target = `http://127.0.0.1:${(other.address() as AddressInfo).port}`;
    server.removeAllListeners('request');
    server.on('request', (_, res) => res.writeHead(307, { location: target }).end());
    await window().record(run());
    origin = target;
    expect(await window().account()).toBeNull();
    expect(await window().record(run())).toEqual({ state: 'signedOut' });
    other.close();
    expect(elsewhere).toEqual([]);
  });
});
