import { homeTrack, type QuizTrack, TRACKS, type Track, topicInTrack } from '@ipp/contracts';

export const TABS = ['interviews', 'practice', 'roadmap'] as const;
type Tab = (typeof TABS)[number];

export const TAB_LABEL: Record<Tab, string> = {
  interviews: 'Interviews',
  practice: 'Practice',
  roadmap: 'Roadmap',
};

export const GAMES_HREF = '/quant/practice?view=games';
export const DRILL_HREF = '/quant/practice/drill';
export const MIXED_SET_HREF = '/quant/practice/games/mixed';
export const gameHref = (game: string) => `/quant/practice/games/${game}`;

export const ROADMAP_VIEWS = ['path', 'maps'] as const;
type RoadmapView = (typeof ROADMAP_VIEWS)[number];

export const PRACTICE_VIEWS = {
  software: ['start', 'problems', 'history'],
  quant: ['start', 'games', 'history'],
} as const satisfies Record<Track, readonly [string, ...string[]]>;
export type PracticeView = (typeof PRACTICE_VIEWS)[Track][number];

export const INTERVIEW_VIEWS = ['start', 'history'] as const;

const isTrack = (s: string | undefined): s is Track => TRACKS.includes(s as Track);

export function trackFromPath(pathname: string): Track | null {
  const first = pathname.split('/')[1];
  return isTrack(first) ? first : null;
}

export function tabFromPath(pathname: string): Tab | null {
  const [, first, second] = pathname.split('/');
  if (isTrack(first)) return TABS.find((t) => t === second) ?? null;
  if (first === 'quiz') return 'practice';
  if (first === 'pads' || first === 'interviews' || first === 'dashboard' || first === 'new')
    return 'interviews';
  return null;
}

export const tabHref = (track: Track, tab: Tab) => `/${track}/${tab}`;

const withQuery = (path: string, q: URLSearchParams) => {
  const s = q.toString();
  return s ? `${path}?${s}` : path;
};

export function practiceHref(
  track: Track,
  opts: { topic?: string; view?: Exclude<PracticeView, 'start'> } = {},
): string {
  const q = new URLSearchParams();
  if (opts.topic) q.set('topic', opts.topic);
  if (opts.view) q.set('view', opts.view);
  return withQuery(tabHref(track, 'practice'), q);
}

export const PROBLEM_PARAM = 'problem';

/** The problem library, with a problem's card open and the given filters set (`libraryParams`). */
export function libraryHref(slug?: string, filters?: URLSearchParams): string {
  const q = new URLSearchParams({ view: 'problems' });
  for (const [key, value] of filters ?? []) q.set(key, value);
  if (slug) q.set(PROBLEM_PARAM, slug);
  return withQuery(tabHref('software', 'practice'), q);
}

export const problemHref = (slug: string) =>
  `${tabHref('software', 'practice')}/problems/${encodeURIComponent(slug)}`;

export const ASSESSMENT_HREF = `${tabHref('software', 'practice')}/assessment`;
export const assessmentHref = (id: string) => `${ASSESSMENT_HREF}/${id}`;

export const TOPICS_PARAM = 'topics';
/** The quant room whose questions to line up again. */
export const ROOM_AGAIN_PARAM = 'room';
/** An ended room's id: the room being set up is its next, with the roles swapped. */
export const FOLLOWS_PARAM = 'follows';
/** An interview's id: the builder opens with its plan. */
export const AGAIN_PARAM = 'again';

export function interviewsHref(
  track: Track,
  opts: {
    problem?: string;
    topics?: readonly string[];
    again?: string;
    host?: boolean;
    /** Hosts another quant room with the questions of this one. */
    room?: string;
    follows?: string;
    view?: 'history';
  } = {},
): string {
  const q = new URLSearchParams();
  if (opts.host || opts.room || opts.follows) q.set('mode', 'host');
  if (opts.room) q.set(ROOM_AGAIN_PARAM, opts.room);
  if (opts.follows) q.set(FOLLOWS_PARAM, opts.follows);
  if (opts.problem) q.set('problem', opts.problem);
  if (opts.topics?.length) q.set(TOPICS_PARAM, opts.topics.join(','));
  if (opts.again) q.set(AGAIN_PARAM, opts.again);
  if (opts.view) q.set('view', opts.view);
  return withQuery(tabHref(track, 'interviews'), q);
}

export const ROADMAP_TOPIC_PARAM = 'roadmap';
export const ROADMAP_NODE_PARAM = 'node';

export function roadmapHref(
  track: Track,
  opts: { view?: RoadmapView; path?: string; topic?: string; node?: string } = {},
): string {
  const q = new URLSearchParams();
  const maps = opts.view === 'maps' || opts.topic !== undefined || opts.node !== undefined;
  if (maps) q.set('view', 'maps');
  else if (opts.path) q.set('path', opts.path);
  if (opts.topic) q.set(ROADMAP_TOPIC_PARAM, opts.topic);
  if (opts.node) q.set(ROADMAP_NODE_PARAM, opts.node);
  return withQuery(tabHref(track, 'roadmap'), q);
}

export function switchHref(pathname: string, search: string, to: Track): string {
  const tab = tabFromPath(pathname) ?? 'interviews';
  if (trackFromPath(pathname) === null) return tabHref(to, tab);
  const from = new URLSearchParams(search);
  const view = from.get('view');
  const q = new URLSearchParams();
  if (tab === 'interviews' && from.get('mode') === 'host') q.set('mode', 'host');
  if (tab === 'interviews' && view === 'history') q.set('view', view);
  if (tab === 'practice' && view === 'history') q.set('view', view);
  if (tab === 'roadmap' && view === 'maps') q.set('view', view);
  return withQuery(tabHref(to, tab), q);
}

export function currentTrack(pathname: string, remembered: Track | null | undefined): Track {
  return trackFromPath(pathname) ?? remembered ?? 'software';
}

/**
 * Choices on the old home's query that only the coding interview setup understands: a link
 * carrying one (a problem from the library, a random pick) means the software track whatever was
 * remembered, or the problem would be lost.
 */
const CODING_PARAMS = ['problem', 'category', 'difficulty', 'random'];

/**
 * Where the app's old home (`/dashboard`, `/new`) sends someone: their track's Interviews, with
 * the query kept. A coding query means Software and `format=quant` (the old way to a quant room,
 * `?mode=host&format=quant`) means Quant, whatever was remembered; `format` itself is dropped.
 * Null while there is no remembered track and the query does not decide it: the first-visit
 * question is asked then.
 */
export function homeTarget(search: string, remembered: Track | null): string | null {
  const q = new URLSearchParams(search);
  const quant = q.get('format') === 'quant';
  q.delete('format');
  const coding = CODING_PARAMS.some((p) => q.has(p));
  const track = quant ? 'quant' : coding ? 'software' : remembered;
  return track ? withQuery(tabHref(track, 'interviews'), q) : null;
}

export function quizTarget(search: string, track: Track): string {
  const q = new URLSearchParams(search);
  if (q.get('view') === 'roadmap') {
    const topic = q.get(ROADMAP_TOPIC_PARAM) ?? undefined;
    const node = q.get(ROADMAP_NODE_PARAM) ?? undefined;
    return roadmapHref(track, { view: 'maps', topic, node });
  }
  return withQuery(tabHref(track, 'practice'), q);
}

type TrackedTopic = { slug: string; track: QuizTrack; also?: readonly Track[] };

export function trackForTopic(topic: Omit<TrackedTopic, 'slug'>, track: Track): Track {
  return topicInTrack(topic, track) ? track : homeTrack(topic.track);
}

/** The track of something on several topics: the current one if any of them is on it. */
export function trackForTopics(
  slugs: readonly string[],
  topics: readonly TrackedTopic[],
  track: Track,
): Track {
  const known = topics.filter((t) => slugs.includes(t.slug));
  const [first] = known;
  return !first || known.some((t) => topicInTrack(t, track)) ? track : trackForTopic(first, track);
}

export function misplacedTopic(
  slug: string | null,
  topics: readonly TrackedTopic[],
  track: Track,
): Track | null {
  if (!slug) return null;
  const t = topics.find((x) => x.slug === slug);
  if (!t || topicInTrack(t, track)) return null;
  return trackForTopic(t, track);
}

export function topicsOf<T extends Omit<TrackedTopic, 'slug'>>(
  topics: readonly T[],
  track: Track,
): T[] {
  const own = topics.filter((t) => homeTrack(t.track) === track);
  const shared = topics.filter((t) => homeTrack(t.track) !== track && topicInTrack(t, track));
  return [...own, ...shared];
}
