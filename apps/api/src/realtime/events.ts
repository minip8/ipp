import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import { CAPS, ClientEvent, type Language, type ServerEvent } from '@ipp/contracts';
import { messages, pads, timelineEvents } from '@ipp/db';
import { and, eq, isNull } from '@ipp/db/orm';
import { WebSocket, WebSocketServer } from 'ws';
import type { Ctx } from '../context';
import { HttpError } from '../http/errors';
import { changeLanguage, observerRefused } from '../pads/service';
import { roundView } from '../quant/round';
import { messageView } from '../views';
import type { RoomClient } from './rooms';
import { admitMember, closeIfRemoved, memberRole, startHeartbeat } from './sockets';

const MAX_FRAME_BYTES = 64 * 1024;

export class EventsGateway {
  private readonly wss = new WebSocketServer({ noServer: true, maxPayload: MAX_FRAME_BYTES });
  private heartbeat: NodeJS.Timeout;

  constructor(private readonly ctx: Ctx) {
    this.heartbeat = startHeartbeat(this.wss);
  }

  async handleUpgrade(
    req: IncomingMessage,
    socket: Duplex,
    head: Buffer,
    padId: string,
    ticket: string | null,
  ) {
    const userId = await admitMember(this.ctx, socket, padId, ticket);
    if (!userId) return;
    this.wss.handleUpgrade(req, socket, head, (ws) => this.onConnection(ws, padId, userId));
  }

  private onConnection(ws: WebSocket, padId: string, userId: string): void {
    const { ctx } = this;
    const client: RoomClient = {
      userId,
      send: (data) => {
        if (ws.readyState === WebSocket.OPEN) ws.send(data);
      },
      close: (code, reason) => ws.close(code, reason),
    };
    ctx.rooms.join(padId, client);
    void closeIfRemoved(ctx, padId, userId, (code, reason) => ws.close(code, reason));
    ws.on('close', () => {
      ctx.rooms.leave(padId, client);
      if (ctx.rooms.count(padId) === 0 && ctx.collab.connectionCount(padId) === 0)
        ctx.ai.release(padId);
    });
    ws.on('error', () => {});
    let chain = Promise.resolve();
    ws.on('message', (data, isBinary) => {
      chain = chain.then(async () => {
        // A socket being closed still delivers frames until the other end answers.
        if (ws.readyState !== WebSocket.OPEN) return;
        await this.onMessage(client, padId, userId, isBinary ? null : data.toString()).catch(
          (err) => {
            ctx.log.error({ err, padId }, 'event handling failed');
            send(client, { type: 'error', code: 'internal', message: 'Something went wrong' });
          },
        );
      });
    });
    void this.sendRound(padId, client).catch((err) =>
      ctx.log.error({ err, padId }, 'sending the round failed'),
    );
    void this.maybeStartSession(padId);
  }

  /**
   * A quant pad's round as it is now, to a socket that just connected. The web fetches the pad
   * again too, but the question panel should not wait for that to show the round it is timing.
   */
  private async sendRound(padId: string, client: RoomClient): Promise<void> {
    const round = await roundView(this.ctx, padId);
    if (round) send(client, { type: 'round.updated', round });
  }

  private async maybeStartSession(padId: string): Promise<void> {
    const updated = await this.ctx.db
      .update(pads)
      .set({ sessionStartedAt: new Date() })
      .where(and(eq(pads.id, padId), isNull(pads.sessionStartedAt), eq(pads.status, 'active')))
      .returning({ id: pads.id });
    if (updated.length) this.ctx.ai.trigger(padId, { type: 'session_started' });
  }

  private async onMessage(
    client: RoomClient,
    padId: string,
    userId: string,
    raw: string | null,
  ): Promise<void> {
    const { ctx } = this;
    if (raw === null)
      return send(client, { type: 'error', code: 'bad_event', message: 'Text frames only' });
    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch {
      return send(client, { type: 'error', code: 'bad_event', message: 'Invalid JSON' });
    }
    const parsed = ClientEvent.safeParse(json);
    if (!parsed.success)
      return send(client, {
        type: 'error',
        code: 'bad_event',
        message: 'Unknown or invalid event',
      });
    const ev = parsed.data;
    if (ev.type === 'ping') return send(client, { type: 'pong' });

    const [pad] = await ctx.db
      .select({ status: pads.status, kind: pads.kind, ownerId: pads.ownerId, format: pads.format })
      .from(pads)
      .where(eq(pads.id, padId));
    if (pad?.status !== 'active') {
      return send(client, { type: 'error', code: 'pad_ended', message: 'This pad has ended' });
    }
    // Asked for each event and not once per socket: a guest's role moves with them to an account.
    const observer = pad.kind === 'room' && (await memberRole(ctx, padId, userId)) === 'observer';
    if (observer && ev.type === 'telemetry') return;
    if (observer && ev.type === 'language') {
      const { code, message } = observerRefused();
      return send(client, { type: 'error', code, message });
    }
    if (ev.type === 'telemetry' || ev.type === 'language') {
      const wait = await ctx.limiter.hit([
        { key: `padev:u:${userId}:${padId}`, ...ctx.config.limits.padEvents.userBurst },
      ]);
      if (wait > 0) {
        return send(client, {
          type: 'error',
          code: 'rate_limited',
          message: `Slow down; try again in ${wait}s`,
        });
      }
    }
    switch (ev.type) {
      case 'chat.send': {
        const text = ev.text.trim();
        if (!text) return;
        if (text.length > CAPS.chatChars) {
          return send(client, {
            type: 'error',
            code: 'too_long',
            message: `Messages are limited to ${CAPS.chatChars} characters`,
          });
        }
        const l = ctx.config.limits.chat;
        const wait = await ctx.limiter.hit([
          { key: `chat:u:${userId}:burst`, ...l.userBurst },
          { key: `chat:u:${userId}:day`, ...l.userDaily },
        ]);
        if (wait > 0) {
          return send(client, {
            type: 'error',
            code: 'rate_limited',
            message: `Slow down; try again in ${wait}s`,
          });
        }
        const [row] = await ctx.db
          .insert(messages)
          .values({
            padId,
            role:
              observer || (pad.kind === 'room' && pad.ownerId === userId)
                ? 'interviewer'
                : 'candidate',
            observer,
            kind: 'chat',
            intent: null,
            text,
            via: ev.via,
            userId,
          })
          .returning();
        if (!row) return;
        ctx.rooms.broadcast(padId, { type: 'message.created', message: messageView(row) });
        if (pad.kind !== 'room')
          ctx.ai.trigger(padId, { type: 'candidate_message', text, via: ev.via, userId });
        return;
      }
      case 'telemetry': {
        if (pad.format === 'quant' && ev.kind === 'paste') return;
        const chars = clampInt(ev.chars);
        const ms = clampInt(ev.ms);
        await ctx.db.insert(timelineEvents).values({
          padId,
          event:
            ev.kind === 'paste'
              ? { type: 'paste', chars: chars ?? 0 }
              : { type: 'blur', ms: ms ?? 0 },
        });
        ctx.ai.trigger(padId, {
          type: 'telemetry',
          kind: ev.kind,
          ...(chars !== undefined ? { chars } : {}),
          ...(ms !== undefined ? { ms } : {}),
        });
        return;
      }
      case 'language': {
        try {
          await changeLanguage(ctx, padId, ev.language as Language, userId);
        } catch (err) {
          // e.g. language_unavailable (the problem does not offer this language), or
          // wrong_format (a quant pad has no language).
          if (!(err instanceof HttpError)) throw err;
          send(client, { type: 'error', code: err.code, message: err.message });
        }
        return;
      }
    }
  }

  stop(): void {
    clearInterval(this.heartbeat);
    for (const ws of this.wss.clients) ws.terminate();
    this.wss.close();
  }
}

function send(client: RoomClient, event: ServerEvent): void {
  client.send(JSON.stringify(event));
}

function clampInt(v: number | undefined): number | undefined {
  if (v === undefined) return undefined;
  return Math.max(0, Math.min(v, 10_000_000));
}
