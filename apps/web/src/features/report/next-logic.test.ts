import type { QuantQuestionReview } from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { missedAreas, nextProblems } from './next-logic';

const p = (slug: string, difficulty: 'easy' | 'medium' | 'hard', ...tags: string[]) => ({
  slug,
  title: slug,
  difficulty,
  tags,
});
const LIST = [
  p('here', 'medium', 'graph', 'bfs'),
  p('one-tag', 'medium', 'graph'),
  p('easy-both', 'easy', 'graph', 'bfs'),
  p('medium-both', 'medium', 'graph', 'bfs'),
  p('hard-one', 'hard', 'bfs'),
  p('hard-both', 'hard', 'graph', 'bfs'),
  p('unrelated', 'medium', 'string'),
];
const [here] = LIST;
const slugs = (solvedOnes: string[], solved = false, after = here) =>
  after
    ? nextProblems(LIST, after, new Map(solvedOnes.map((s) => [s, 'solved'])), solved).map(
        (x) => x.slug,
      )
    : [];

describe('nextProblems', () => {
  it('takes the most alike, one no harder and one a step harder', () => {
    expect(slugs([])).toEqual(['medium-both', 'hard-both']);
    expect(slugs([], true)).toEqual(['hard-both', 'medium-both']);
    expect(slugs(['medium-both', 'hard-both'])).toEqual(['easy-both', 'hard-one']);
    expect(slugs(['hard-both', 'hard-one'])).toEqual(['medium-both']);
  });

  it('has two no harder after a hard one, and nothing that shares no topic', () => {
    expect(slugs([], true, LIST[5])).toEqual(['here', 'medium-both']);
    expect(slugs([], false, LIST[6])).toEqual([]);
  });
});

describe('missedAreas', () => {
  const q = (over: Partial<QuantQuestionReview>) =>
    ({
      topic: 'probability',
      topicTitle: 'Probability',
      subtopic: 'Bayes',
      type: 'numeric',
      status: 'answered',
      verdict: { score: 0.2, summary: '' },
      ...over,
    }) as QuantQuestionReview;

  it('has each subtopic once, without what was right, never judged, never asked or a game', () => {
    const areas = missedAreas({
      questions: [
        q({}),
        q({ status: 'timed_out', verdict: null }),
        q({ subtopic: 'Right', verdict: { score: 0.9, summary: '' } }),
        q({ subtopic: 'Unjudged', verdict: null }),
        q({ subtopic: 'Later', status: 'not_reached', verdict: null }),
        q({ subtopic: 'Game', type: 'game' }),
      ],
    });
    expect(areas).toEqual([
      { topic: 'probability', topicTitle: 'Probability', subtopic: 'Bayes', questions: 2 },
    ]);
  });
});
