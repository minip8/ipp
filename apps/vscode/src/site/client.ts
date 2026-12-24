import { ApiError } from '@ipp/contracts';
import type { z } from 'zod';

type Kind =
  /** Not reachable, or not answering as interview++ does. Worth trying again later. */
  | 'offline'
  | 'busy'
  | 'unauthorized'
  /** The site understood and said no. */
  | 'refused';

export class SiteError extends Error {
  constructor(
    readonly kind: Kind,
    message: string,
    readonly code = kind as string,
    readonly retryAfterMs = 0,
  ) {
    super(message);
  }
}

/** The token goes to this address, so nothing but https, or this machine, will do. */
export function siteOrigin(setting: string): string {
  let url: URL;
  try {
    url = new URL(setting);
  } catch {
    throw new Error(`"${setting}" is not a web address. Check the setting interviewpp.site.`);
  }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(local && url.protocol === 'http:'))
    throw new Error('The setting interviewpp.site must start with https://');
  return url.origin;
}

interface Request {
  method?: 'GET' | 'POST' | 'DELETE';
  token?: string;
  body?: unknown;
  timeoutMs?: number;
}

export async function siteRequest<S extends z.ZodType>(
  site: string,
  path: string,
  schema: S,
  { method = 'GET', token, body, timeoutMs = 15_000 }: Request = {},
): Promise<z.output<S>> {
  let res: Response;
  let json: unknown;
  try {
    res = await fetch(`${site}/api/ext${path}`, {
      method,
      headers: {
        accept: 'application/json',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      // Following one could carry the token elsewhere.
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
    });
    json = JSON.parse(await res.text());
  } catch {
    throw new SiteError('offline', 'interview++ could not be reached.');
  }
  if (res.ok) {
    const parsed = schema.safeParse(json);
    if (parsed.success) return parsed.data;
    throw new SiteError(
      'refused',
      'The website sent something this version does not understand. Update the extension.',
      'bad_response',
    );
  }
  const error = ApiError.safeParse(json).data?.error;
  if (!error || res.status >= 500)
    throw new SiteError('offline', 'interview++ is not available right now.');
  if (res.status === 401) throw new SiteError('unauthorized', 'You are signed out of interview++.');
  if (res.status === 429)
    throw new SiteError(
      'busy',
      'Too many requests to interview++. Try again shortly.',
      error.code,
      (error.retryAfter ?? 60) * 1000,
    );
  throw new SiteError('refused', error.message, error.code);
}
