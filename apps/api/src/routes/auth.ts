/** Better Auth's endpoints under `/auth/*`, and what this application does around them. */
import { createHash } from 'node:crypto';
import { RequestPasswordReset } from '@ipp/contracts';
import { Hono } from 'hono';
import { dropUserSockets, forgetResetLinks } from '../account/sessions';
import type { Ctx } from '../context';
import { type C, type Env, parseBody } from '../http/app';
import { HttpError, notFound, rateLimited } from '../http/errors';

/** What a guest may call: ways to become somebody else. The rest manages an account. */
const GUEST_PATHS =
  /^\/(sign-(in|up)\/[^/]+|callback\/[^/]+|sign-out|get-session|error|reset-password(\/[^/]+)?)$/;

export function authRoutes(ctx: Ctx) {
  const r = new Hono<Env>();
  const { log } = ctx;

  const sessionOf = (c: C) =>
    ctx.auth.api.getSession({ headers: c.req.raw.headers }).catch(() => null);

  async function limitPerAddress(c: C) {
    const l = ctx.config.limits.auth;
    const ip = c.get('ip');
    const wait = await ctx.limiter.hit([
      { key: `auth:ip:${ip}:burst`, ...l.ipBurst },
      { key: `auth:ip:${ip}:day`, ...l.ipDaily },
    ]);
    if (wait > 0) throw rateLimited(wait);
  }

  /**
   * Answers before it looks whether the address has an account, so that neither the answer nor the
   * time it takes tells. A mail that could not be sent is therefore only in the log.
   */
  r.post('/auth/request-password-reset', async (c) => {
    await limitPerAddress(c);
    if (!ctx.config.mail) throw notFound('Password reset');
    const { email } = await parseBody(c, RequestPasswordReset);
    const l = ctx.config.limits.passwordResets;
    const address = createHash('sha256').update(email).digest('hex');
    const wait = await ctx.limiter.hit([
      { key: `pwreset:${address}:burst`, ...l.emailBurst },
      { key: `pwreset:${address}:day`, ...l.emailDaily },
    ]);
    if (wait > 0) throw rateLimited(wait);
    void ctx.auth.api
      .requestPasswordReset({ body: { email } })
      .catch((err) => log.error({ err: String(err) }, 'password reset request failed'));
    return c.json({ ok: true });
  });

  r.on(['GET', 'POST'], '/auth/*', async (c) => {
    const path = c.req.path.slice('/api/auth'.length).replace(/\/+$/, '');
    // Guest users are created only by joining a room (POST /api/pads/join-guest), never here.
    if (path === '/sign-in/anonymous' || path === '/delete-anonymous-user') throw notFound();
    if (c.req.method === 'POST') await limitPerAddress(c);

    if (path === '/sign-out') {
      const session = await sessionOf(c);
      const res = await ctx.auth.handler(c.req.raw);
      if (c.req.method === 'POST' && res.ok && session?.user) {
        const userId = session.user.id;
        try {
          if (await ctx.aiKeys.delete(userId)) await ctx.ai.keyChanged(userId);
        } catch (err) {
          log.warn({ err: String(err), userId }, 'removing AI key on sign-out failed');
        }
      }
      return res;
    }
    if (GUEST_PATHS.test(path)) return ctx.auth.handler(c.req.raw);

    const user = (await sessionOf(c))?.user as
      | { id: string; isAnonymous?: boolean | null }
      | undefined;
    if (user?.isAnonymous)
      throw new HttpError(403, 'account_required', 'Sign in with an account to do this');
    if (user && path === '/change-password') {
      const l = ctx.config.limits.passwordChecks;
      const wait = await ctx.limiter.hit([
        { key: `pwcheck:u:${user.id}:burst`, ...l.userBurst },
        { key: `pwcheck:u:${user.id}:day`, ...l.userDaily },
      ]);
      if (wait > 0) throw rateLimited(wait);
    }
    const res = await ctx.auth.handler(c.req.raw);
    if (res.ok && user && (path === '/change-password' || path === '/revoke-other-sessions')) {
      if (path === '/change-password') await forgetResetLinks(ctx, user.id);
      dropUserSockets(ctx, user.id);
    }
    return res;
  });

  return r;
}
