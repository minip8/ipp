/**
 * Connecting an editor. The editor asks for a pair of codes and opens the website; the user compares
 * the short one and approves in their browser session; the editor, polling with the long one,
 * collects its token. Nothing has to reach the editor from the browser, so it works over SSH and WSL.
 */
import { createHash, randomBytes, randomInt } from 'node:crypto';
import {
  type ClaimEditorTokenResponse,
  EDITOR_CODE_ALPHABET,
  EDITOR_CONNECT,
  EditorUserCode,
  type StartEditorConnectResponse,
} from '@ipp/contracts';
import { editorTokens, user } from '@ipp/db';
import { and, eq, gt } from '@ipp/db/orm';
import type { Ctx } from '../context';

interface Pending {
  label: string;
  status: 'pending' | 'denied' | 'approved';
  userId?: string;
  decidedAt?: number;
}

const UNUSED_DAYS = 90;
const TOUCH_MS = 3_600_000;
const TOKEN = /^ippe_[A-Za-z0-9_-]{43}$/;

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
const deviceKey = (ctx: Ctx, hash: string) => `${ctx.config.redisPrefix}edc:d:${hash}`;
const userKey = (ctx: Ctx, code: string) => `${ctx.config.redisPrefix}edc:u:${code}`;
const voidKey = (ctx: Ctx, userId: string) => `${ctx.config.redisPrefix}edc:void:${userId}`;

/** Disconnects the user's editors, and those approved whose token was not collected yet. */
export async function revokeEditors(ctx: Ctx, userId: string): Promise<void> {
  await ctx.redis.set(voidKey(ctx, userId), Date.now(), 'EX', EDITOR_CONNECT.expiresInSec);
  await ctx.db.delete(editorTokens).where(eq(editorTokens.userId, userId));
}

function newUserCode(): string {
  const letters = Array.from(
    { length: 8 },
    () => EDITOR_CODE_ALPHABET[randomInt(EDITOR_CODE_ALPHABET.length)],
  ).join('');
  return `${letters.slice(0, 4)}-${letters.slice(4)}`;
}

export async function startConnect(ctx: Ctx, label: string): Promise<StartEditorConnectResponse> {
  const { expiresInSec, intervalSec } = EDITOR_CONNECT;
  const deviceCode = randomBytes(32).toString('base64url');
  const hash = sha256(deviceCode);
  let userCode = newUserCode();
  while ((await ctx.redis.set(userKey(ctx, userCode), hash, 'EX', expiresInSec, 'NX')) !== 'OK')
    userCode = newUserCode();
  const pending: Pending = { label, status: 'pending' };
  await ctx.redis.set(deviceKey(ctx, hash), JSON.stringify(pending), 'EX', expiresInSec);
  const url = `${ctx.config.webOrigin}/connect?code=${userCode}`;
  return { deviceCode, userCode, url, expiresInSec, intervalSec };
}

export async function pendingLabel(ctx: Ctx, userCode: string): Promise<string | null> {
  if (!EditorUserCode.safeParse(userCode).success) return null;
  const hash = await ctx.redis.get(userKey(ctx, userCode));
  const raw = hash && (await ctx.redis.get(deviceKey(ctx, hash)));
  return raw ? (JSON.parse(raw) as Pending).label : null;
}

/** False when the code is unknown, expired or already decided. */
export async function decideConnect(
  ctx: Ctx,
  userCode: string,
  userId: string,
  approve: boolean,
): Promise<boolean> {
  if (!EditorUserCode.safeParse(userCode).success) return false;
  // Taken, not read: of two answers at once, only one counts.
  const hash = await ctx.redis.getdel(userKey(ctx, userCode));
  const raw = hash && (await ctx.redis.get(deviceKey(ctx, hash)));
  if (!raw) return false;
  const decided: Pending = {
    label: (JSON.parse(raw) as Pending).label,
    status: approve ? 'approved' : 'denied',
    userId,
    decidedAt: Date.now(),
  };
  const set = await ctx.redis.set(
    deviceKey(ctx, hash),
    JSON.stringify(decided),
    'KEEPTTL',
    // Expired since it was read: do not bring it back without an expiry.
    'XX',
  );
  return set === 'OK';
}

export async function claimToken(ctx: Ctx, deviceCode: string): Promise<ClaimEditorTokenResponse> {
  const key = deviceKey(ctx, sha256(deviceCode));
  const seen = await ctx.redis.get(key);
  if (!seen) return { status: 'expired' };
  if ((JSON.parse(seen) as Pending).status === 'pending') return { status: 'pending' };
  const raw = await ctx.redis.getdel(key);
  if (!raw) return { status: 'expired' };
  const p = JSON.parse(raw) as Pending;
  if (p.status !== 'approved' || !p.userId) return { status: 'denied' };
  const voided = Number(await ctx.redis.get(voidKey(ctx, p.userId)));
  if (voided >= (p.decidedAt ?? 0) && voided > 0) return { status: 'denied' };
  const [owner] = await ctx.db
    .select({ id: user.id, name: user.name })
    .from(user)
    .where(eq(user.id, p.userId));
  if (!owner) return { status: 'denied' };
  const token = `ippe_${randomBytes(32).toString('base64url')}`;
  await ctx.db
    .insert(editorTokens)
    .values({ userId: owner.id, tokenHash: sha256(token), label: p.label });
  return { status: 'approved', token, user: owner };
}

export async function editorOf(
  ctx: Ctx,
  authorization: string | undefined,
): Promise<{ tokenId: string; userId: string } | null> {
  const token = /^Bearer (.+)$/.exec(authorization ?? '')?.[1];
  if (!token || !TOKEN.test(token)) return null;
  const now = Date.now();
  const [row] = await ctx.db
    .select()
    .from(editorTokens)
    .where(
      and(
        eq(editorTokens.tokenHash, sha256(token)),
        gt(editorTokens.lastUsedAt, new Date(now - UNUSED_DAYS * 86_400_000)),
      ),
    );
  if (!row) return null;
  if (now - row.lastUsedAt.getTime() > TOUCH_MS)
    await ctx.db
      .update(editorTokens)
      .set({ lastUsedAt: new Date(now) })
      .where(eq(editorTokens.id, row.id));
  return { tokenId: row.id, userId: row.userId };
}
