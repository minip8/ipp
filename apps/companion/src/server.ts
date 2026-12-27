/**
 * The window's way in. Whoever gets past the checks here can run code as the user, so a website open
 * in the same browser must not, nor another user of the machine.
 */
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { FromWindow, ToWindow } from './messages';

const MAX_BODY = 1024 * 1024;

export interface Asset {
  type: string;
  body: string;
}

export interface WindowServer {
  /** Works once. */
  link: string;
  send(m: ToWindow): void;
  close(): void;
}

const HEADERS = {
  'Content-Security-Policy':
    "default-src 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  'Cache-Control': 'no-store',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
};

function same(a: string, b: string): boolean {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
}

async function read(req: IncomingMessage): Promise<string> {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of req) {
    size += part.length;
    if (size > MAX_BODY) throw new Error('too long');
    parts.push(part);
  }
  return Buffer.concat(parts).toString('utf8');
}

export async function serveWindow(o: {
  assets: Record<string, Asset>;
  onMessage: (m: FromWindow) => void;
  /** What it throws is shown to the user. */
  onAsk: (name: string, question: unknown) => Promise<unknown>;
  /** How many windows are connected now. */
  onWindows: (count: number) => void;
}): Promise<WindowServer> {
  let code: string | null = randomBytes(32).toString('base64url');
  const key = randomBytes(32).toString('base64url');
  const windows = new Set<ServerResponse>();
  let origin = '';

  async function answer(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const end = (status: number, body = '', type = 'text/plain') =>
      res.writeHead(status, { ...HEADERS, 'Content-Type': `${type}; charset=utf-8` }).end(body);
    // A website can give its own name this address; then `Host` still has the name.
    if (`http://${req.headers.host}` !== origin) return void end(403);
    if (req.headers.origin !== undefined && req.headers.origin !== origin) return void end(403);

    const route = `${req.method} ${req.url}`;
    const asset = req.method === 'GET' ? o.assets[req.url ?? ''] : undefined;
    if (asset) return void end(200, asset.body, asset.type);
    if (route === 'POST /open') {
      const given = await read(req);
      if (code === null || !same(given, code)) return void end(401);
      code = null;
      return void end(200, key);
    }
    if (!same(req.headers.authorization ?? '', `Bearer ${key}`)) return void end(401);
    if (route === 'GET /events') {
      res.writeHead(200, { ...HEADERS, 'Content-Type': 'application/x-ndjson' });
      res.flushHeaders();
      windows.add(res);
      o.onWindows(windows.size);
      res.on('close', () => {
        windows.delete(res);
        o.onWindows(windows.size);
      });
      return;
    }
    if (route === 'POST /panel') {
      const m = JSON.parse(await read(req));
      end(204);
      o.onMessage(m);
      return;
    }
    if (req.method === 'POST' && req.url?.startsWith('/ask/')) {
      const question = JSON.parse(await read(req));
      try {
        const answer = await o.onAsk(req.url.slice('/ask/'.length), question);
        end(200, JSON.stringify(answer), 'application/json');
      } catch (err) {
        end(500, (err as Error).message);
      }
      return;
    }
    end(404);
  }

  const server = createServer((req, res) => {
    answer(req, res).catch(() => {
      if (!res.headersSent) res.writeHead(400, HEADERS);
      res.end();
    });
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  return {
    link: `${origin}/#${code}`,
    send(m) {
      const line = `${JSON.stringify(m)}\n`;
      for (const w of windows) w.write(line);
    },
    close() {
      server.close();
      server.closeAllConnections();
    },
  };
}
