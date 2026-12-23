import { CAPS, LSP_CLOSE, type LspClientMessage, type LspDiagnostic } from '@ipp/contracts';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { LspClient } from './lsp-client';

class FakeWs {
  static all: FakeWs[] = [];
  onopen: ((ev: unknown) => void) | null = null;
  onclose: ((ev: { code: number }) => void) | null = null;
  onmessage: ((ev: { data: unknown }) => void) | null = null;
  sent: LspClientMessage[] = [];
  constructor() {
    FakeWs.all.push(this);
  }
  send(d: string) {
    this.sent.push(JSON.parse(d));
  }
  close() {}
  say(m: unknown) {
    this.onmessage?.({ data: JSON.stringify(m) });
  }
}

let text = '';
let shown: LspDiagnostic[] = [];
const flush = () => vi.advanceTimersByTimeAsync(0);

function client() {
  return new LspClient({
    language: 'cpp',
    url: (t) => t,
    getTicket: async () => 't',
    getText: () => text,
    onDiagnostics: (d) => {
      shown = d;
    },
    WebSocketImpl: FakeWs,
  });
}
async function connected() {
  const c = client();
  c.wake();
  await flush();
  const ws = FakeWs.all.at(-1) as FakeWs;
  ws.onopen?.({});
  return { c, ws };
}
const position = { line: 0, character: 0 };
const error: LspDiagnostic = {
  range: { start: position, end: position },
  severity: 'error',
  message: 'x',
};

beforeEach(() => {
  vi.useFakeTimers();
  FakeWs.all = [];
  text = 'int a;';
  shown = [];
});
afterEach(() => vi.useRealTimers());

it('sends a pending edit before a question about it', async () => {
  const { c, ws } = await connected();
  ws.say({ type: 'ready' });
  text = 'int ab;';
  c.changed();
  const answer = c.ask({ type: 'hover', position });
  expect(ws.sent.map((m) => m.type)).toEqual(['open', 'change', 'hover']);
  expect(ws.sent[1]).toMatchObject({ version: 2, text });
  ws.say({ type: 'result', of: 'hover', id: 1, value: { markdown: 'int' } });
  expect(await answer).toEqual({ id: 1, value: { markdown: 'int' } });
  await vi.advanceTimersByTimeAsync(1000);
  expect(ws.sent).toHaveLength(3);
});

it('ignores diagnostics of an older text', async () => {
  const { c, ws } = await connected();
  ws.say({ type: 'diagnostics', version: 1, items: [error] });
  expect(shown).toEqual([error]);
  shown = [];
  c.changed();
  ws.say({ type: 'diagnostics', version: 1, items: [error] });
  await vi.advanceTimersByTimeAsync(1000);
  ws.say({ type: 'diagnostics', version: 1, items: [error] });
  expect(shown).toEqual([]);
});

it('answers open questions and clears errors when the connection is lost', async () => {
  const { c, ws } = await connected();
  ws.say({ type: 'ready' });
  ws.say({ type: 'diagnostics', version: 1, items: [error] });
  const answer = c.ask({ type: 'hover', position });
  ws.onclose?.({ code: LSP_CLOSE.crashed });
  expect((await answer).value).toBeNull();
  expect(shown).toEqual([]);
});

it('reconnects as the close code allows', async () => {
  const attempts = async (code: number, afterMs: number) => {
    const { c, ws } = await connected();
    const before = FakeWs.all.length;
    ws.onclose?.({ code });
    await vi.advanceTimersByTimeAsync(afterMs);
    c.wake();
    await flush();
    return FakeWs.all.length - before;
  };
  expect(await attempts(LSP_CLOSE.idle, 0)).toBe(1);
  expect(await attempts(LSP_CLOSE.busy, 30_000)).toBe(0);
  expect(await attempts(LSP_CLOSE.busy, 61_000)).toBe(1);
  expect(await attempts(LSP_CLOSE.unavailable, 3_600_000)).toBe(0);
});

it('never sends a buffer over the limit, which would end the session', async () => {
  const { c, ws } = await connected();
  ws.say({ type: 'ready' });
  text = 'x'.repeat(CAPS.sourceBytes + 1);
  c.changed();
  expect((await c.ask({ type: 'hover', position })).value).toBeNull();
  await vi.advanceTimersByTimeAsync(1000);
  expect(ws.sent).toHaveLength(1);
});
