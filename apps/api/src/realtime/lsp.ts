import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import { LSP_CLOSE } from '@ipp/contracts';
import { pads } from '@ipp/db';
import { eq } from '@ipp/db/orm';
import { WebSocket, WebSocketServer } from 'ws';
import type { Ctx } from '../context';
import { admitMember, closeIfRemoved, memberRole, startHeartbeat } from './sockets';

const MAX_REQUEST_BYTES = 512 * 1024;
const MAX_ANSWER_BYTES = 4 * 1024 * 1024;
/** Frames held while the connection to apps/lsp opens: the buffer, and little else. */
const MAX_WAITING = 20;

/**
 * Relays a pad's code-intelligence socket to apps/lsp. That service holds nothing but the text the
 * same browser sent it, so this end only decides who may use one; the frames are checked there,
 * and the answers in the browser.
 */
export class LspGateway {
  private readonly wss = new WebSocketServer({ noServer: true, maxPayload: MAX_REQUEST_BYTES });
  private readonly heartbeat = startHeartbeat(this.wss);
  private readonly open = new Map<string, WebSocket[]>();
  private readonly padOf = new WeakMap<WebSocket, string>();

  constructor(private readonly ctx: Ctx) {}

  async handleUpgrade(
    req: IncomingMessage,
    socket: Duplex,
    head: Buffer,
    padId: string,
    ticket: string | null,
  ): Promise<void> {
    const userId = await admitMember(this.ctx, socket, padId, ticket);
    if (!userId) return;
    const [pad] = await this.ctx.db
      .select({ status: pads.status, format: pads.format })
      .from(pads)
      .where(eq(pads.id, padId));
    // It is for writing code, which an observer does not.
    const writes = (await memberRole(this.ctx, padId, userId)) !== 'observer';
    const path = this.ctx.config.lspSocket;
    this.wss.handleUpgrade(req, socket, head, (ws) => {
      if (!path || !writes || pad?.status !== 'active' || pad.format !== 'coding')
        return ws.close(LSP_CLOSE.unavailable);
      this.padOf.set(ws, padId);
      this.claimSlot(ws, userId);
      void closeIfRemoved(this.ctx, padId, userId, () => ws.terminate());
      this.relay(ws, path);
    });
  }

  /** The newest sockets win: an older one may belong to a tab that is no longer looked at. */
  private claimSlot(ws: WebSocket, userId: string): void {
    const mine = this.open.get(userId) ?? [];
    this.open.set(userId, mine);
    mine.push(ws);
    while (mine.length > this.ctx.config.limits.lspSocketsPerUser)
      mine.shift()?.close(LSP_CLOSE.busy);
    ws.on('close', () => {
      const at = mine.indexOf(ws);
      if (at >= 0) mine.splice(at, 1);
      if (mine.length === 0 && this.open.get(userId) === mine) this.open.delete(userId);
    });
  }

  /** One pad's sockets, for someone who is no longer in it. */
  closeUser(padId: string, userId: string): void {
    for (const ws of [...(this.open.get(userId) ?? [])])
      if (this.padOf.get(ws) === padId) ws.terminate();
  }

  /** Every socket of an account, whatever the pad. */
  dropSockets(userId: string, code: number, reason: string): void {
    for (const ws of [...(this.open.get(userId) ?? [])]) ws.close(code, reason);
  }

  private relay(browser: WebSocket, path: string): void {
    const server = new WebSocket(`ws+unix:${path}`, { maxPayload: MAX_ANSWER_BYTES });
    const waiting: string[] = [];
    browser.on('error', () => {});
    browser.on('message', (data, isBinary) => {
      if (isBinary) return browser.close(LSP_CLOSE.badMessage);
      const text = data.toString();
      if (server.readyState === WebSocket.OPEN) server.send(text);
      else if (server.readyState === WebSocket.CONNECTING && waiting.length < MAX_WAITING)
        waiting.push(text);
    });
    browser.on('close', () => server.terminate());
    server.on('open', () => {
      for (const text of waiting.splice(0)) server.send(text);
    });
    server.on('message', (data) => {
      if (browser.readyState === WebSocket.OPEN) browser.send(data.toString());
    });
    server.on('error', (err) => this.ctx.log.debug({ err }, 'language server connection failed'));
    server.on('close', (code) => browser.close(code >= 4000 ? code : LSP_CLOSE.busy));
  }

  stop(): void {
    clearInterval(this.heartbeat);
    for (const ws of this.wss.clients) ws.terminate();
    this.wss.close();
  }
}
