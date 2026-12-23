import { spawnSync } from 'node:child_process';
import { mkdtempSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  LSP_CLOSE,
  type LspClientMessage,
  LspServerMessage,
  type LspServerMessage as ServerMessage,
} from '@ipp/contracts';
import { afterEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import type { ServerSpec } from '../src/servers';
import { type Service, type ServiceOptions, startService } from '../src/service';
import { TIMING } from '../src/session';

const hasClangd = spawnSync('clangd', ['--version']).status === 0;

let service: Service | null = null;
afterEach(async () => {
  await service?.stop();
  service = null;
});

async function start(opts: Partial<ServiceOptions> = {}): Promise<string> {
  const socketPath = join(mkdtempSync(join(tmpdir(), 'ipp-lsp-')), 's.sock');
  service = await startService({ socketPath, memoryMb: 2000, ...opts });
  return socketPath;
}

class Editor {
  readonly messages: ServerMessage[] = [];
  readonly closed: Promise<number>;
  private wake: () => void = () => {};
  private constructor(readonly ws: WebSocket) {
    ws.on('message', (d) => {
      this.messages.push(LspServerMessage.parse(JSON.parse(d.toString())));
      this.wake();
    });
    this.closed = new Promise((r) => ws.on('close', r));
  }
  static async connect(path: string): Promise<Editor> {
    const ws = new WebSocket(`ws+unix:${path}`);
    const editor = new Editor(ws);
    await new Promise((resolve, reject) => ws.once('open', resolve).once('error', reject));
    return editor;
  }
  static async open(path: string, language: 'cpp' | 'python', text: string): Promise<Editor> {
    const editor = await Editor.connect(path);
    editor.send({ type: 'open', language, version: 1, text });
    return editor;
  }
  send(m: LspClientMessage) {
    this.ws.send(JSON.stringify(m));
  }
  async find<T extends ServerMessage['type']>(
    type: T,
    pred: (m: Extract<ServerMessage, { type: T }>) => boolean = () => true,
  ): Promise<Extract<ServerMessage, { type: T }>> {
    for (;;) {
      for (const m of this.messages) {
        const typed = m as Extract<ServerMessage, { type: T }>;
        if (m.type === type && pred(typed)) return typed;
      }
      await new Promise<void>((resolve, reject) => {
        this.wake = resolve;
        void this.closed.then((code) => reject(new Error(`closed with ${code} before ${type}`)));
      });
    }
  }
  async ask(m: Extract<LspClientMessage, { id: number }>) {
    this.send(m);
    return (await this.find('result', (r) => r.id === m.id)).value;
  }
}

const fake = (mode: string, maxMb = 4000) => {
  const spec = (): ServerSpec => ({
    command: [process.execPath, join(import.meta.dirname, 'fake-server.mjs'), mode],
    file: 'main.cpp',
    languageId: 'cpp',
    reserveMb: 100,
    maxMb,
  });
  return { cpp: spec, python: spec };
};

describe('python', () => {
  it('completes members, resolves their documentation and reports an undefined name', async () => {
    const e = await Editor.open(await start(), 'python', 'import heapq\nxs = [1]\nxs.\n');
    await e.find('ready');
    const list = await e.ask({ type: 'completion', id: 1, position: { line: 2, character: 3 } });
    const items = (list as { items: { label: string }[] }).items;
    const index = items.findIndex((i) => i.label === 'append');
    expect(index).toBeGreaterThanOrEqual(0);
    const doc = await e.ask({ type: 'resolve', id: 2, completion: 1, index });
    expect((doc as { documentation: string }).documentation).toContain('append');

    e.send({ type: 'change', version: 2, text: 'def f(x: int) -> int:\n    pass\nprint(nope)\n' });
    const d = await e.find('diagnostics', (m) => m.version === 2);
    // The unfinished f is not an error: starter code looks like that.
    expect(d.items.map((i) => [i.severity, i.range.start.line])).toEqual([['error', 2]]);
  });
});

describe.skipIf(!hasClangd)('c++', () => {
  it('completes, describes and locates declarations in the buffer', async () => {
    const text = [
      '#include <bits/stdc++.h>',
      'using namespace std;',
      'int twice(int n) { return 2 * n; }',
      'int main() {',
      '  vector<int> v;',
      '  twice(1);',
      '  v.',
      '}',
    ].join('\n');
    const e = await Editor.open(await start(), 'cpp', text);
    await e.find('ready');
    const list = await e.ask({
      type: 'completion',
      id: 1,
      position: { line: 6, character: 4 },
      trigger: '.',
    });
    expect((list as { items: unknown[] }).items).toContainEqual(
      expect.objectContaining({ label: 'push_back', signature: expect.stringContaining('(') }),
    );
    expect(
      await e.ask({ type: 'signature', id: 2, position: { line: 5, character: 8 } }),
    ).toMatchObject({ signatures: [{ label: 'twice(int n) -> int', parameters: [[6, 11]] }] });
    expect(
      await e.ask({ type: 'definition', id: 3, position: { line: 5, character: 4 } }),
    ).toMatchObject({ start: { line: 2, character: 4 } });
    // Declared in a library header: the path must not reach the browser.
    expect(
      await e.ask({ type: 'definition', id: 4, position: { line: 4, character: 4 } }),
    ).toBeNull();
  });
});

describe('limits', () => {
  it('refuses a server that does not fit, and takes one again after another exits', async () => {
    const path = await start({ servers: fake('ok'), memoryMb: 150 });
    const first = await Editor.open(path, 'cpp', '');
    await first.find('ready');
    expect(await (await Editor.open(path, 'cpp', '')).closed).toBe(LSP_CLOSE.busy);
    first.ws.close();
    await expect
      .poll(
        async () => {
          const next = await Editor.open(path, 'cpp', '');
          return Promise.race([next.find('ready').then(() => 'ready'), next.closed]);
        },
        { timeout: 10_000 },
      )
      .toBe('ready');
  });

  it('frees the slot of a server that cannot be started', async () => {
    const broken = () => ({ ...fake('ok').cpp(), command: ['/nonexistent/clangd'] });
    const path = await start({ servers: { cpp: broken, python: broken }, memoryMb: 150 });
    for (let i = 0; i < 2; i++)
      expect(await (await Editor.open(path, 'cpp', '')).closed).toBe(LSP_CLOSE.crashed);
  });

  it('ends a server that hangs, hoards memory or is left idle', async () => {
    const end = async (mode: string, timing: Partial<typeof TIMING>, maxMb?: number) => {
      const path = await start({
        servers: fake(mode, maxMb),
        timing: { ...TIMING, ...timing },
      });
      const e = await Editor.open(path, 'cpp', '');
      if (mode === 'hang') {
        await e.find('ready');
        e.send({ type: 'hover', id: 1, position: { line: 0, character: 0 } });
      }
      const code = await e.closed;
      await service?.stop();
      return code;
    };
    expect(await end('hang', { requestMs: 200 })).toBe(LSP_CLOSE.crashed);
    if (process.platform === 'linux')
      expect(await end('hoard', { memoryCheckMs: 50 }, 200)).toBe(LSP_CLOSE.crashed);
    expect(await end('ok', { idleMs: 200 })).toBe(LSP_CLOSE.idle);
  });

  it('survives a server that answers nonsense', async () => {
    const path = await start({ servers: fake('nonsense') });
    const e = await Editor.open(path, 'cpp', '');
    await e.find('ready');
    e.send({ type: 'signature', id: 1, position: { line: 0, character: 0 } });
    expect(await e.closed).toBe(LSP_CLOSE.crashed);
    await (await Editor.open(path, 'cpp', '')).find('ready');
  });

  it('closes on anything outside the protocol', async () => {
    const path = await start({ servers: fake('ok') });
    for (const bad of [
      'not json',
      JSON.stringify({ type: 'change', version: 1, text: '' }),
      JSON.stringify({ type: 'open', language: 'java', version: 1, text: '' }),
      JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
    ]) {
      const e = await Editor.connect(path);
      e.ws.send(bad);
      expect(await e.closed).toBe(LSP_CLOSE.badMessage);
    }
  });

  it('is reachable only by its owner and group', async () => {
    expect(statSync(await start()).mode & 0o007).toBe(0);
  });
});
