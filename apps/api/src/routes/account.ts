import {
  ACCOUNT_ERROR_CODES,
  type AccountInfo,
  DeleteAccountRequest,
  SetNameRequest,
  type SetNameResponse,
  SIGN_IN_METHODS,
} from '@ipp/contracts';
import { account, user as users } from '@ipp/db';
import { eq } from '@ipp/db/orm';
import { Hono } from 'hono';
import { deleteAccount } from '../account/delete';
import type { Ctx } from '../context';
import { type Env, parseBody, requireAccount } from '../http/app';
import { HttpError, rateLimited, unauthorized } from '../http/errors';

const RECENT_SIGN_IN_MS = 15 * 60_000;

export function accountRoutes(ctx: Ctx) {
  const r = new Hono<Env>();

  /** How the user signs in, and the hash of the password if there is one. */
  async function credentials(userId: string) {
    const rows = await ctx.db
      .select({ provider: account.providerId, password: account.password })
      .from(account)
      .where(eq(account.userId, userId));
    const hash = rows.find((a) => a.provider === 'credential')?.password ?? null;
    const methods = SIGN_IN_METHODS.filter((m) =>
      m === 'password' ? hash !== null : rows.some((a) => a.provider === m),
    );
    return { hash, methods };
  }

  r.get('/account', async (c) => {
    const { methods } = await credentials(requireAccount(c).id);
    const out: AccountInfo = { methods };
    return c.json(out);
  });

  r.put('/account/name', async (c) => {
    const user = requireAccount(c);
    const { name } = await parseBody(c, SetNameRequest);
    const wait = await ctx.limiter.hit([
      { key: `name:u:${user.id}`, ...ctx.config.limits.nameChanges.userBurst },
    ]);
    if (wait > 0) throw rateLimited(wait);
    await ctx.db.update(users).set({ name, updatedAt: new Date() }).where(eq(users.id, user.id));
    const out: SetNameResponse = { name };
    return c.json(out);
  });

  r.post('/account/delete', async (c) => {
    const user = requireAccount(c);
    const { password } = await parseBody(c, DeleteAccountRequest);
    const { hash } = await credentials(user.id);
    if (hash !== null) {
      const l = ctx.config.limits.passwordChecks;
      const wait = await ctx.limiter.hit([
        { key: `pwcheck:u:${user.id}:burst`, ...l.userBurst },
        { key: `pwcheck:u:${user.id}:day`, ...l.userDaily },
      ]);
      if (wait > 0) throw rateLimited(wait);
      const auth = await ctx.auth.$context;
      if (!password || !(await auth.password.verify({ hash, password })))
        throw new HttpError(403, ACCOUNT_ERROR_CODES.wrongPassword, 'That is not your password.');
    } else {
      const session = await ctx.auth.api.getSession({ headers: c.req.raw.headers });
      if (!session) throw unauthorized();
      if (Date.now() - session.session.createdAt.getTime() > RECENT_SIGN_IN_MS)
        throw new HttpError(
          403,
          ACCOUNT_ERROR_CODES.signInAgain,
          'Sign in again first, to show that it is you.',
        );
    }
    await deleteAccount(ctx, user.id);
    // The session went with the account; this only clears the browser's cookie.
    const out = await ctx.auth.api
      .signOut({ headers: c.req.raw.headers, asResponse: true })
      .catch(() => null);
    for (const cookie of out?.headers.getSetCookie() ?? [])
      c.header('set-cookie', cookie, { append: true });
    return c.json({ ok: true });
  });

  return r;
}
