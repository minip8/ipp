import { describe, expect, it } from 'vitest';
import {
  DIGIT_SPAN_MAX,
  DIGIT_SPAN_START,
  type DigitSpanTrial,
  digitSpan,
  digitSpanExpected,
  digitSpanNextLength,
  digitSpanOf,
} from '../src';

const hit = (shown: string, mode = 'forward'): DigitSpanTrial => ({
  shown,
  typed: digitSpanExpected(shown, mode),
});
const miss = (shown: string): DigitSpanTrial => ({ shown, typed: '' });
const problems = (trials: DigitSpanTrial[], mode = 'forward') =>
  digitSpan.check?.({ trials }, mode, 0) ?? [];

describe('digit span', () => {
  it('expects the digits as shown, reversed or sorted', () => {
    expect(digitSpanExpected('3141', 'forward')).toBe('3141');
    expect(digitSpanExpected('3141', 'reverse')).toBe('1413');
    expect(digitSpanExpected('3141', 'sorted')).toBe('1134');
  });

  it('walks the staircase: up on a recall, a second try on a miss, over on a second miss', () => {
    expect(digitSpanNextLength([], 'forward')).toBe(DIGIT_SPAN_START);
    expect(digitSpanNextLength([hit('123')], 'forward')).toBe(4);
    expect(digitSpanNextLength([hit('123'), miss('1234')], 'forward')).toBe(4);
    expect(digitSpanNextLength([hit('123'), miss('1234'), hit('5678')], 'forward')).toBe(5);
    expect(digitSpanNextLength([hit('123'), miss('1234'), miss('5678')], 'forward')).toBeNull();
    expect(digitSpanNextLength([hit('1'.repeat(DIGIT_SPAN_MAX))], 'forward')).toBeNull();
    // What counts as a recall depends on the mode.
    expect(digitSpanNextLength([hit('123', 'reverse')], 'forward')).toBe(3);
    expect(digitSpanNextLength([hit('123', 'reverse')], 'reverse')).toBe(4);
  });

  it('scores the longest length recalled', () => {
    expect(digitSpanOf({ trials: [miss('123'), miss('456')] }, 'forward')).toBe(0);
    expect(
      digitSpanOf({ trials: [hit('123'), hit('1234'), miss('12345'), miss('54321')] }, 'forward'),
    ).toBe(4);
    expect(digitSpan.score({ trials: [hit('321', 'sorted')] }, 'sorted')).toBe(3);
  });

  it('accepts only trials the staircase leads to', () => {
    expect(problems([hit('123'), miss('1234'), hit('5678'), miss('12345')])).toEqual([]);
    expect(problems([hit('1234')])).toEqual(['trial 1 has 4 digits, not 3']);
    expect(problems([hit('123'), hit('456')])).toEqual(['trial 2 has 3 digits, not 4']);
    expect(problems([miss('123'), miss('456'), hit('789')])).toEqual([
      'trial 3 comes after the run ended',
    ]);
    // The same trials are a different staircase in another mode.
    expect(problems([hit('123'), hit('1234')], 'reverse')).not.toEqual([]);
  });

  it('bounds what a result may hold', () => {
    const ok = (result: unknown) => digitSpan.result.safeParse(result).success;
    expect(ok({ trials: [hit('123')] })).toBe(true);
    expect(ok({ trials: [] })).toBe(false);
    expect(ok({ trials: [{ shown: '12', typed: '12' }] })).toBe(false);
    expect(ok({ trials: [{ shown: '12a', typed: '' }] })).toBe(false);
    expect(ok({ trials: [{ shown: '1'.repeat(DIGIT_SPAN_MAX + 1), typed: '' }] })).toBe(false);
    expect(ok({ trials: [{ shown: '123', typed: '1'.repeat(40) }] })).toBe(false);
    expect(ok({ trials: Array.from({ length: 21 }, () => miss('123')) })).toBe(false);
  });
});
