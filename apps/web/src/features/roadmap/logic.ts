import { QUANT_PATH_INFO, QUANT_PATHS, type QuizTopicStats, type Track } from '@ipp/contracts';
import { type BankFilters, bankHref, DEFAULT_FILTERS } from '@/features/quiz/bank-logic';
import { interviewTopics } from '@/features/quiz/logic';
import { type NodeState, nodeState } from '@/features/quiz/roadmap-logic';
import { roadmapHref, topicsOf } from '@/lib/track';

export interface StudyPath {
  id: string;
  label: string;
  topics: readonly string[] | null;
}

const SOFTWARE_PATH: StudyPath = {
  id: 'software',
  label: 'Software',
  topics: null,
};

function trackPaths(track: Track): [StudyPath, ...StudyPath[]] {
  if (track === 'software') return [SOFTWARE_PATH];
  const [first, ...rest] = QUANT_PATHS.map((p) => ({
    id: p,
    label: QUANT_PATH_INFO[p].label,
    topics: QUANT_PATH_INFO[p].topics,
  }));
  if (!first) throw new Error('no quant paths');
  return [first, ...rest];
}

export function pickPath(track: Track, id: string | null): StudyPath {
  const paths = trackPaths(track);
  return paths.find((p) => p.id === id) ?? paths[0];
}

export function pathTopicSlugs(
  path: StudyPath,
  topics: readonly QuizTopicStats[],
  track: Track,
): readonly string[] {
  return path.topics ?? topicsOf(topics, track).map((t) => t.slug);
}

export interface PathStep {
  topic: QuizTopicStats;
  position: number;
  state: NodeState;
  next: boolean;
}

export function pathSteps(slugs: readonly string[], topics: readonly QuizTopicStats[]): PathStep[] {
  const bySlug = new Map(topics.map((t) => [t.slug, t]));
  const found = slugs
    .map((slug) => bySlug.get(slug))
    .filter((t): t is QuizTopicStats => t !== undefined);
  const states = found.map((t) => nodeState(t));
  const next = found.findIndex((t, i) => t.questionCount > 0 && states[i] !== 'complete');
  return found.map((topic, i) => ({
    topic,
    position: i + 1,
    state: states[i] ?? 'not_started',
    next: i === next,
  }));
}

/** Every topic of the path is complete; one with no questions yet cannot hold it up. */
export const pathComplete = (steps: readonly PathStep[]): boolean =>
  steps.some((s) => s.state === 'complete') &&
  steps.every((s) => s.state === 'complete' || s.topic.questionCount === 0);

export function interviewPool(steps: readonly PathStep[]): { topics: string[]; titles: string[] } {
  const topics = interviewTopics(steps.map((s) => s.topic));
  const titles = topics.map(
    (slug) => steps.find((s) => s.topic.slug === slug)?.topic.title ?? slug,
  );
  return { topics, titles };
}

export const topicBankHref = (slug: string, type: BankFilters['type'] = 'all') =>
  bankHref(slug, { ...DEFAULT_FILTERS, type });

export const topicRoadmapHref = (track: Track, slug: string) =>
  roadmapHref(track, { view: 'maps', topic: slug });
