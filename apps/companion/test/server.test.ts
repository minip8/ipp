import { request } from 'node:http';
import { afterEach, beforeEach, expect, it } from 'vitest';
import type { FromWindow } from '../src/messages';
import { serveWindow, type WindowServer } from '../src/server';

let server: WindowServer;
let origin: string;
let code: string;
let got: FromWindow[];
let asked: string[];

beforeEach(async () => {
  got = [];
  asked = [];
  server = await serveWindow({
    assets: { '/': { type: 'text/html', body: 'page' } },
    onMessage: (m) => got.push(m),
    onAsk: async (name) => {
      asked.push(name);
      return null;
    },
    onWindows: () => {},
  });
  [origin, code] = server.link.split('/#') as [string, string];
});
afterEach(() => server.close());

/** `fetch` does not let a test choose `Host` or `Origin`. */
const ask = (method: string, path: string, headers: Record<string, string> = {}, body = '') =>
  new Promise<{ status: number; text: string }>((resolve, reject) => {
    const req = request(`${origin}${path}`, { method, headers }, (res) => {
      let text = '';
      res.on('data', (d) => {
        text += d;
      });
      res.on('end', () => resolve({ status: res.statusCode ?? 0, text }));
    });
    req.on('error', reject);
    req.end(body);
  });
const RUN = JSON.stringify({ type: 'run', mode: 'samples' });

it('opens for whoever has the link, once', async () => {
  expect((await ask('POST', '/open', {}, 'wrong')).status).toBe(401);
  const { status, text: key } = await ask('POST', '/open', {}, code);
  expect(status).toBe(200);
  expect((await ask('POST', '/open', {}, code)).status).toBe(401);
  expect((await ask('POST', '/panel', { Authorization: `Bearer ${key}` }, RUN)).status).toBe(204);
  expect(got).toEqual([JSON.parse(RUN)]);
});

it('does nothing without the key', async () => {
  const tries: Record<string, string>[] = [
    {},
    { Authorization: 'Bearer ' },
    { Authorization: `Bearer ${code}` },
  ];
  for (const headers of tries) {
    expect((await ask('POST', '/panel', headers, RUN)).status).toBe(401);
    expect((await ask('GET', '/events', headers)).status).toBe(401);
    expect((await ask('POST', '/ask/home', headers, 'null')).status).toBe(401);
  }
  expect(got).toEqual([]);
  expect(asked).toEqual([]);
});

it('refuses other websites, even with the key', async () => {
  const { text: key } = await ask('POST', '/open', {}, code);
  const Authorization = `Bearer ${key}`;
  const port = new URL(origin).port;
  const others: Record<string, string>[] = [
    { Origin: 'https://example.com' },
    { Origin: 'null' },
    { Host: `example.com:${port}` },
    { Host: `localhost:${port}` },
  ];
  for (const other of others) {
    expect((await ask('POST', '/panel', { Authorization, ...other }, RUN)).status).toBe(403);
    expect((await ask('POST', '/ask/home', { Authorization, ...other }, 'null')).status).toBe(403);
    expect((await ask('GET', '/', other)).status).toBe(403);
  }
  expect(got).toEqual([]);
  expect(asked).toEqual([]);
});
