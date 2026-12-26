import type { ProblemSummary } from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import {
  companyOptions,
  filterProblems,
  groupOptions,
  type LibraryAddress,
  type LibraryFilters,
  libraryParams,
  NO_FILTERS,
  nextProblem,
  parseCompany,
  parseLibrary,
  pickToPractise,
  sortProblems,
  splitSimilar,
  topicForQuery,
  withLibrary,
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

describe('the search', () => {
  it('takes the words in any order, whatever joins them, and wants every one', () => {
    for (const query of ['sum two', 'two-sum', ' TWO  su'])
      expect(slugs(filterProblems(LIB, f({ query }))), query).toEqual(['two-sum']);
    expect(filterProblems(LIB, f({ query: 'two islands' }))).toEqual([]);
    expect(filterProblems(LIB, f({ query: '-' }))).toHaveLength(LIB.length);
  });

  it('finds nothing by a hidden topic, and names the topic filter instead', () => {
    expect(filterProblems(LIB, f({ query: 'graph' }))).toEqual([]);
    expect(filterProblems(LIB, f({ query: 'graph', showTopics: true }))).toHaveLength(3);
    const groups = groupOptions(LIB);
    expect(topicForQuery('graph', groups)).toMatchObject({ group: 'graphs', subtopic: 'all' });
    expect(topicForQuery('hash map', groups)).toMatchObject({
      group: 'arrays-hashing',
      subtopic: 'hash-table',
    });
    expect(topicForQuery('zebra', groups)).toBeNull();
    expect(topicForQuery('--', groups)).toBeNull();
  });
});

describe('the address', () => {
  const full: LibraryAddress = {
    query: 'a & b = c?',
    category: 'dsa',
    difficulty: 'medium',
    group: 'graphs',
    subtopic: 'bfs',
    status: 'new',
    company: 'imc',
    includeSimilar: true,
    starred: true,
    sort: 'difficulty',
  };

  it('comes back as it was written, and keeps what is not the library’s', () => {
    expect(parseLibrary(libraryParams(full))).toEqual(full);
    const none = { ...NO_FILTERS, sort: null };
    expect(parseLibrary(libraryParams(none))).toEqual(none);
    expect(libraryParams(none).toString()).toBe('');
    const search = withLibrary('?view=problems&problem=two-sum&group=trees-tries&tag=trie', {
      ...none,
      difficulty: 'easy',
    });
    expect(search).toBe('view=problems&problem=two-sum&difficulty=easy');
  });

  it('ignores what it does not know, and a subtopic of another group', () => {
    const q = new URLSearchParams(
      'category=x&difficulty=x&group=x&tag=bfs&status=x&company=x&sort=x',
    );
    expect(parseLibrary(q)).toEqual({ ...NO_FILTERS, sort: null });
    expect(parseLibrary(new URLSearchParams('group=trees-tries&tag=bfs'))).toMatchObject({
      group: 'trees-tries',
      subtopic: 'all',
    });
  });
});

describe('what to do next', () => {
  const list = (over: Partial<LibraryFilters>) => ({
    filters: f(over),
    sort: 'title' as const,
    activity: new Map<string, string>(),
  });
  const progress = new Map([
    ['two-sum', 'solved'],
    ['course-schedule', 'solved'],
    ['number-of-islands', 'attempted'],
  ] as const);

  it('is the next unsolved problem of the list, round its end', () => {
    const graphs = list({ group: 'graphs' });
    const next = (slug: string) => nextProblem(LIB, slug, progress, graphs)?.slug;
    expect(next('number-of-islands')).toBe('word-ladder');
    expect(next('word-ladder')).toBe('number-of-islands');
  });

  it('keeps the place of a problem that working on it took out of the list', () => {
    const untried = list({ status: 'new', category: 'dsa' });
    expect(nextProblem(LIB, 'course-schedule', progress, untried)?.slug).toBe('word-ladder');
    const starred = list({ only: new Set(['number-of-islands']) });
    expect(nextProblem(LIB, 'course-schedule', progress, starred)?.slug).toBe('number-of-islands');
  });

  it('is of the same category for a problem that is not in the list, or without one', () => {
    const graphs = list({ group: 'graphs' });
    expect(nextProblem(LIB, 'two-sum', progress, graphs)?.slug).toBe('number-of-islands');
    expect(nextProblem(LIB, 'two-sum', progress, null)?.slug).toBe('number-of-islands');
    expect(nextProblem(LIB, 'lru-cache', progress, null)).toBeNull();
    expect(nextProblem(LIB, 'gone', progress, null)).toBeNull();
  });

  it('a random pick is unsolved while there is such a problem', () => {
    const pick = (ps: ProblemSummary[], r: number) => pickToPractise(ps, progress, null, () => r);
    const pool = LIB.slice(0, 3);
    for (const r of [0, 0.5, 0.99]) expect(pick(pool, r)?.slug).toBe('number-of-islands');
    expect(pick(LIB.slice(0, 1), 0)?.slug).toBe('two-sum');
    expect(pick([], 0)).toBeUndefined();
  });
});

it('sorts by difficulty and by last activity, the rest left by title', () => {
  const activity = new Map([
    ['word-ladder', '2026-01-01T00:00:00.000Z'],
    ['lru-cache', '2026-02-01T00:00:00.000Z'],
  ]);
  expect(slugs(sortProblems(LIB, 'difficulty', activity))).toEqual([
    'two-sum',
    'number-of-islands',
    'course-schedule',
    'lru-cache',
    'word-ladder',
    'text-justification',
  ]);
  expect(slugs(sortProblems(LIB, 'recent', activity)).slice(0, 3)).toEqual([
    'lru-cache',
    'word-ladder',
    'two-sum',
  ]);
});
