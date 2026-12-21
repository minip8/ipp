import { describe, expect, it } from 'vitest';
import { parseDollars, parseTokens } from './logic';

const value = (p: ReturnType<typeof parseTokens>) => (p.ok ? p.value : `error: ${p.error}`);

describe('parsing', () => {
  it('reads dollars with up to two decimals as micro-dollars', () => {
    expect(value(parseDollars('5'))).toBe(5_000_000);
    expect(value(parseDollars('$2.50'))).toBe(2_500_000);
    expect(value(parseDollars(' 0.75 '))).toBe(750_000);
    expect(value(parseDollars('.5'))).toBe(500_000);
    expect(value(parseDollars('1,000'))).toBe(1_000_000_000);
    expect(value(parseDollars(''))).toBeNull();
    expect(value(parseDollars('   '))).toBeNull();
    for (const bad of ['2.555', 'abc', '-1', '1e3', '$'])
      expect(parseDollars(bad).ok, bad).toBe(false);
    expect(value(parseDollars('0'))).toMatch(/smallest limit is \$0\.01/);
    expect(value(parseDollars('1000.01'))).toMatch(/largest limit is \$1,000\.00/);
  });

  it('reads tokens with separators or a k/M suffix', () => {
    expect(value(parseTokens('2,000,000'))).toBe(2_000_000);
    expect(value(parseTokens('2000000'))).toBe(2_000_000);
    expect(value(parseTokens('2M'))).toBe(2_000_000);
    expect(value(parseTokens('2m'))).toBe(2_000_000);
    expect(value(parseTokens('1.1M'))).toBe(1_100_000);
    expect(value(parseTokens('500k'))).toBe(500_000);
    expect(value(parseTokens('500 K'))).toBe(500_000);
    expect(value(parseTokens('2 000 000'))).toBe(2_000_000);
    expect(value(parseTokens(''))).toBeNull();
    expect(value(parseTokens('2.5'))).toMatch(/whole number/);
    for (const bad of ['2MM', 'two', '-5', '2G', 'M']) expect(parseTokens(bad).ok, bad).toBe(false);
    expect(value(parseTokens('999'))).toMatch(/smallest limit is 1,000/);
    expect(value(parseTokens('1.5B'))).toMatch(/Enter a number/);
    expect(value(parseTokens('1001M'))).toMatch(/largest limit is 1,000,000,000/);
  });
});
