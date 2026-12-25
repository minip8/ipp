import { randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LSP_CLOSE } from '@ipp/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WebSocket, WebSocketServer } from 'ws';
import { startHeartbeat } from '../src/realtime/sockets';
import { Client, flushRedis, type Harness, sleep, startApi, until } from './helpers/harness';

const lspSocket = join(tmpdir(), `ipp-lsp-${randomUUID()}.sock`);
let h: Harness;
let http: Server;
let upstream: WebSocketServer;

beforeAll(async () => {
  await flushRedis();
  http = createServer();
  upstream = new WebSocketServer({ server: http });
  upstream.on('connection', (ws) =>
    ws.on('message', (d) =>
      d.toString() === 'crash' ? ws.close(LSP_CLOSE.crashed) : ws.send(`echo ${d}`),
    ),
  );
  await new Promise<void>((r) => http.listen(lspSocket, r));
  h = await startApi({ config: { lspSocket } });
});
afterAll(async () => {
  await h?.stop();
  upstream?.close();
  http?.close();
});

async function setup(name: string, body: object = { problemSlug: 'two-sum', language: 'cpp' }) {
  const c = new Client(h.base);
  await c.signUp(name);
  const pad = (await c.post('/api/pads', body)).json;
  return { c, padId: pad.id as string };
}

function connect(padId: string, ticket: string, base = h.wsBase) {
  const ws = new WebSocket(`${base}/ws/pads/${padId}/lsp?ticket=${ticket}`);
  const outcome = new Promise<number>((resolve) => {
    ws.on('unexpected-response', (_req, res) => resolve(res.statusCode ?? 0));
    ws.on('close', resolve);
    ws.on('error', () => {});
  });
  return { ws, outcome };
}
const nextMessage = (ws: WebSocket) =>
  new Promise<string>((r) => ws.once('message', (d) => r(d.toString())));

describe('language server relay', () => {
  it('admits members of the pad only, once per ticket', async () => {
    const { c, padId } = await setup('LspOwner');
    const { c: stranger, padId: theirs } = await setup('LspStranger');
    expect(await connect(padId, 'nonsense').outcome).toBe(401);
    expect(await connect(padId, await stranger.ticket(theirs)).outcome).toBe(401);
    const ticket = await c.ticket(padId);
    const first = connect(padId, ticket);
    await new Promise((r) => first.ws.once('open', r));
    expect(await connect(padId, ticket).outcome).toBe(401);
    first.ws.close();
  });

  it('relays what was sent before the server connection was up, and its close code', async () => {
    const { c, padId } = await setup('LspRelay');
    const { ws, outcome } = connect(padId, await c.ticket(padId));
    ws.once('open', () => ws.send('early'));
    expect(await nextMessage(ws)).toBe('echo early');
    ws.send('crash');
    expect(await outcome).toBe(LSP_CLOSE.crashed);
  });

  it('ends the language server when the browser leaves', async () => {
    const { c, padId } = await setup('LspLeave');
    const { ws } = connect(padId, await c.ticket(padId));
    ws.once('open', () => ws.send('hi'));
    await nextMessage(ws);
    const before = upstream.clients.size;
    ws.terminate();
    await until(() => upstream.clients.size === before - 1);
  });

  it('closes for a member who is removed, in that pad only', async () => {
    const { c: host, padId } = await setup('LspHost', {
      kind: 'room',
      problemSlug: 'two-sum',
      language: 'cpp',
    });
    const { c, padId: own } = await setup('LspRemoved');
    const { shareToken } = (await host.get(`/api/pads/${padId}`)).json.pad;
    await c.post('/api/pads/join', { shareToken });
    const tickets = [await c.ticket(padId), await c.ticket(own)] as const;
    const shared = connect(padId, tickets[0]);
    const mine = connect(own, tickets[1]);
    await Promise.all([shared, mine].map((x) => new Promise((r) => x.ws.once('open', r))));
    const { id } = (await c.get('/api/me')).json.user;
    expect((await host.del(`/api/pads/${padId}/host/members/${id}`)).status).toBe(200);
    await shared.outcome;
    mine.ws.send('mine');
    expect(await nextMessage(mine.ws)).toBe('echo mine');
    mine.ws.close();
  });

  it('keeps only the newest sockets of a user', async () => {
    const { c, padId } = await setup('LspTabs');
    const tabs = [];
    for (let i = 0; i < 3; i++) {
      const tab = connect(padId, await c.ticket(padId));
      await new Promise((r) => tab.ws.once('open', r));
      tabs.push(tab);
    }
    expect(await tabs[0]?.outcome).toBe(LSP_CLOSE.busy);
    tabs[2]?.ws.send('still here');
    expect(await nextMessage(tabs[2]?.ws as WebSocket)).toBe('echo still here');
    for (const t of tabs) t.ws.close();
  });

  it('refuses a pad that has ended', async () => {
    const { c, padId } = await setup('LspEnded');
    await c.post(`/api/pads/${padId}/end`);
    expect(await connect(padId, await c.ticket(padId)).outcome).toBe(LSP_CLOSE.unavailable);
  });

  it('tells the browser to retry when the service is down, and to stop when there is none', async () => {
    const { c, padId } = await setup('LspDown');
    const { config } = h.api.ctx;
    config.lspSocket = '/nonexistent/lsp.sock';
    expect(await connect(padId, await c.ticket(padId)).outcome).toBe(LSP_CLOSE.busy);
    config.lspSocket = null;
    expect(await connect(padId, await c.ticket(padId)).outcome).toBe(LSP_CLOSE.unavailable);
    config.lspSocket = lspSocket;
  });
});

it('the heartbeat drops only sockets that stop answering', async () => {
  const wss = new WebSocketServer({ port: 0, host: '127.0.0.1' });
  await new Promise((r) => wss.once('listening', r));
  const url = `ws://127.0.0.1:${(wss.address() as { port: number }).port}`;
  const healthy = new WebSocket(url);
  const silent = new WebSocket(url, { autoPong: false });
  await until(() => wss.clients.size === 2);
  const timer = startHeartbeat(wss, 100);
  await until(() => silent.readyState === WebSocket.CLOSED);
  await sleep(300);
  expect(healthy.readyState).toBe(WebSocket.OPEN);
  clearInterval(timer);
  healthy.terminate();
  wss.close();
});
