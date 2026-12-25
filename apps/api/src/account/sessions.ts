import { editorTokens, verification } from '@ipp/db';
import { eq } from '@ipp/db/orm';
import type { Ctx } from '../context';

/** "Service restart": a browser connects again by itself, which needs a session that still counts. */
const RECONNECT = { code: 1012, reason: 'session-changed' } as const;

/** A socket is only checked when it opens, so one opened with a session that has ended stays up. */
export function dropUserSockets(ctx: Ctx, userId: string): void {
  ctx.rooms.closeUser(userId, RECONNECT.code, RECONNECT.reason);
  ctx.collab.dropSockets(userId, RECONNECT.code, RECONNECT.reason);
  ctx.lsp.closeUser(userId, RECONNECT.code, RECONNECT.reason);
}

/** Links that were sent and not used. The rows of a password reset hold the user's id as value. */
export async function forgetResetLinks(ctx: Ctx, userId: string): Promise<void> {
  await ctx.db.delete(verification).where(eq(verification.value, userId));
}

/** Better Auth has ended the sessions. Whoever had the account may also have connected an editor. */
export async function afterPasswordReset(ctx: Ctx, userId: string): Promise<void> {
  await forgetResetLinks(ctx, userId);
  await ctx.db.delete(editorTokens).where(eq(editorTokens.userId, userId));
  dropUserSockets(ctx, userId);
  ctx.log.info({ userId }, 'password reset');
}
