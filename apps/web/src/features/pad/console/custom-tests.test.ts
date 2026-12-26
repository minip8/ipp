import { fitsType, type Ty } from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { compileDraft, cutToBytes, draftFromSample, exampleOf } from './custom-tests';

const sig = {
  className: 'LRUCache',
  kind: 'design' as const,
  ctorParams: [{ name: 'capacity', type: 'int' as const }],
  methods: [
    {
      name: 'put',
      params: [
        { name: 'k', type: 'int' as const },
        { name: 'v', type: 'int' as const },
      ],
      returns: 'void' as const,
      compare: 'exact' as const,
    },
    {
      name: 'get',
      params: [{ name: 'k', type: 'int' as const }],
      returns: 'int' as const,
      compare: 'exact' as const,
    },
  ],
};

const sample = {
  id: 's1',
  hidden: false,
  ctorArgs: [2],
  calls: [
    { method: 'put', args: [1, 1] },
    { method: 'get', args: [1] },
  ],
  expected: [null, 1],
};

describe('custom test drafts', () => {
  it('round-trips a sample into an API custom test', () => {
    expect(compileDraft(sig, draftFromSample(sig, sample))).toEqual({
      test: { ctorArgs: sample.ctorArgs, calls: sample.calls, expected: sample.expected },
      errors: [],
    });
  });

  it('are checked against the signature, field by field', () => {
    const d = {
      id: 'd',
      ctorArgs: ['"2"'],
      calls: [
        { method: 'put', args: ['1', '1.5'] },
        { method: 'get', args: ['1'], expected: 'x' },
      ],
    };
    const { test, errors } = compileDraft(sig, d);
    expect(test).toBeNull();
    expect(errors.map((e) => e.path)).toEqual(['ctor-0', '0-1', '1-expected']);
  });

  it('are compared whole or not at all: the judge has no partly expected test', () => {
    const get = (expected?: string) => ({ method: 'get', args: ['1'], expected });
    const draft = (...calls: ReturnType<typeof get>[]) => ({ id: 'd', ctorArgs: ['2'], calls });
    expect(compileDraft(sig, draft(get(), get(' '))).test).not.toHaveProperty('expected');
    expect(compileDraft(sig, draft(get('1'), get())).errors.map((e) => e.path)).toEqual([
      '1-expected',
    ]);
  });

  it('every example fits its type', () => {
    const types: Ty[] = ['int', 'long', 'double', 'bool', 'string', 'char'];
    for (const t of types)
      for (const type of [t, { array: t }, { list: { array: t } }] as Ty[])
        expect(fitsType(type, JSON.parse(exampleOf(type)))).toBe(true);
  });
});

it('cuts text by bytes without splitting a character', () => {
  expect(cutToBytes('aé€', 6)).toBe('aé€');
  expect(cutToBytes('aé€', 5)).toBe('aé');
  expect(cutToBytes('aé€', 2)).toBe('a');
});
