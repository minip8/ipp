import type { ChildProcess } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { LSP_CLOSE, type LspClientMessage, type LspServerMessage } from '@ipp/contracts';
import { Rpc } from './rpc';
import { launch, type ServerSpec } from './servers';
import * as t from './translate';

export interface Timing {
  startMs: number;
  requestMs: number;
  idleMs: number;
  memoryCheckMs: number;
}
export const TIMING: Timing = {
  startMs: 60_000,
  requestMs: 20_000,
  idleMs: 10 * 60_000,
  memoryCheckMs: 1000,
};

type Open = Extract<LspClientMessage, { type: 'open' }>;
type Request = Exclude<LspClientMessage, { type: 'open' | 'change' }>;
type Result = Extract<LspServerMessage, { type: 'result' }>;

/** One language server and the one buffer open in it. */
export class Session {
  private readonly child: ChildProcess;
  private readonly rpc: Rpc;
  private readonly uri: string;
  private readonly timers = new Set<NodeJS.Timeout>();
  private readonly memoryTimer: NodeJS.Timeout;
  private readonly startTimer: NodeJS.Timeout;
  private idleTimer: NodeJS.Timeout;
  private version: number;
  private text: string;
  private initialized = false;
  private ready = false;
  private ended = false;
  private lastCompletion: { id: number; items: t.RawItem[] } | null = null;

  constructor(
    private readonly spec: ServerSpec,
    open: Open,
    private readonly on: {
      send(message: LspServerMessage): void;
      /** The session is over; its process may still be exiting. */
      end(code: number): void;
      exited(): void;
    },
    private readonly timing: Timing = TIMING,
  ) {
    this.uri = `file:///pad/${spec.file}`;
    this.version = open.version;
    this.text = open.text;
    this.child = launch(spec);
    this.child.on('error', () => {
      this.end(LSP_CLOSE.crashed);
      // A process that never started emits no 'exit'.
      if (this.child.pid === undefined) this.on.exited();
    });
    this.child.on('exit', () => {
      this.end(LSP_CLOSE.crashed);
      this.on.exited();
    });
    const { stdin, stdout } = this.child;
    if (!stdin || !stdout) throw new Error('language server without stdio');
    this.rpc = new Rpc(stdin, stdout, {
      notification: (method, params) => this.onNotification(method, params),
      request: (method, params) =>
        method === 'workspace/configuration'
          ? (params as { items: unknown[] }).items.map(() => spec.settings ?? null)
          : null,
      broken: () => this.end(LSP_CLOSE.crashed),
    });
    this.startTimer = setTimeout(() => this.end(LSP_CLOSE.crashed), timing.startMs);
    this.idleTimer = setTimeout(() => this.end(LSP_CLOSE.idle), timing.idleMs);
    this.memoryTimer = setInterval(() => void this.checkMemory(), timing.memoryCheckMs);
    void this.start();
  }

  private async start(): Promise<void> {
    const markdown = ['markdown', 'plaintext'];
    await this.rpc.request('initialize', {
      processId: null,
      rootUri: null,
      initializationOptions: this.spec.initializationOptions,
      capabilities: {
        general: { positionEncodings: ['utf-16'] },
        workspace: { configuration: true },
        textDocument: {
          publishDiagnostics: { versionSupport: true },
          completion: {
            contextSupport: true,
            completionItem: {
              snippetSupport: true,
              labelDetailsSupport: true,
              documentationFormat: markdown,
            },
          },
          hover: { contentFormat: markdown },
          signatureHelp: {
            contextSupport: true,
            signatureInformation: {
              documentationFormat: markdown,
              activeParameterSupport: true,
              parameterInformation: { labelOffsetSupport: true },
            },
          },
        },
      },
    });
    if (this.ended) return;
    this.rpc.notify('initialized', {});
    this.rpc.notify('textDocument/didOpen', {
      textDocument: {
        uri: this.uri,
        languageId: this.spec.languageId,
        version: this.version,
        text: this.text,
      },
    });
    this.initialized = true;
  }

  handle(message: Exclude<LspClientMessage, { type: 'open' }>): void {
    if (this.ended) return;
    clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => this.end(LSP_CLOSE.idle), this.timing.idleMs);
    if (message.type === 'change') {
      this.version = message.version;
      this.text = message.text;
      // Until then didOpen has not gone out, and will carry this text.
      if (this.initialized)
        this.rpc.notify('textDocument/didChange', {
          textDocument: { uri: this.uri, version: message.version },
          contentChanges: [{ text: message.text }],
        });
      return;
    }
    this.answer(message).catch(() => this.end(LSP_CLOSE.crashed));
  }

  private async answer(m: Request): Promise<void> {
    const value = this.ready ? await this.ask(m) : null;
    if (!this.ended) this.on.send({ type: 'result', of: m.type, id: m.id, value } as Result);
  }

  private async ask(m: Request): Promise<Result['value']> {
    if (m.type === 'resolve') {
      const item =
        this.lastCompletion?.id === m.completion ? this.lastCompletion.items[m.index] : null;
      return item ? t.resolved(await this.call('completionItem/resolve', item)) : null;
    }
    const at = { textDocument: { uri: this.uri }, position: m.position };
    switch (m.type) {
      case 'completion': {
        const raw = await this.call('textDocument/completion', {
          ...at,
          context: m.trigger ? { triggerKind: 2, triggerCharacter: m.trigger } : { triggerKind: 1 },
        });
        this.lastCompletion = { id: m.id, items: t.rawItems(raw) };
        return t.completion(raw);
      }
      case 'hover':
        return t.hover(await this.call('textDocument/hover', at));
      case 'signature':
        return t.signatureHelp(await this.call('textDocument/signatureHelp', at));
      case 'definition':
        return t.definition(await this.call('textDocument/definition', at), this.uri);
    }
  }

  private async call(method: string, params: unknown): Promise<unknown> {
    const timer = setTimeout(() => this.end(LSP_CLOSE.crashed), this.timing.requestMs);
    this.timers.add(timer);
    try {
      return await this.rpc.request(method, params);
    } finally {
      clearTimeout(timer);
      this.timers.delete(timer);
    }
  }

  private onNotification(method: string, params: unknown): void {
    if (this.ended || method !== 'textDocument/publishDiagnostics') return;
    const p = params as { uri: string; version?: number; diagnostics: unknown };
    if (p.uri !== this.uri) return;
    if (!this.ready) {
      this.ready = true;
      clearTimeout(this.startTimer);
      this.on.send({ type: 'ready' });
    }
    this.on.send({
      type: 'diagnostics',
      version: p.version ?? this.version,
      items: t.diagnostics(p.diagnostics),
    });
  }

  private async checkMemory(): Promise<void> {
    const status = await readFile(`/proc/${this.child.pid}/status`, 'utf8').catch(() => '');
    // Anonymous memory only: the binary's own pages are shared between servers.
    const kb = Number(/^RssAnon:\s+(\d+)/m.exec(status)?.[1] ?? 0);
    if (kb > this.spec.maxMb * 1024) this.end(LSP_CLOSE.crashed);
  }

  end(code: number): void {
    if (this.ended) return;
    this.ended = true;
    clearTimeout(this.startTimer);
    clearTimeout(this.idleTimer);
    clearInterval(this.memoryTimer);
    for (const timer of this.timers) clearTimeout(timer);
    this.child.kill('SIGKILL');
    this.on.end(code);
  }
}
