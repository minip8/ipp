import { describe, expect, it } from 'vitest';
import {
  SEQUENCES_CLOCK_MS,
  SEQUENCES_COUNT,
  type SequencesItem,
  type SequencesResult,
  sequences,
  sequencesMark,
  sequencesParse,
  sequencesSame,
  sequencesScore,
} from '../src';

const choice = (answer: string, given: string | null, extra: Partial<SequencesItem> = {}) =>
  ({
    terms: '2, 4, 6, 8, 10, ?',
    answer,
    given,
    options: ['8', '10', '12', '14', '16'],
    family: 'arithmetic',
    rule: 'Add 2 each time',
    ms: 20_000,
    ...extra,
  }) satisfies SequencesItem;
const typed = (answer: string, given: string | null): SequencesItem => {
  const { options: _, ...rest } = choice(answer, given);
  return rest;
};
const test26 = (n = 26, given: string | null = '12') =>
  Array.from({ length: n }, () => choice('12', given));
const problems = (result: SequencesResult, mode = 'standard') =>
  sequences.check?.(result, mode, 0) ?? [];
const ok = (result: unknown) => sequences.result.safeParse(result).success;

describe('sequences: values', () => {
  it('reads whole numbers and fractions, and compares them as numbers', () => {
    expect(sequencesParse('-12')).toEqual({ n: -12, d: 1 });
    expect(sequencesParse('7/9')).toEqual({ n: 7, d: 9 });
    expect(sequencesParse('7/0')).toBeNull();
    expect(sequencesParse('7/-9')).toBeNull();
    expect(sequencesParse('1.5')).toBeNull();
    expect(sequencesParse('')).toBeNull();
    expect(sequencesSame('14/18', '7/9')).toBe(true);
    expect(sequencesSame('6/3', '2')).toBe(true);
    expect(sequencesSame('-4/6', '-2/3')).toBe(true);
    expect(sequencesSame('2/3', '-2/3')).toBe(false);
    expect(sequencesSame('007', '7')).toBe(true);
    expect(sequencesSame('x', 'x')).toBe(false);
  });

  it('marks and scores: +1 right, −1 wrong, 0 left', () => {
    expect(sequencesMark({ answer: '5/6', given: '10/12' })).toBe('right');
    expect(sequencesMark({ answer: '5/6', given: '5/7' })).toBe('wrong');
    expect(sequencesMark({ answer: '5/6', given: null })).toBe('blank');
    const items = [choice('12', '12'), choice('12', '12'), choice('12', '10'), choice('12', null)];
    expect(sequencesScore({ items })).toBe(1);
    expect(sequences.score({ items, ended: 'stopped' }, 'standard')).toBe(1);
    const sprint = [
      typed('-13', '-13'),
      typed('5/6', '15/18'),
      typed('40', '41'),
      typed('9', null),
    ];
    expect(sequences.score({ items: sprint, ended: 'stopped' }, 'sprint')).toBe(1);
    expect(
      sequences.score({ items: [typed('3', '4'), typed('3', '4')], ended: 'stopped' }, 'sprint'),
    ).toBe(-2);
  });
});

describe('sequences: results', () => {
  it('bounds what a result may hold', () => {
    expect(ok({ items: test26(), ended: 'finished' })).toBe(true);
    expect(ok({ items: [], ended: 'finished' })).toBe(false);
    expect(ok({ items: test26(27), ended: 'finished' })).toBe(false);
    expect(ok({ items: [choice('12', '12')], ended: 'done' })).toBe(false);
    const valid = (extra: Partial<SequencesItem>) =>
      ok({ items: [choice('12', '12', extra)], ended: 'stopped' });
    expect(valid({})).toBe(true);
    expect(valid({ terms: '2, 4, 6, 8, 10' })).toBe(false);
    expect(valid({ terms: '2, ?, 6, ?, 10, 12' })).toBe(false);
    expect(valid({ terms: '2, 4, ?' })).toBe(false);
    expect(valid({ terms: `${'1, '.repeat(9)}?` })).toBe(false);
    expect(valid({ terms: '2, 4, x, 8, 10, ?' })).toBe(false);
    expect(valid({ terms: '1/2, 2/3, 3/4, 4/5, 5/6, ?' })).toBe(true);
    expect(valid({ answer: '1.5' })).toBe(false);
    expect(valid({ given: '12345678' })).toBe(false);
    expect(valid({ options: ['1', '2', '3', '4'] })).toBe(false);
    expect(valid({ family: 'magic' as never })).toBe(false);
    expect(valid({ rule: 'x'.repeat(121) })).toBe(false);
    expect(valid({ ms: -1 })).toBe(false);
    expect(valid({ ms: 1.5 })).toBe(false);
    expect(valid({ ms: SEQUENCES_CLOCK_MS.standard + 1 })).toBe(false);
  });

  it('asks for the whole test of a finished run, and no more of a stopped one', () => {
    expect(problems({ items: test26(), ended: 'finished' })).toEqual([]);
    expect(problems({ items: test26(), ended: 'time' })).toEqual([]);
    expect(problems({ items: test26(10), ended: 'stopped' })).toEqual([]);
    expect(problems({ items: test26(10), ended: 'finished' })).toEqual([
      'a whole test has 26 sequences, not 10',
    ]);
    expect(problems({ items: test26(10), ended: 'time' })).not.toEqual([]);
    const sprint = (n: number) => Array.from({ length: n }, () => typed('12', null));
    const s = (n: number, ended: SequencesResult['ended']) =>
      problems({ items: sprint(n).map((i) => ({ ...i, ms: 1000 })), ended }, 'sprint');
    expect(s(SEQUENCES_COUNT.sprint, 'finished')).toEqual([]);
    expect(s(7, 'time')).toEqual([]);
    expect(s(7, 'stopped')).toEqual([]);
    expect(s(7, 'finished')).not.toEqual([]);
    expect(s(25, 'stopped')).toEqual(['25 sequences, more than the 24 of a test']);
  });

  it('refuses more time than the clock, and choices that could not have been shown', () => {
    const slow = test26().map((i) => ({ ...i, ms: 60_000 }));
    expect(problems({ items: slow, ended: 'finished' })).toEqual([
      'more time spent than the clock',
    ]);
    const one = (extra: Partial<SequencesItem>, mode = 'standard') =>
      problems({ items: [choice('12', '12', extra)], ended: 'stopped' }, mode);
    expect(one({})).toEqual([]);
    expect(one({ options: undefined })).toEqual(['sequence 1 has no choices']);
    expect(one({ given: null, options: ['8', '10', '11', '14', '16'] })).toEqual([
      'sequence 1 does not have one right choice',
    ]);
    expect(one({ options: ['8', '12', '10', '14', '16'] })).toEqual([
      'sequence 1: the choices are not distinct and in order',
    ]);
    expect(one({ options: ['8', '10', '12', '24/2', '16'] })).toContain(
      'sequence 1: the choices are not distinct and in order',
    );
    expect(one({ given: '13' })).toEqual(['sequence 1: the answer is not one of the choices']);
    expect(one({}, 'sprint')).toEqual(['sequence 1 has choices in a typed test']);
    expect(problems({ items: [typed('12', '13')], ended: 'stopped' }, 'sprint')).toEqual([]);
    expect(
      problems({
        items: [choice('1/2', null, { options: ['1/3', '2/5', '1/2', '3/5', '2/3'] })],
        ended: 'stopped',
      }),
    ).toEqual([]);
  });

  it('lasts as long as its clock and the countdown', () => {
    expect(sequences.maxElapsedMs('standard')).toBe(25 * 60_000 + 3_000);
    expect(sequences.maxElapsedMs('sprint')).toBe(12 * 60_000 + 3_000);
  });
});
