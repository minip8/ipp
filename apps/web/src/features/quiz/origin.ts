/**
 * The page a quiz was started or opened from, carried in its address so that the way back leads
 * there. The map's topic is not in it: that is the quiz's own.
 */
import type { Track } from '@ipp/contracts';
import { PATH_PARAM } from '@/features/quant/logic';
import { practiceHref, ROADMAP_NODE_PARAM, roadmapHref, tabFromPath } from '@/lib/track';

export type QuizOrigin =
  | { from: 'map'; node?: string }
  | { from: 'path'; path?: string }
  | { from: 'history' };

const FROM = 'from';

/** The origin that starting a quiz on this page gives it; Practice, where most start, gives none. */
export function originOf(pathname: string, search: string): QuizOrigin | null {
  if (tabFromPath(pathname) !== 'roadmap') return null;
  const q = new URLSearchParams(search);
  return q.get('view') === 'maps'
    ? { from: 'map', node: q.get(ROADMAP_NODE_PARAM) ?? undefined }
    : { from: 'path', path: q.get(PATH_PARAM) ?? undefined };
}

export function parseOrigin(params: Pick<URLSearchParams, 'get'>): QuizOrigin | null {
  switch (params.get(FROM)) {
    case 'map':
      return { from: 'map', node: params.get(ROADMAP_NODE_PARAM) ?? undefined };
    case 'path':
      return { from: 'path', path: params.get(PATH_PARAM) ?? undefined };
    case 'history':
      return { from: 'history' };
    default:
      return null;
  }
}

export function quizHref(id: string, origin: QuizOrigin | null = null): string {
  const q = new URLSearchParams();
  if (origin) q.set(FROM, origin.from);
  if (origin?.from === 'map' && origin.node) q.set(ROADMAP_NODE_PARAM, origin.node);
  if (origin?.from === 'path' && origin.path) q.set(PATH_PARAM, origin.path);
  const s = q.toString();
  return `/quiz/${id}${s ? `?${s}` : ''}`;
}

export interface WayBack {
  href: string;
  label: string;
  /** In a sentence, "Back to ...", when that is worth a button on the results. */
  place: string | null;
}

export function wayBack(
  origin: QuizOrigin | null,
  quiz: { topic: string | undefined; title: string; finished: boolean },
  track: Track,
): WayBack {
  if (origin?.from === 'map' && quiz.topic) {
    const label = `${quiz.title} map`;
    const href = roadmapHref(track, { view: 'maps', topic: quiz.topic, node: origin.node });
    return { href, label, place: `the ${label}` };
  }
  if (origin?.from === 'path')
    return {
      href: roadmapHref(track, { path: origin.path }),
      label: 'Study path',
      place: 'the study path',
    };
  if (origin || quiz.finished)
    return { href: practiceHref(track, { view: 'history' }), label: 'History', place: null };
  return { href: practiceHref(track), label: 'Practice', place: null };
}
