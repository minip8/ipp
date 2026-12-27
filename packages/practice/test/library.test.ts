import { loadProblems } from '@ipp/content';
import { describe, expect, it } from 'vitest';
import { entries, NO_FILTER, savedFirst, search, topics } from '../src/library';

const problems = loadProblems();
const all = entries(
  {
    problems,
    progress: [
      { slug: 'two-sum', status: 'solved', lastActivityAt: '2026-01-01T00:00:00Z' },
      { slug: 'lru-cache', status: 'attempted', lastActivityAt: '2026-01-01T00:00:00Z' },
    ],
  },
  new Set(['lru-cache']),
);
const slugs = (query: string, filter = NO_FILTER) => search(all, filter, query).map((e) => e.slug);

describe('searching the problems', () => {
  it('takes each word from another field', () => {
    const found = search(all, NO_FILTER, 'medium graph');
    expect(found.length).toBeGreaterThan(3);
    for (const e of found) expect(e.difficulty).toBe('medium');
    expect(found.length).toBeLessThan(slugs('medium').length);
    expect(slugs('graph medium')).toEqual(slugs('medium graph'));
    expect(slugs('')).toHaveLength(problems.length);
  });

  it('tells solved from unsolved, by word and by filter', () => {
    expect(slugs('solved')).toEqual(['two-sum']);
    const unsolved = slugs('', { ...NO_FILTER, unsolved: true });
    expect(unsolved).toHaveLength(problems.length - 1);
    expect(unsolved).toContain('lru-cache');
    expect(slugs('unsolved')).toEqual(unsolved);
  });

  it('narrows to a topic as the website groups them', () => {
    for (const { label, entries } of topics(all))
      expect(slugs('', { ...NO_FILTER, topic: label })).toEqual(entries.map((e) => e.slug));
  });

  it('puts what is on the machine first and loses nothing', () => {
    const sorted = savedFirst(all);
    expect(sorted[0]?.slug).toBe('lru-cache');
    expect(new Set(sorted)).toEqual(new Set(all));
  });
});
