import {
  groupTags,
  type ProblemStatus,
  type ProblemSummary,
  TOPIC_GROUPS,
  type TopicGroup,
} from '@ipp/contracts';
import { libraryParams } from '@/features/new/logic';
import { libraryHref } from '@/lib/track';

/** The topic groups in the order to take them: what later ones build on comes first. */
export const CODING_ORDER = [
  'arrays-hashing',
  'strings',
  'two-pointers',
  'stacks-queues',
  'linked-lists',
  'binary-search',
  'sorting-heaps',
  'intervals',
  'trees-tries',
  'backtracking',
  'graphs',
  'greedy',
  'dynamic-programming',
  'math-bits',
  'memory-ownership',
  'concurrency',
] as const;

/** Solves that make a group done, over two difficulties. A smaller group takes what it has. */
export const GROUP_SOLVES = 5;

export interface CodingStep {
  group: TopicGroup;
  solved: number;
  total: number;
  done: boolean;
  next: boolean;
}

const difficulties = (ps: readonly ProblemSummary[]) => new Set(ps.map((p) => p.difficulty)).size;

export function codingSteps(
  problems: readonly ProblemSummary[],
  progress: ReadonlyMap<string, ProblemStatus>,
): CodingStep[] {
  const steps = CODING_ORDER.flatMap((slug) => {
    const group = TOPIC_GROUPS.find((g) => g.slug === slug);
    if (!group) return [];
    const tags = groupTags(group);
    const own = problems.filter((p) => p.tags.some((t) => tags.includes(t)));
    if (own.length === 0) return [];
    const solved = own.filter((p) => progress.get(p.slug) === 'solved');
    return {
      group,
      solved: solved.length,
      total: own.length,
      done:
        solved.length >= Math.min(GROUP_SOLVES, own.length) &&
        difficulties(solved) >= Math.min(2, difficulties(own)),
    };
  });
  const next = steps.findIndex((s) => !s.done);
  return steps.map((s, i) => ({ ...s, next: i === next }));
}

/** The library filtered to the group, easiest first. */
export const groupHref = (slug: string) =>
  libraryHref(undefined, libraryParams({ group: slug, sort: 'difficulty' }));
