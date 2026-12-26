import type { Difficulty } from '@ipp/contracts';

export function formatClock(totalSec: number): string {
  const neg = totalSec < 0;
  const s = Math.abs(Math.trunc(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const body =
    h > 0
      ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
      : `${m}:${String(sec).padStart(2, '0')}`;
  return neg ? `-${body}` : body;
}

export function formatDuration(sec: number): string {
  if (sec < 60) return `${Math.round(sec)}s`;
  const m = Math.round(sec / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h} h ${m % 60} min` : `${h} h`;
}

export function formatMs(ms: number): string {
  if (ms < 1) return '<1 ms';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(ms < 10_000 ? 2 : 1)} s`;
}

/** Of every date in the interface, whose words are English whatever the browser's language. */
export const LOCALE = 'en-GB';

const rtf = new Intl.RelativeTimeFormat(LOCALE, { numeric: 'auto' });

const dayNumber = (t: number) => {
  const d = new Date(t);
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000;
};

/** The unit is chosen after rounding ("1 hour ago", never "60 minutes"), days by the calendar. */
export function formatRelative(iso: string, now = Date.now()): string {
  const then = new Date(iso).getTime();
  const sec = Math.abs(then - now) / 1000;
  const sign = then < now ? -1 : 1;
  if (sec < 45) return 'just now';
  const minutes = Math.round(sec / 60);
  if (minutes < 60) return rtf.format(sign * minutes, 'minute');
  const hours = Math.round(sec / 3600);
  const days = dayNumber(then) - dayNumber(now);
  if (hours < 24 || days === 0) return rtf.format(sign * Math.min(hours, 23), 'hour');
  if (Math.abs(days) < 7) return rtf.format(days, 'day');
  return new Date(iso).toLocaleDateString(LOCALE, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatTimeOfDay(iso: string): string {
  return new Date(iso).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(LOCALE, { dateStyle: 'medium', timeStyle: 'short' });
}

/** The time of day, with the date unless that is today. */
export function formatSince(iso: string, now = Date.now()): string {
  return new Date(iso).toDateString() === new Date(now).toDateString()
    ? formatTimeOfDay(iso)
    : formatDateTime(iso);
}

export function formatPercent(v: number | null | undefined): string {
  if (v === null || v === undefined) return '–';
  return `${Math.round(v * 100)}%`;
}

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
};

const ACRONYMS: Record<string, string> = {
  bfs: 'BFS',
  dfs: 'DFS',
  dp: 'DP',
  os: 'OS',
  tcp: 'TCP',
  udp: 'UDP',
  cpp: 'C++',
  io: 'I/O',
};

export function humanize(slug: string): string {
  const words = slug.split(/[-_]/).map((w) => ACRONYMS[w] ?? w);
  const s = words.join(' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}
