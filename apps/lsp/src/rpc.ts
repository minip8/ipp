import type { Readable, Writable } from 'node:stream';

/** Larger than any real answer (completions are capped); a server that exceeds it is misbehaving. */
const MAX_MESSAGE_BYTES = 8 * 1024 * 1024;

type Message = {
  id?: number | string;
  method?: string;
  params?: unknown;
  result?: unknown;
  error?: { message?: string };
};

/** JSON-RPC over stdio with LSP's Content-Length framing. */
export class Rpc {
  private readonly pending = new Map<number, (result: unknown) => void>();
  private chunks: Buffer = Buffer.alloc(0);
  private nextId = 1;

  constructor(
    private readonly input: Writable,
    output: Readable,
    private readonly on: {
      notification(method: string, params: unknown): void;
      /** Answers a request the server makes of its client. */
      request(method: string, params: unknown): unknown;
      broken(reason: string): void;
    },
  ) {
    input.on('error', () => {});
    output.on('data', (d: Buffer) => this.read(d));
  }

  /** Resolves null when the server answers with an error. */
  request(method: string, params: unknown): Promise<unknown> {
    const id = this.nextId++;
    return new Promise((resolve) => {
      this.pending.set(id, resolve);
      this.write({ id, method, params });
    });
  }

  notify(method: string, params: unknown): void {
    this.write({ method, params });
  }

  private write(message: Message): void {
    if (!this.input.writable) return;
    const body = JSON.stringify({ jsonrpc: '2.0', ...message });
    this.input.write(`Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`);
  }

  private read(data: Buffer): void {
    this.chunks = this.chunks.length ? Buffer.concat([this.chunks, data]) : data;
    for (;;) {
      const head = this.chunks.indexOf('\r\n\r\n');
      if (head < 0) return;
      const length = Number(
        /Content-Length: *(\d+)/i.exec(this.chunks.toString('latin1', 0, head))?.[1] ?? Number.NaN,
      );
      if (!(length <= MAX_MESSAGE_BYTES)) {
        this.on.broken('bad frame');
        return;
      }
      const start = head + 4;
      if (this.chunks.length < start + length) return;
      const body = this.chunks.toString('utf8', start, start + length);
      this.chunks = this.chunks.subarray(start + length);
      // One server's nonsense must end its own session, not the process all of them share.
      try {
        this.dispatch(JSON.parse(body));
      } catch {
        this.on.broken('bad message');
        return;
      }
    }
  }

  private dispatch(m: Message): void {
    if (m.method !== undefined) {
      if (m.id === undefined) this.on.notification(m.method, m.params);
      else this.write({ id: m.id, result: this.on.request(m.method, m.params) ?? null });
      return;
    }
    const resolve = this.pending.get(m.id as number);
    this.pending.delete(m.id as number);
    resolve?.(m.error ? null : m.result);
  }
}
