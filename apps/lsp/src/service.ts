import { rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { LSP_CLOSE, LspClientMessage, type LspLanguage } from '@ipp/contracts';
import { type WebSocket, WebSocketServer } from 'ws';
import { SERVERS, type ServerSpec } from './servers';
import { Session, TIMING, type Timing } from './session';

/** A 64 KB buffer, with room for JSON escapes. */
const MAX_FRAME_BYTES = 512 * 1024;
const OPEN_TIMEOUT_MS = 10_000;

export interface ServiceOptions {
  socketPath: string;
  /** Shared by all language servers; one that does not fit is refused. */
  memoryMb: number;
  servers?: Record<LspLanguage, () => ServerSpec>;
  timing?: Timing;
}

export interface Service {
  stop(): Promise<void>;
}

export async function startService(opts: ServiceOptions): Promise<Service> {
  const servers = opts.servers ?? SERVERS;
  let reservedMb = 0;

  const onConnection = (ws: WebSocket) => {
    let session: Session | null = null;
    const openTimer = setTimeout(() => ws.close(LSP_CLOSE.badMessage), OPEN_TIMEOUT_MS);
    ws.on('error', () => {});
    ws.on('close', () => {
      clearTimeout(openTimer);
      session?.end(LSP_CLOSE.idle);
    });
    ws.on('message', (data, isBinary) => {
      const message = isBinary ? null : parse(data.toString());
      if (!message || (message.type === 'open') !== (session === null)) {
        ws.close(LSP_CLOSE.badMessage);
        session?.end(LSP_CLOSE.badMessage);
        return;
      }
      if (message.type !== 'open') return session?.handle(message);
      clearTimeout(openTimer);
      const spec = servers[message.language]();
      if (reservedMb + spec.reserveMb > opts.memoryMb) return ws.close(LSP_CLOSE.busy);
      reservedMb += spec.reserveMb;
      let released = false;
      const release = () => {
        if (!released) reservedMb -= spec.reserveMb;
        released = true;
      };
      try {
        session = new Session(
          spec,
          message,
          {
            send: (m) => {
              if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(m));
            },
            end: (code) => ws.close(code),
            exited: release,
          },
          opts.timing ?? TIMING,
        );
      } catch {
        // Out of processes or file descriptors.
        release();
        ws.close(LSP_CLOSE.busy);
      }
    });
  };

  rmSync(opts.socketPath, { force: true });
  const http = createServer((_req, res) => res.writeHead(404).end());
  const wss = new WebSocketServer({ server: http, maxPayload: MAX_FRAME_BYTES });
  wss.on('connection', onConnection);
  // Owner and group only: the group is the API's user (infra/deploy/compose.prod.yml).
  const mask = process.umask(0o117);
  await new Promise<void>((resolve, reject) => {
    http.once('error', reject);
    http.listen(opts.socketPath, resolve);
  });
  process.umask(mask);

  return {
    async stop() {
      for (const ws of wss.clients) ws.terminate();
      wss.close();
      await new Promise<void>((resolve) => http.close(() => resolve()));
    },
  };
}

function parse(raw: string): LspClientMessage | null {
  try {
    return LspClientMessage.safeParse(JSON.parse(raw)).data ?? null;
  } catch {
    return null;
  }
}
