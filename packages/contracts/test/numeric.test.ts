import { describe, expect, it } from 'vitest';
import {
  NUMERIC_INPUT_MAX,
  numericMatches,
  numericOverRounded,
  numericToNumber,
  parseNumeric,
} from '../src';

const p = (s: string) => {
  const v = parseNumeric(s);
  if (!v) throw new Error(`"${s}" did not parse`);
  return v;
};
const matches = (answer: string, given: string, tolerance?: { abs?: number; rel?: number }) =>
  numericMatches(p(answer), p(given), tolerance);

describe('parseNumeric', () => {
  it('reads integers, fractions, decimals and percentages as exact rationals', () => {
    expect(p('42')).toEqual({ num: 42n, den: 1n, form: 'integer' });
    expect(p(' -7 ')).toEqual({ num: -7n, den: 1n, form: 'integer' });
    expect(p('1,000,000')).toEqual({ num: 1_000_000n, den: 1n, form: 'integer' });
    expect(p('2/6')).toEqual({ num: 1n, den: 3n, form: 'fraction' });
    expect(p('-5 / 36')).toEqual({ num: -5n, den: 36n, form: 'fraction' });
    expect(p('0.25')).toEqual({ num: 1n, den: 4n, form: 'decimal' });
    expect(p('.5')).toEqual({ num: 1n, den: 2n, form: 'decimal' });
    expect(p('3.')).toEqual({ num: 3n, den: 1n, form: 'decimal' });
    expect(p('12.5%')).toEqual({ num: 1n, den: 8n, form: 'decimal' });
    expect(p('50 %')).toEqual({ num: 1n, den: 2n, form: 'decimal' });
    expect(p('1.5e-3')).toEqual({ num: 3n, den: 2000n, form: 'decimal' });
    expect(p('2E3')).toEqual({ num: 2000n, den: 1n, form: 'decimal' });
    expect(p('−1/2')).toEqual({ num: -1n, den: 2n, form: 'fraction' });
    expect(p('0')).toEqual({ num: 0n, den: 1n, form: 'integer' });
    expect(p('-0.0')).toEqual({ num: 0n, den: 1n, form: 'decimal' });
    expect(numericToNumber(p('1/8'))).toBe(0.125);
  });

  it('rejects everything else', () => {
    for (const bad of [
      '',
      '  ',
      'abc',
      '1/0',
      '1/2/3',
      '1.5/3',
      '1/3%',
      '1 2',
      '1,00',
      '0,5',
      '1e',
      '1e99',
      '--1',
      '1+1',
      'sqrt(2)',
      '.',
      '%',
      '1/-2',
      '9'.repeat(NUMERIC_INPUT_MAX + 1),
    ]) {
      expect(parseNumeric(bad), bad).toBeNull();
    }
  });
});

describe('numericMatches', () => {
  it('accepts any exact form of the answer', () => {
    expect(matches('1/3', '2/6')).toBe(true);
    expect(matches('1/2', '0.5')).toBe(true);
    expect(matches('1/2', '50%')).toBe(true);
    expect(matches('0.25', '1/4')).toBe(true);
    expect(matches('6', '6.0')).toBe(true);
    expect(matches('1000', '1e3')).toBe(true);
  });

  it('accepts a decimal correct to three significant figures, not two', () => {
    expect(matches('1/3', '0.333')).toBe(true);
    expect(matches('1/3', '33.3%')).toBe(true);
    expect(matches('2/3', '0.667')).toBe(true);
    expect(matches('2/3', '0.666')).toBe(true);
    expect(matches('1/3', '0.33')).toBe(false);
    expect(matches('1/3', '0.3')).toBe(false);
    expect(matches('0.36787944', '0.368')).toBe(true);
    expect(matches('-7/2', '-3.5')).toBe(true);
    expect(matches('-7/2', '3.5')).toBe(false);
  });

  it('holds a fraction to the exact value', () => {
    expect(matches('1/3', '33/100')).toBe(false);
    expect(matches('1/3', '333/1000')).toBe(false);
  });

  it('holds every form to the exact value when the answer is a whole number', () => {
    expect(matches('252', '253')).toBe(false);
    expect(matches('252', '252.4')).toBe(false);
    expect(matches('252', '252.0')).toBe(true);
    expect(matches('0', '0.0001')).toBe(false);
  });

  it('uses the question tolerance for every form when there is one', () => {
    expect(matches('330000000', '300000000', { rel: 0.25 })).toBe(true);
    expect(matches('330000000', '200000000', { rel: 0.25 })).toBe(false);
    expect(matches('0.5', '11/20', { abs: 0.05 })).toBe(true);
    expect(matches('0.5', '0.56', { abs: 0.05 })).toBe(false);
    expect(matches('100', '104', { abs: 1, rel: 0.05 })).toBe(true);
  });
});

describe('numericOverRounded', () => {
  const over = (answer: string, given: string, tolerance?: { abs?: number; rel?: number }) =>
    numericOverRounded(p(answer), p(given), tolerance);

  it('is the answer to one or two significant figures, whatever its size or sign', () => {
    for (const [answer, given] of [
      ['0.367879', '0.37'],
      ['0.367879', '0.4'],
      ['0.367879', '37%'],
      ['-0.367879', '-0.37'],
      ['5/36', '0.14'],
      ['1234.5', '1200'],
      ['12.34', '12'],
      ['0.0951', '0.1'],
      ['1/300', '0.0033'],
      ['2.25', '2.3'],
    ] as const)
      expect(over(answer, given), `${given} for ${answer}`).toBe(true);
  });

  it('is not any other wrong answer, nor one that three figures would not have saved', () => {
    for (const [answer, given] of [
      ['0.367879', '0.36'],
      ['0.367879', '5'],
      ['0.367879', '-0.37'],
      ['0.367879', '3.7'],
      ['0.367879', '37/100'],
      ['0.367879', '0.368'],
      ['0.5001', '0.5'],
      ['1234', '1200'],
      ['0', '0.1'],
      ['1/3', '0'],
    ] as const)
      expect(over(answer, given), `${given} for ${answer}`).toBe(false);
    expect(over('0.367879', '0.37', { abs: 0.001 })).toBe(false);
  });
});
