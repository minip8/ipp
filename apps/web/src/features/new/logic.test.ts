import type { ProblemSummary } from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import {
  companyOptions,
  filterProblems,
  type LibraryFilters,
  NO_FILTERS,
  parseCompany,
  splitSimilar,
} from './logic';

const P = (
  slug: string,
  category: ProblemSummary['category'],
  difficulty: ProblemSummary['difficulty'],
  tags: string[],
  languages: ProblemSummary['languages'] = ['cpp', 'python', 'java'],
  companies: ProblemSummary['companies'] = [],
): ProblemSummary => ({
  slug,
  title: slug.replace(/-/g, ' '),
  category,
  difficulty,
  tags,
  companies,
  languages,
});

const LIB: ProblemSummary[] = [
  P('two-sum', 'dsa', 'easy', ['array', 'hash-table']),
  P('number-of-islands', 'dsa', 'medium', ['graph', 'bfs', 'dfs', 'matrix']),
  P('course-schedule', 'dsa', 'medium', ['graph', 'topological-sort']),
  P('word-ladder', 'dsa', 'hard', ['graph', 'bfs', 'string']),
  P('text-justification', 'implementation', 'hard', ['array', 'string', 'simulation']),
  P('lru-cache', 'data-structure', 'medium', ['design', 'hash-table', 'linked-list']),
];

const f = (over: Partial<LibraryFilters> = {}): LibraryFilters => ({
  ...NO_FILTERS,
  showTopics: false,
  ...over,
});
const slugs = (ps: ProblemSummary[]) => ps.map((p) => p.slug);

describe('filterProblems', () => {
  it('filters by reported company; similar problems only when asked, listed after the reported ones', () => {
    const lib = [
      ...LIB,
      P('stack-machine', 'implementation', 'medium', ['stack'], undefined, [
        { company: 'jump', round: 'oa', match: 'reported' },
      ]),
      P('order-backlog', 'dsa', 'medium', ['heap'], undefined, [
        { company: 'optiver', round: 'oa', match: 'similar' },
        { company: 'citadel-securities', round: 'oa', match: 'reported' },
      ]),
      P('covered-length', 'dsa', 'easy', ['intervals'], undefined, [
        { company: 'jump', round: 'oa', match: 'similar' },
      ]),
    ];
    expect(slugs(filterProblems(lib, f({ company: 'jump' })))).toEqual(['stack-machine']);
    const withSimilar = filterProblems(lib, f({ company: 'jump', includeSimilar: true }));
    expect(slugs(withSimilar)).toEqual(['stack-machine', 'covered-length']);
    const parts = splitSimilar(withSimilar, { company: 'jump', includeSimilar: true });
    expect(slugs(parts.reported)).toEqual(['stack-machine']);
    expect(slugs(parts.similar)).toEqual(['covered-length']);
    expect(splitSimilar(withSimilar, { company: 'all', includeSimilar: true }).similar).toEqual([]);
    expect(splitSimilar(withSimilar, { company: 'jump', includeSimilar: false }).similar).toEqual(
      [],
    );
    expect(slugs(filterProblems(lib, f({ company: 'jump', category: 'dsa' })))).toEqual([]);
    expect(filterProblems(lib, f({ company: 'all' }))).toHaveLength(lib.length);
    expect(companyOptions(lib)).toEqual(['citadel-securities', 'jump']);
    expect(parseCompany('imc')).toBe('imc');
    expect(parseCompany('acme')).toBe('all');
  });

  it('a group matches any of its tags; a subtopic narrows to one', () => {
    expect(slugs(filterProblems(LIB, f({ group: 'graphs' })))).toEqual([
      'number-of-islands',
      'course-schedule',
      'word-ladder',
    ]);
    expect(slugs(filterProblems(LIB, f({ group: 'graphs', subtopic: 'bfs' })))).toEqual([
      'number-of-islands',
      'word-ladder',
    ]);
    expect(slugs(filterProblems(LIB, f({ group: 'arrays-hashing' })))).toEqual([
      'two-sum',
      'number-of-islands',
      'text-justification',
      'lru-cache',
    ]);
    expect(filterProblems(LIB, f({ subtopic: 'bfs' }))).toHaveLength(LIB.length);
    expect(filterProblems(LIB, f({ group: 'nope' }))).toHaveLength(LIB.length);
  });
});
