/**
 * Requests sent while the session check is still running, held until the page that needs them asks.
 *
 * They wait here and not in the query cache: an answer the page never asks for (above all the 401
 * of someone signed out, whom `AuthGate` already sends to sign in) must not count as one of the
 * page's own, which would redirect a second time.
 */
import { storage } from './storage';

export type EarlyRequest = { method?: 'GET' | 'POST'; path: string; body?: unknown };

/** Less than a socket ticket lives (30 s on the server). */
const KEEP_MS = 10_000;

type Held = { method: string; response: Promise<Response> };
const held = new Map<string, Held[]>();

const keyOf = (method: string, path: string, body?: string) => `${method} ${path} ${body ?? ''}`;

function drop(key: string, entry: Held) {
  const left = held.get(key)?.filter((h) => h !== entry) ?? [];
  if (left.length) held.set(key, left);
  else held.delete(key);
}

export function sendEarly(
  requests: readonly EarlyRequest[],
  send: (path: string, method: string, body?: string) => Promise<Response>,
) {
  for (const { method = 'GET', path, body } of requests) {
    const sent = body === undefined ? undefined : JSON.stringify(body);
    const key = keyOf(method, path, sent);
    const entry: Held = { method, response: send(path, method, sent) };
    held.set(key, [...(held.get(key) ?? []), entry]);
    entry.response.then(
      (res) => (res.ok ? setTimeout(() => drop(key, entry), KEEP_MS) : drop(key, entry)),
      () => drop(key, entry),
    );
  }
}

/** The answer to an early request, once; null when there is none, and the caller sends its own. */
export function takeEarly(method: string, path: string, body?: string): Promise<Response> | null {
  const key = keyOf(method, path, body);
  const entry = held.get(key)?.[0];
  if (entry) {
    drop(key, entry);
    return entry.response;
  }
  // A write makes what was read before it out of date.
  if (method !== 'GET')
    for (const [k, entries] of held) if (entries[0]?.method === 'GET') held.delete(k);
  return null;
}

type SessionKind = 'account' | 'guest';
const SESSION_KEY = 'ipp:session';

/**
 * Who this browser last was. The server decides who it is; this only keeps a guest's or a
 * visitor's browser from asking for what they may not have.
 */
export const rememberSession = (kind: SessionKind | null) =>
  kind ? storage.set(SESSION_KEY, kind) : storage.remove(SESSION_KEY);

export function rememberedSession(): SessionKind | null {
  const kind = storage.get<unknown>(SESSION_KEY, null);
  return kind === 'account' || kind === 'guest' ? kind : null;
}

const get = (...paths: string[]): EarlyRequest[] => paths.map((path) => ({ path }));

/** By this browser's days. */
const byDays = (path: string) => `${path}?offsetMin=${-new Date().getTimezoneOffset()}`;
export const localRunDaysPath = () => byDays('/local-runs/days');
export const progressPath = () => byDays('/progress');

/** What a page asks for as soon as it shows, so only what it is sure to need. */
export function earlyRequests(
  pathname: string,
  search: URLSearchParams,
  session: SessionKind | null,
): EarlyRequest[] {
  if (!session) return [];
  const [, first, second, third, fourth, ...rest] = pathname.split('/');
  if (rest.length) return [];
  if (first === 'pads' && second && !third) {
    const ticket: EarlyRequest = { method: 'POST', path: '/ws-ticket', body: { padId: second } };
    // One for the events and one for the shared document.
    return [...get(`/pads/${second}`), ticket, ticket];
  }
  if (session !== 'account') return [];
  // The header asks for the key's status on every page.
  const page = (...paths: string[]) => get('/ai-key', ...paths);
  const view = search.get('view');
  switch (first) {
    case 'pads':
      return third === 'report' && !fourth ? page(`/pads/${second}`) : [];
    case 'settings':
      if (third) return [];
      return page(...(second === 'account' || second === 'editors' ? [`/${second}`] : []));
    case 'progress':
      return second ? [] : page(progressPath());
    case 'interviews':
      return second && !third ? page(`/interviews/${second}`) : [];
    case 'quiz':
      if (second === 'topics')
        return third && !fourth
          ? page(`/quiz/topics/${third}/questions`, '/quiz/topics', '/marks?kind=question')
          : [];
      // Not the attempt: an exam's time left holds for the moment it is read, and this would keep it.
      return second && !third ? page('/quiz/topics') : [];
    case 'software':
    case 'quant':
      if (second === 'roadmap' && !third)
        return page(
          '/quiz/topics',
          ...(view === 'maps'
            ? ['/quiz/roadmap']
            : first === 'software'
              ? ['/problems', '/progress/problems']
              : []),
        );
      if (second === 'interviews' && !third)
        return page(
          `/interviews/overview?track=${first}`,
          '/problems',
          '/quiz/topics',
          '/interview-templates',
        );
      if (second !== 'practice') return [];
      if (third === 'problems' && fourth && first === 'software')
        return page(
          `/problems/${fourth}`,
          '/problems',
          `/problems/${fourth}/local-runs`,
          '/progress/problems',
          '/marks?kind=problem',
          '/pads',
        );
      if (third) return [];
      return page(
        '/quiz/topics',
        `/quiz/history?track=${first}`,
        // What is found takes the place of the cards that need these.
        ...(search.get('search')
          ? []
          : ['/quiz/roadmap', `/quiz/history?track=${first}&status=active`]),
        ...(first === 'software' ? ['/pads', localRunDaysPath()] : []),
        ...(first === 'software' && view === 'problems'
          ? ['/problems', '/progress/problems', '/marks?kind=problem']
          : []),
        ...(first === 'quant' && view === 'games' ? ['/minigames', '/drill/runs'] : []),
      );
    default:
      return [];
  }
}
