import { expect, it } from 'vitest';
import { problemInLink } from '../src/link';

it('takes a problem from a link, and nothing that is not a slug', () => {
  expect(problemInLink('/problem/two-sum')).toBe('two-sum');
  for (const path of [
    '',
    '/',
    '/problem/',
    '/problem/two-sum/',
    '/problem/two-sum/x',
    '/x/problem/two-sum',
    '/problem/../../etc',
    '/problem/..',
    '/problem/..\\x',
    '/problem/Two Sum',
    '/problem/two-sum\n',
    '/problem/%2e%2e',
    `/problem/${'a'.repeat(81)}`,
  ])
    expect(problemInLink(path), path).toBeNull();
});
