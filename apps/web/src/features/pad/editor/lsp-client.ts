import {
  CAPS,
  LSP_CLOSE,
  type LspClientMessage,
  type LspDiagnostic,
  type LspLanguage,
  LspServerMessage,
} from '@ipp/contracts';

type WsLike = {
  onopen: ((ev: unknown) => void) | null;
  onclose: ((ev: { code: number }) => void) | null;
  onmessage: ((ev: { data: unknown }) => void) | null;
  send(data: string): void;
  close(code?: number): void;
};

type Result = Extract<LspServerMessage, { type: 'result' }>;
type Question = Extract<LspClientMessage, { id: number }>;
type WithoutId<Q> = Q extends unknown ? Omit<Q, 'id'> : never;
type Answer<T extends Question['type']> = Extract<Result, { of: T }>['value'];

type Options = {
  language: LspLanguage;
  url: (ticket: string) => string;
  getTicket: () => Promise<string>;
  getText: () => string;
  /** Diagnostics of the text as it is now; empty when they are no longer known. */
  onDiagnostics: (items: LspDiagnostic[]) => void;
  WebSocketImpl?: new (url: string) => WsLike;
};

const SEND_AFTER_MS = 250;
const BUSY_RETRY_MS = 60_000;
const FIRST_RETRY_MS = 2000;
const STABLE_AFTER_MS = 60_000;

/**
 * A language server for one buffer. It connects only when asked to (`wake`), since each connection
 * costs the server a process: a pad that is merely open, or a room's host who only watches, has
 * none. Everything it offers is optional, so failures are silent and questions answer null.
 */
export class LspClient {
  private ws: WsLike | null = null;
  private state: 'off' | 'connecting' | 'open' | 'gone' = 'off';
  private ready = false;
  private readyAt = 0;
  private version = 0;
  private dirty = false;
  private sendTimer: ReturnType<typeof setTimeout> | null = null;
  private retryAt = 0;
  private failures = 0;
  private nextId = 1;
  private readonly pending = new Map<number, (value: unknown) => void>();

  constructor(private readonly o: Options) {}

  wake(): void {
    if (this.state !== 'off' || Date.now() < this.retryAt) return;
    if (this.o.getText().length > CAPS.sourceBytes) return;
    this.state = 'connecting';
    void this.connect();
  }

  /** The buffer's text has changed. */
  changed(): void {
    this.dirty = true;
    if (this.state !== 'open' || this.sendTimer) return;
    this.sendTimer = setTimeout(() => this.flush(), SEND_AFTER_MS);
  }

  /** The answer and its id, which a later `resolve` refers to. */
  async ask<T extends Question['type']>(
    question: WithoutId<Extract<Question, { type: T }>> & { type: T },
  ): Promise<{ id: number; value: Answer<T> | null }> {
    const id = this.nextId++;
    if (!this.ready || !this.flush()) return { id, value: null };
    return new Promise((resolve) => {
      const answer = (value: Answer<T> | null) => resolve({ id, value });
      this.pending.set(id, answer as (value: unknown) => void);
      this.send({ ...question, id } as unknown as LspClientMessage);
    });
  }

  dispose(): void {
    this.state = 'gone';
    this.ws?.close(1000);
    this.reset();
  }

  private async connect(): Promise<void> {
    let ws: WsLike;
    try {
      const ticket = await this.o.getTicket();
      if (this.state !== 'connecting') return;
      const Impl =
        this.o.WebSocketImpl ?? (globalThis.WebSocket as unknown as new (url: string) => WsLike);
      ws = new Impl(this.o.url(ticket));
    } catch {
      if (this.state === 'connecting') this.lost(0);
      return;
    }
    this.ws = ws;
    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.state = 'open';
      this.dirty = false;
      this.send({
        type: 'open',
        language: this.o.language,
        version: ++this.version,
        text: this.o.getText().slice(0, CAPS.sourceBytes),
      });
    };
    ws.onmessage = (ev) => {
      if (this.ws === ws) this.receive(ev.data);
    };
    ws.onclose = (ev) => {
      if (this.ws === ws) this.lost(ev.code);
    };
  }

  private receive(data: unknown): void {
    let message: LspServerMessage;
    try {
      message = LspServerMessage.parse(JSON.parse(String(data)));
    } catch {
      return;
    }
    if (message.type === 'ready') {
      this.ready = true;
      this.readyAt = Date.now();
    } else if (message.type === 'diagnostics') {
      if (message.version === this.version && !this.dirty) this.o.onDiagnostics(message.items);
    } else {
      const resolve = this.pending.get(message.id);
      this.pending.delete(message.id);
      resolve?.(message.value);
    }
  }

  /** Sends the text if it changed. False when it is too long to be analysed. */
  private flush(): boolean {
    if (this.sendTimer) clearTimeout(this.sendTimer);
    this.sendTimer = null;
    const text = this.o.getText();
    if (text.length > CAPS.sourceBytes) {
      this.o.onDiagnostics([]);
      return false;
    }
    if (this.dirty) {
      this.dirty = false;
      this.send({ type: 'change', version: ++this.version, text });
    }
    return true;
  }

  private send(message: LspClientMessage): void {
    this.ws?.send(JSON.stringify(message));
  }

  private lost(code: number): void {
    if (this.ready && Date.now() - this.readyAt > STABLE_AFTER_MS) this.failures = 0;
    this.reset();
    this.state = code === LSP_CLOSE.unavailable ? 'gone' : 'off';
    if (code === LSP_CLOSE.idle) this.retryAt = 0;
    else if (code === LSP_CLOSE.busy) this.retryAt = Date.now() + BUSY_RETRY_MS;
    else this.retryAt = Date.now() + Math.min(BUSY_RETRY_MS, FIRST_RETRY_MS * 2 ** this.failures++);
  }

  private reset(): void {
    if (this.sendTimer) clearTimeout(this.sendTimer);
    this.sendTimer = null;
    this.ws = null;
    this.ready = false;
    for (const resolve of this.pending.values()) resolve(null);
    this.pending.clear();
    this.o.onDiagnostics([]);
  }
}
