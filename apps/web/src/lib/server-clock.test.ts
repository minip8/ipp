import { afterEach, expect, it, vi } from 'vitest';
import { makeRoomDetail, ROOM_PAD_ID } from '../../e2e/fixtures';
import { api, sendRequest } from './api';
import { sendEarly } from './early';
import { serverNow } from './server-clock';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('a pad answered early, long before the page asked, does not set the clock back', async () => {
  vi.useFakeTimers();
  const ahead = 60_000;
  vi.stubGlobal('fetch', async () => {
    const now = new Date(Date.now() + ahead).toISOString();
    return new Response(JSON.stringify({ ...makeRoomDetail(), now }));
  });
  sendEarly([{ path: `/pads/${ROOM_PAD_ID}` }], sendRequest);
  await vi.advanceTimersByTimeAsync(8_000);
  await api.pad(ROOM_PAD_ID);
  expect(serverNow() - Date.now()).toBe(ahead);
});
