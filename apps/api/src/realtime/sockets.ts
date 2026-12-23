import type { Duplex } from 'node:stream';
import { padMembers } from '@ipp/db';
import { and, eq } from '@ipp/db/orm';
import type { WebSocket, WebSocketServer } from 'ws';
import type { Ctx } from '../context';

/** The user a single-use ticket admits to the pad, or null once the upgrade has been refused. */
export async function admitMember(
  ctx: Ctx,
  socket: Duplex,
  padId: string,
  ticket: string | null,
): Promise<string | null> {
  const reject = (status: number, text: string) => {
    socket.write(`HTTP/1.1 ${status} ${text}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
    socket.destroy();
    return null;
  };
  const claims = await ctx.tickets.redeem(ticket);
  if (!claims || claims.padId !== padId) return reject(401, 'Unauthorized');
  const [member] = await ctx.db
    .select({ role: padMembers.role })
    .from(padMembers)
    .where(and(eq(padMembers.padId, padId), eq(padMembers.userId, claims.userId)));
  return member ? claims.userId : reject(403, 'Forbidden');
}

/** Drops sockets whose peer went away without closing. */
export function startHeartbeat(wss: WebSocketServer, everyMs = 30_000): NodeJS.Timeout {
  const alive = new WeakMap<WebSocket, boolean>();
  const timer = setInterval(() => {
    for (const ws of wss.clients) {
      if (alive.get(ws) === false) {
        ws.terminate();
        continue;
      }
      if (!alive.has(ws)) ws.on('pong', () => alive.set(ws, true));
      alive.set(ws, false);
      ws.ping();
    }
  }, everyMs);
  timer.unref();
  return timer;
}
