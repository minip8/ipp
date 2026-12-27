/** Stands in for VS Code around the panel, whose script comes after this one. */
import type { FromWindow, ToWindow } from '../messages';

const KEY = 'key';
const RETRY_MS = 1000;
const $ = (id: string) => document.getElementById(id) as HTMLElement;
const title = document.title;
let gone = false;

/** One after the other, so that they arrive in the order they were sent. */
let sending: Promise<unknown> = Promise.resolve();
function send(m: FromWindow): void {
  sending = sending
    .then(() =>
      fetch('/panel', {
        method: 'POST',
        headers: { Authorization: `Bearer ${sessionStorage.getItem(KEY)}` },
        body: JSON.stringify(m),
      }),
    )
    .catch(() => notice('interview++ did not get that. Is it still running in the terminal?'));
}

let hiding: ReturnType<typeof setTimeout> | undefined;
function notice(text: string, stay = false): void {
  $('notice').textContent = text;
  $('notice').hidden = !text;
  clearTimeout(hiding);
  if (!stay) hiding = setTimeout(() => notice('', true), 10_000);
}

Object.assign(window, {
  acquireVsCodeApi: () => ({
    // `ready` is sent once there is a connection to answer it on.
    postMessage: (m: FromWindow) => m.type !== 'ready' && send(m),
    getState: () => JSON.parse(sessionStorage.getItem('state') ?? 'null') ?? undefined,
    setState: (state: unknown) => sessionStorage.setItem('state', JSON.stringify(state)),
  }),
});

function receive(m: ToWindow): void {
  switch (m.type) {
    case 'notice':
      notice(m.text);
      return;
    case 'confirmFinish':
      if (confirm(m.text)) send({ type: 'finish', sure: true });
      return;
    case 'copy':
      navigator.clipboard.writeText(m.text).then(
        () => notice('Copied.'),
        () => notice('The browser did not allow copying.'),
      );
      return;
    case 'savedAt':
      $('saved-at').textContent = `Last saved ${new Date(m.at).toLocaleTimeString()}.`;
      return;
    case 'init':
      document.title = m.title;
      break;
    case 'message':
      if (m.message.role === 'interviewer' && !m.old && !document.hasFocus())
        document.title = `● ${document.title.replace(/^● /, '')}`;
      break;
  }
  window.dispatchEvent(new MessageEvent('message', { data: m }));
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
async function listen(): Promise<void> {
  const k = await key();
  const r = k && (await fetch('/events', { headers: { Authorization: `Bearer ${k}` } }));
  if (!r || r.status === 401) {
    gone = true;
    notice('This link has been used already. Start interview++ again to get a new window.', true);
    return;
  }
  if (!r.ok || !r.body) return;
  notice('', true);
  send({ type: 'ready' });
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

async function stayConnected(): Promise<void> {
  while (!gone) {
    await listen().catch(() => {});
    if (gone) return;
    notice('interview++ has stopped. Start it again in the terminal to continue.', true);
    await new Promise((r) => setTimeout(r, RETRY_MS));
  }
}

window.addEventListener('focus', () => {
  document.title = document.title.replace(/^● /, '') || title;
});
window.addEventListener('keydown', (e) => {
  if (e.code !== 'Quote' || !(e.ctrlKey || e.metaKey)) return;
  e.preventDefault();
  $(e.shiftKey ? 'submit' : 'samples').click();
});
// The interviewer's words can have links; followed here they would replace the interview.
window.addEventListener('click', (e) => {
  const link = (e.target as Element).closest('a');
  if (!link) return;
  e.preventDefault();
  if (/^https?:/.test(link.href)) window.open(link.href, '_blank', 'noopener');
});
// After the panel's own script, which has to be listening.
window.addEventListener('DOMContentLoaded', () => void stayConnected());
