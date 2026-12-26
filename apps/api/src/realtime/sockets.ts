import type { Duplex } from 'node:stream';
import { type PadRole, padMembers } from '@ipp/db';
import { and, eq } from '@ipp/db/orm';
import type { WebSocket, WebSocketServer } from 'ws';
import type { Ctx } from '../context';

export async function memberRole(ctx: Ctx, padId: string, userId: string): Promise<PadRole | null> {
  const [member] = await ctx.db
    .select({ role: padMembers.role })
    .from(padMembers)
    .where(and(eq(padMembers.padId, padId), eq(padMembers.userId, userId)));
  return member?.role ?? null;
}

/**
 * For a socket that has just been registered. Removing a member closes the sockets there are, so
 * one admitted moments before, but registered after, has to look again.
 */
export async function closeIfRemoved(
  ctx: Ctx,
  padId: string,
  userId: string,
  close: (code: number, reason: string) => void,
): Promise<void> {
  try {
    if (!(await memberRole(ctx, padId, userId))) close(4404, 'pad-deleted');
  } catch (err) {
    // Unknown: let the browser connect again.
    ctx.log.error({ err, padId }, 'checking a new socket failed');
    close(1011, 'try-again');
  }
}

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
  return (await memberRole(ctx, padId, claims.userId)) ? claims.userId : reject(403, 'Forbidden');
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
