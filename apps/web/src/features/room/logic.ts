import {
  cleanName,
  GUEST_NAME_MAX,
  type Message,
  type Pad,
  type PadMember,
  type Run,
  type ServerEvent,
  type SolutionReview,
} from '@ipp/contracts';
import { LANG_LABEL } from '@/components/domain';

export const cleanGuestName = (raw: string) => cleanName(raw).slice(0, GUEST_NAME_MAX);

export const candidatesOf = (members: PadMember[]) =>
  members.filter((m) => m.role !== 'owner' && !m.observer);
export const hostOf = (members: PadMember[]) => members.find((m) => m.role === 'owner');

export function authorName(
  m: Pick<Message, 'role' | 'userId' | 'observer'>,
  members: PadMember[],
): string {
  const known = m.userId ? members.find((x) => x.userId === m.userId) : undefined;
  if (m.observer) return known ? `${known.name} (observer)` : 'Observer';
  if (known) return known.name;
  return m.role === 'interviewer' ? 'Interviewer' : 'Candidate';
}

export const ROOM_NAME_MAX = 120;

/** The line that tells rooms on the same problem apart: the room's own name, and who was in it. */
export function roomNote(
  room: { title: string; titled?: boolean; problemTitle: string | null },
  people: string[],
): string {
  const name = room.titled && room.problemTitle !== null ? room.title : null;
  return [name, people.length ? `with ${nameList(people)}` : null].filter(Boolean).join(' · ');
}

export function nameList(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  if (names.length === 3) return `${names[0]}, ${names[1]} and ${names[2]}`;
  return `${names[0]}, ${names[1]} and ${names.length - 2} others`;
}

export type Person = {
  userId: string;
  name: string;
  owner: boolean;
  observer?: boolean;
  here: boolean;
  color?: string;
};

type Present = { userId?: string; name: string; color: string };

/**
 * Everyone in the pad, the owner first. Someone who has it open without being on the list (a guest
 * who has just made an account) is in it all the same.
 */
export function peopleOf(members: PadMember[], here: Present[], me: string): Person[] {
  const open = new Map(here.flatMap((u) => (u.userId ? [[u.userId, u] as const] : [])));
  const listed = members.map((m) => ({
    userId: m.userId,
    name: m.name,
    owner: m.role === 'owner',
    observer: m.observer,
    here: m.userId === me || open.has(m.userId),
    color: open.get(m.userId)?.color,
  }));
  for (const m of members) open.delete(m.userId);
  return [
    ...listed,
    ...[...open].map(([userId, u]) => ({
      userId,
      name: u.name,
      owner: false,
      here: true,
      color: u.color,
    })),
  ];
}

export function roomSubtitle(people: Person[], me: string): string {
  const others = people.filter((p) => p.userId !== me);
  const here = others.filter((p) => p.here);
  if (here.length) return `with ${nameList(here.map((p) => p.name))}`;
  if (others.length)
    return `${nameList(others.map((p) => p.name))} ${others.length === 1 ? 'is' : 'are'} away`;
  return people.some((p) => p.userId === me && p.owner) ? 'waiting for your candidate' : '';
}

/** A dropped connection is mostly back within this. */
const GONE_AFTER_MS = 5000;
/** How long someone who was just let in, or everyone after our own reconnect, has to show up. */
const ARRIVAL_MS = 20_000;
/** How long after opening the room those already in it are found rather than announced. */
const SETTLE_MS = 3000;

export type RoomWatch = {
  names: Map<string, string> | null;
  here: Set<string>;
  /** Not seen any more, and when to say so. */
  dropped: Map<string, number>;
  /** Until when arrivals are not news; null right after our own connection came back. */
  settledAt: number | null;
};

export const firstWatch = (now: number): RoomWatch => ({
  names: null,
  here: new Set(),
  dropped: new Map(),
  settledAt: now + SETTLE_MS,
});

export function watchRoom(
  prev: RoomWatch,
  others: Person[],
  now: number,
): { next: RoomWatch; news: string[]; lookAgainAt: number | null } {
  const news: string[] = [];
  const here = new Set(prev.here);
  const dropped = new Map(prev.dropped);
  const names = new Map(others.map((p) => [p.userId, p.name]));
  const grace = prev.settledAt === null ? ARRIVAL_MS : GONE_AFTER_MS;
  for (const [id, name] of prev.names ?? [])
    if (!names.has(id)) {
      news.push(`${name} left the room`);
      here.delete(id);
      dropped.delete(id);
    }
  for (const { userId: id, name, here: present } of others) {
    const joined = prev.names !== null && !prev.names.has(id);
    if (joined) {
      news.push(`${name} joined`);
      here.add(id);
      if (!present) dropped.set(id, now + ARRIVAL_MS);
    } else if (present) {
      if (!here.has(id) && now >= (prev.settledAt ?? 0)) news.push(`${name} is back`);
      here.add(id);
      dropped.delete(id);
    } else if (here.has(id)) {
      const at = dropped.get(id) ?? now + grace;
      dropped.set(id, at);
      if (now >= at) {
        news.push(`${name} disconnected`);
        here.delete(id);
        dropped.delete(id);
      }
    }
  }
  return {
    next: { names, here, dropped, settledAt: prev.settledAt ?? now },
    news,
    lookAgainAt: dropped.size ? Math.min(...dropped.values()) : null,
  };
}

type Tone = 'ok' | 'bad' | 'warn' | 'neutral';
export const REVIEW_VERDICT: Record<SolutionReview['verdict'], { label: string; tone: Tone }> = {
  correct: { label: 'Looks correct', tone: 'ok' },
  incorrect: { label: 'Has a problem', tone: 'bad' },
  incomplete: { label: 'Not finished', tone: 'warn' },
  unclear: { label: 'Cannot tell', tone: 'neutral' },
};

/** A review as a paragraph of the host's notes, which is where one outlives the page. */
export function reviewNote(title: string, r: SolutionReview, question: string | null): string {
  return [
    `AI review of ${title} (${LANG_LABEL[r.language]}): ${REVIEW_VERDICT[r.verdict].label}. ${r.summary}`,
    question && r.answer ? `${question} ${r.answer}` : '',
    ...r.issues.map((x) => `- ${x}`),
    r.complexity ? `Complexity: ${r.complexity}` : '',
    ...r.followUps.map((x) => `To ask: ${x}`),
  ]
    .filter(Boolean)
    .join('\n');
}

/** Someone else switched the language, which swaps the file for everyone. */
export function languageNews(
  pad: { me: string; members: PadMember[]; pad: Pick<Pad, 'language'> },
  event: ServerEvent,
): string | null {
  if (event.type !== 'pad.updated' || !event.by || event.by === pad.me) return null;
  if (event.pad.language === pad.pad.language) return null;
  const who = pad.members.find((m) => m.userId === event.by)?.name ?? 'Someone';
  return `${who} switched to ${LANG_LABEL[event.pad.language]}`;
}

/**
 * The runs made on the pad's current problem. A room's host can change the problem; results of
 * the one before would be read against the wrong statement. Runs from before rooms existed
 * carry no problem and always count.
 */
export function runsForProblem(runs: Run[], problemSlug: string | null): Run[] {
  return runs.filter((r) => r.problemSlug === undefined || (r.problemSlug ?? null) === problemSlug);
}
