/**
 * Better Auth is mounted by the API at /api/auth (proxied through the web origin, so the session
 * cookie is first-party). We call its documented REST endpoints directly rather than shipping
 * the Better Auth client.
 */
import { ApiRequestError } from './api';
import { sessionEnded } from './session';

async function authPost(path: string, body: unknown): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(`/api/auth${path}`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body ?? {}),
    });
  } catch {
    throw new ApiRequestError(0, 'network', 'Could not reach the server. Check your connection.');
  }
  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const j = (json ?? {}) as {
      message?: string;
      code?: string;
      error?: { message?: string; code?: string; retryAfter?: number };
    };
    // Not the answer to a wrong password: the session this page was using is gone.
    if (res.status === 401 && j.code === 'UNAUTHORIZED') {
      sessionEnded();
      throw new ApiRequestError(401, 'unauthorized', 'You need to sign in.');
    }
    const retry =
      Number(res.headers.get('x-retry-after') ?? res.headers.get('retry-after')) ||
      j.error?.retryAfter;
    const message =
      res.status === 429
        ? 'Too many attempts. Wait a moment and try again.'
        : (j.message ?? j.error?.message ?? defaultAuthMessage(res.status));
    throw new ApiRequestError(
      res.status,
      j.code ?? j.error?.code ?? `http_${res.status}`,
      message,
      retry || undefined,
    );
  }
  return json;
}

function defaultAuthMessage(status: number) {
  if (status === 401) return 'Email or password is incorrect.';
  if (status === 422 || status === 400) return 'Check the details and try again.';
  return 'Sign-in is unavailable right now.';
}

export const auth = {
  signIn: (email: string, password: string) =>
    authPost('/sign-in/email', { email, password, rememberMe: true }),
  signUp: (name: string, email: string, password: string) =>
    authPost('/sign-up/email', { name, email, password }),
  signOut: () => authPost('/sign-out', {}),
  /** `page` is where to come back to when it does not work out. */
  async social(provider: 'github' | 'google', callbackPath: string, page: string) {
    const json = (await authPost('/sign-in/social', {
      provider,
      callbackURL: new URL(callbackPath, window.location.origin).toString(),
      errorCallbackURL: new URL(page, window.location.origin).toString(),
    })) as { url?: string } | null;
    if (!json?.url) throw new Error('That sign-in could not be started. Please try again.');
    window.location.assign(json.url);
  },
  requestPasswordReset: (email: string) => authPost('/request-password-reset', { email }),
  resetPassword: (token: string, newPassword: string) =>
    authPost('/reset-password', { token, newPassword }),
  changePassword: (currentPassword: string, newPassword: string) =>
    authPost('/change-password', { currentPassword, newPassword, revokeOtherSessions: true }),
  signOutOthers: () => authPost('/revoke-other-sessions', {}),
};

export const isExistingAccount = (err: unknown) =>
  err instanceof ApiRequestError && err.code.startsWith('USER_ALREADY_EXISTS');

/** The field an error from sign-in, sign-up or a new password is about. */
export function authErrorField(err: unknown): 'name' | 'email' | 'password' | null {
  if (!(err instanceof ApiRequestError)) return null;
  if (isExistingAccount(err) || err.code === 'INVALID_EMAIL') return 'email';
  if (err.code === 'INVALID_NAME') return 'name';
  if (err.code.includes('PASSWORD')) return 'password';
  return null;
}

/** A sign-in page's address with the destination kept. */
export const withNext = (page: string, next: string | null) =>
  next === null ? page : `${page}?next=${encodeURIComponent(safeNext(next))}`;

/** The address typed on one of these pages, for the next one. In memory: it is not for a URL. */
let email = '';
export const typedEmail = {
  get: () => email,
  set(value: string) {
    email = value;
  },
};

/**
 * Only allow same-origin relative redirects after sign-in. Browsers strip tabs/newlines from URLs
 * and treat `\` as `/`, so `/\t/evil.com` or `/\\evil.com` would become `//evil.com`: reject any
 * control character or backslash, and confirm the resolved URL stays on the same origin.
 */
export function safeNext(next: string | null | undefined, fallback = '/dashboard'): string {
  if (!next?.startsWith('/') || next.startsWith('//')) return fallback;
  // biome-ignore lint/suspicious/noControlCharactersInRegex: rejecting control characters is the point
  if (/[\u0000-\u001f\u007f\\]/.test(next)) return fallback;
  const base = 'http://ipp.invalid';
  let url: URL;
  try {
    url = new URL(next, base);
  } catch {
    return fallback;
  }
  if (url.origin !== base || url.pathname.startsWith('//')) return fallback;
  return url.pathname + url.search + url.hash;
}

export function socialErrorMessage(code: string | null): string | null {
  if (!code) return null;
  if (code === 'account_not_linked') {
    return 'An account with that email already exists. Sign in with your email and password instead.';
  }
  if (code === 'access_denied') return 'Sign-in was cancelled.';
  return 'That sign-in did not complete. Please try again.';
}
