import { loadProblems } from '@ipp/content';
import { describe, expect, it } from 'vitest';
import { CustomTestError, customText, parseCustom } from '../src/custom';

const problems = loadProblems();
const signature = (slug: string) => {
  const found = problems.find((p) => p.slug === slug);
  if (!found) throw new Error(slug);
  return found.signature;
};

describe("a test of the user's own", () => {
  it('can start from any test of any problem', () => {
    for (const { slug, signature, tests } of problems)
      for (const { id, ctorArgs, calls } of tests)
        expect(
          parseCustom(signature, customText(signature, { ctorArgs, calls })),
          `${slug} ${id}`,
        ).toEqual({ ctorArgs, calls });
  }, 60_000); // grows with the library

  it('may have a value over several lines', () => {
    const { calls } = parseCustom(signature('two-sum'), 'nums = [\n  1,\n  2\n]\n\ntarget = 3\n');
    expect(calls[0]?.args).toEqual([[1, 2], 3]);
  });

  it.each([
    ['two-sum', 'nums = [1, 2]'],
    ['two-sum', 'nums = [1, "2"]\ntarget = 3'],
    ['two-sum', 'nums = [1, 2\ntarget = 3'],
    ['two-sum', 'nums = [1, 2]\ntarget = 3000000000'],
    ['two-sum', '[1, 2]\n3'],
    ['lru-cache', 'get(1)'],
    ['lru-cache', 'LRUCache(2)'],
    ['lru-cache', 'LRUCache(2)\nput(1)'],
    ['lru-cache', 'LRUCache(2)\nLRUCache(2)'],
    ['lru-cache', 'LRUCache(2)\nconstructor(2)'],
  ])('is refused before it reaches the solution: %s %j', (slug, text) => {
    expect(() => parseCustom(signature(slug), text)).toThrow(CustomTestError);
  });
});
