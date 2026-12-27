/** The way to the program: what is sent, asked and heard. */
import type { Asks, FromWindow, ToWindow } from '../messages';
import { $ } from './dom';

const KEY = 'key';
const RETRY_MS = 1000;
const STOPPED = 'interview++ has stopped. Start it again in the terminal to continue.';
let gone = false;

let hiding: ReturnType<typeof setTimeout> | undefined;
export function notice(text: string, stay = false): void {
  $('notice').textContent = text;
  $('notice').hidden = !text;
  clearTimeout(hiding);
  if (!stay) hiding = setTimeout(() => notice('', true), 10_000);
}

const post = (path: string, body: unknown) =>
  fetch(path, {
    method: 'POST',
    headers: { Authorization: `Bearer ${sessionStorage.getItem(KEY)}` },
    body: JSON.stringify(body),
  });

/** One after the other, so that they arrive in the order they were sent. */
let sending: Promise<unknown> = Promise.resolve();
export function send(m: FromWindow): void {
  sending = sending.then(() => post('/panel', m)).catch(() => notice(STOPPED));
}

export async function ask<K extends keyof Asks>(
  name: K,
  ...[question]: Asks[K][0] extends null ? [] : [Asks[K][0]]
): Promise<Asks[K][1]> {
  let r: Response;
  try {
    r = await post(`/ask/${name}`, question ?? null);
  } catch {
    throw new Error(STOPPED);
  }
  if (!r.ok) throw new Error((await r.text()) || STOPPED);
  return r.json();
}

async function key(): Promise<string | null> {
  const code = location.hash.slice(1);
  if (code) {
    history.replaceState(null, '', '/');
    const r = await fetch('/open', { method: 'POST', body: code });
    if (r.ok) sessionStorage.setItem(KEY, await r.text());
  }
  return sessionStorage.getItem(KEY);
}

/** Until the connection ends. */
async function listen(connected: () => void, receive: (m: ToWindow) => void): Promise<void> {
  const k = await key();
  const r = k && (await fetch('/events', { headers: { Authorization: `Bearer ${k}` } }));
  if (!r || r.status === 401) {
    gone = true;
    notice('This link has been used already. Start interview++ again to get a new window.', true);
    return;
  }
  if (!r.ok || !r.body) return;
  notice('', true);
  connected();
  const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
  let rest = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    const lines = (rest + value).split('\n');
    rest = lines.pop() ?? '';
    for (const line of lines) receive(JSON.parse(line));
  }
}

export async function stayConnected(
  connected: () => void,
  receive: (m: ToWindow) => void,
): Promise<void> {
  while (!gone) {
    await listen(connected, receive).catch(() => {});
    if (gone) return;
    notice(STOPPED, true);
    await new Promise((r) => setTimeout(r, RETRY_MS));
  }
}
