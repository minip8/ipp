import { type ProblemSummary, TOPIC_GROUPS } from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { CODING_ORDER, codingSteps } from './coding';

const problem = (
  slug: string,
  difficulty: ProblemSummary['difficulty'],
  tags: string[],
): ProblemSummary => ({
  slug,
  title: slug,
  difficulty,
  category: 'dsa',
  tags,
  companies: [],
  languages: ['cpp', 'python'],
});

const solved = (...slugs: string[]) => new Map(slugs.map((s) => [s, 'solved' as const]));

describe('the coding part of the study path', () => {
  it('has every topic group of the library', () => {
    expect([...CODING_ORDER].sort()).toEqual(TOPIC_GROUPS.map((g) => g.slug).sort());
  });

  it('calls a group done at five solves over two difficulties', () => {
    const own = [
      ...[1, 2, 3, 4, 5, 6].map((i) => problem(`e${i}`, 'easy', ['graph'])),
      problem('m1', 'medium', ['bfs']),
    ];
    const done = (...slugs: string[]) => codingSteps(own, solved(...slugs))[0]?.done;
    expect(done('e1', 'e2', 'e3', 'e4', 'e5')).toBe(false);
    expect(done('e1', 'e2', 'e3', 'm1')).toBe(false);
    expect(done('e1', 'e2', 'e3', 'e4', 'm1')).toBe(true);
  });

  it('asks a small group for no more than it has, and names one group next', () => {
    const own = [
      problem('a', 'hard', ['greedy']),
      problem('b', 'easy', ['trie']),
      problem('c', 'easy', ['graph']),
    ];
    const steps = codingSteps(own, solved('b'));
    expect(steps.map((s) => [s.group.slug, s.solved, s.total, s.done, s.next])).toEqual([
      ['trees-tries', 1, 1, true, false],
      ['graphs', 0, 1, false, true],
      ['greedy', 0, 1, false, false],
    ]);
  });
});
