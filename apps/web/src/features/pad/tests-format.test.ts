import { describe, expect, it } from 'vitest';
import { valuesMatch } from './tests-format';

describe('valuesMatch', () => {
  it('compares unordered arrays as multisets', () => {
    expect(valuesMatch([0, 1], [1, 0], 'unordered')).toBe(true);
    expect(valuesMatch([0, 1], [0, 0], 'unordered')).toBe(false);
    expect(valuesMatch([[1, 2], [3]], [[3], [2, 1]], 'unordered_deep')).toBe(true);
    expect(valuesMatch([[1, 2], [3]], [[3], [2, 1]], 'unordered')).toBe(false);
  });
});
