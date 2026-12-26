import { describe, expect, it, vi } from 'vitest';
import { earlyRequests, sendEarly, takeEarly } from './early';

const answer = (status: number) => async () => new Response('{}', { status });
const settle = () => new Promise((r) => setTimeout(r));

describe('an early answer', () => {
  it('is handed out once per request sent', async () => {
    const ticket = { method: 'POST', path: '/ws-ticket', body: { padId: 'a' } } as const;
    sendEarly([ticket, ticket], answer(200));
    const take = () => takeEarly('POST', '/ws-ticket', JSON.stringify(ticket.body));
    const [one, two] = [take(), take()];
    expect(await one).not.toBe(await two);
    expect(take()).toBeNull();
  });

  it('is forgotten when refused, so that signing in again does not meet the old refusal', async () => {
    sendEarly([{ path: '/pads' }], answer(401));
    await settle();
    expect(takeEarly('GET', '/pads')).toBeNull();
  });

  it('is forgotten when the network failed', async () => {
    sendEarly([{ path: '/pads' }], () => Promise.reject(new TypeError('offline')));
    await settle();
    expect(takeEarly('GET', '/pads')).toBeNull();
  });

  it('is not used after a write, nor long after it came', async () => {
    sendEarly([{ path: '/pads' }], answer(200));
    expect(takeEarly('DELETE', '/pads/a')).toBeNull();
    expect(takeEarly('GET', '/pads')).toBeNull();

    vi.useFakeTimers();
    sendEarly([{ path: '/pads' }], answer(200));
    await vi.advanceTimersByTimeAsync(60_000);
    vi.useRealTimers();
    expect(takeEarly('GET', '/pads')).toBeNull();
  });
});

it('asks for nothing without a session, and for a guest only for the pad', () => {
  const none = new URLSearchParams();
  const pages = ['/software/practice', '/quiz/a', '/pads/a/report', '/settings/account'];
  for (const p of [...pages, '/pads/a']) expect(earlyRequests(p, none, null)).toEqual([]);
  for (const p of pages) expect(earlyRequests(p, none, 'guest')).toEqual([]);
  expect(earlyRequests('/pads/a', none, 'guest').map((r) => r.path)).toEqual([
    '/pads/a',
    '/ws-ticket',
    '/ws-ticket',
  ]);
});
