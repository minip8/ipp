/**
 * Better Auth, mounted at /api/auth. The browser reaches it through the web origin's `/api/*`
 * rewrite, so the base URL (cookies, OAuth callbacks) is WEB_ORIGIN.
 */
import { AccountName, PASSWORD_MAX, PASSWORD_MIN } from '@ipp/contracts';
import { authSchema, type Db, messages, padMembers, runs } from '@ipp/db';
import { eq, sql } from '@ipp/db/orm';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { anonymous } from 'better-auth/plugins';
import type { Logger } from 'pino';
import type { Config } from './config';
import { sendPasswordReset } from './mail';

export function createAuth(
  config: Config,
  db: Db,
  log: Logger,
  onPasswordReset: (userId: string) => Promise<void>,
) {
  const authLog = log.child({ component: 'auth' });
  const { mail } = config;
  return betterAuth({
    logger: {
      level: 'warn',
      log: (level, message) => authLog[level]({}, message),
    },
    appName: 'interview++',
    baseURL: config.webOrigin,
    basePath: '/api/auth',
    secret: config.authSecret,
    trustedOrigins: [config.webOrigin, config.apiOrigin],
    database: drizzleAdapter(db, { provider: 'pg', schema: authSchema }),
    emailAndPassword: {
      enabled: true,
      autoSignIn: true,
      minPasswordLength: PASSWORD_MIN,
      maxPasswordLength: PASSWORD_MAX,
      requireEmailVerification: false,
      revokeSessionsOnPasswordReset: true,
      onPasswordReset: ({ user }) => onPasswordReset(user.id),
      ...(mail
        ? {
            sendResetPassword: async ({ user, token }) => {
              if ((user as { isAnonymous?: boolean | null }).isAnonymous) return;
              await sendPasswordReset(mail, config.webOrigin, user.email, token).catch((err) =>
                log.error({ err: String(err), userId: user.id }, 'password reset mail not sent'),
              );
            },
          }
        : {}),
    },
    verification: {
      storeIdentifier: { default: 'plain', overrides: { 'reset-password': 'hashed' } },
    },
    // Replaced by routes of ours: `request-password-reset` answers later for an address that has an
    // account, and `update-user` takes any name and any picture URL.
    disabledPaths: ['/request-password-reset', '/update-user'],
    hooks: {
      before: createAuthMiddleware(async (c) => {
        if (c.path !== '/sign-up/email') return;
        const name = AccountName.safeParse(c.body?.name);
        if (!name.success)
          throw new APIError('BAD_REQUEST', { code: 'INVALID_NAME', message: 'Enter your name' });
        return { context: { body: { name: name.data } } };
      }),
    },
    // A social sign-in whose email already belongs to a password account is NOT linked to it
    // automatically: Better Auth requires the local email to be verified first, and we do not
    // verify emails. That is deliberate (it blocks pre-registering someone else's address); the
    // web app explains the resulting `account_not_linked` error.
    socialProviders: {
      ...(config.github ? { github: config.github } : {}),
      ...(config.google ? { google: config.google } : {}),
    },
    session: {
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
    },
    rateLimit: { enabled: false },
    advanced: {
      // Better Auth skips its origin and callback-URL validation when NODE_ENV is "test" unless
      // this is set, so say it explicitly: the tests then exercise the real behaviour.
      disableOriginCheck: false,
      useSecureCookies: config.env === 'production',
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: 'lax',
        secure: config.env === 'production',
      },
      database: { generateId: () => crypto.randomUUID() },
      ipAddress: { ipAddressHeaders: ['x-forwarded-for'] },
    },
    telemetry: { enabled: false },
    plugins: [
      anonymous({
        emailDomainName: 'guest.invalid',
        onLinkAccount: async ({ anonymousUser, newUser }) => {
          const from = anonymousUser.user.id;
          const to = newUser.user.id;
          if (from === to) return;
          await db.execute(sql`
            insert into pad_members (pad_id, user_id, role, joined_at)
            select pad_id, ${to}, role, joined_at from pad_members where user_id = ${from}
            on conflict do nothing`);
          // The report names whoever joined by these events.
          await db.execute(sql`
            update timeline_events set event = jsonb_set(event, '{userId}', to_jsonb(${to}::text))
            where event->>'type' = 'joined' and event->>'userId' = ${from}
              and pad_id in (select pad_id from pad_members where user_id = ${from})`);
          await db.delete(padMembers).where(eq(padMembers.userId, from));
          await db.update(runs).set({ userId: to }).where(eq(runs.userId, from));
          await db.update(messages).set({ userId: to }).where(eq(messages.userId, from));
        },
      }),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  image: string | null;
  guest: boolean;
}
