import { describe, expect, it } from 'vitest';
import { RecordDrillRunRequest } from '../src';

const config = { durationSec: 120, level: 'standard', categories: ['multiply', 'add-subtract'] };

describe('drill contracts', () => {
  it('refuses a run that contradicts itself or the clock', () => {
    const one = (over: object) => ({
      config,
      byCategory: [{ category: 'multiply', correct: 5, wrong: 0, skipped: 0 }],
      elapsedMs: 60_000,
      ...over,
    });
    const bad = (over: object) => RecordDrillRunRequest.safeParse(one(over)).success;
    expect(bad({})).toBe(true);
    expect(bad({ elapsedMs: 126_000 })).toBe(false);
    expect(bad({ byCategory: [{ category: 'divide', correct: 1, wrong: 0, skipped: 0 }] })).toBe(
      false,
    );
    expect(
      bad({
        byCategory: [
          { category: 'multiply', correct: 1, wrong: 0, skipped: 0 },
          { category: 'multiply', correct: 1, wrong: 0, skipped: 0 },
        ],
      }),
    ).toBe(false);
    expect(
      bad({ byCategory: [{ category: 'multiply', correct: 361, wrong: 0, skipped: 0 }] }),
    ).toBe(false);
    expect(
      bad({
        elapsedMs: 1_000,
        byCategory: [{ category: 'multiply', correct: 100, wrong: 0, skipped: 0 }],
      }),
    ).toBe(false);
    expect(
      bad({
        elapsedMs: 1_000,
        byCategory: [{ category: 'multiply', correct: 18, wrong: 0, skipped: 0 }],
      }),
    ).toBe(true);
    expect(
      bad({
        elapsedMs: 1_000,
        byCategory: [{ category: 'multiply', correct: 2, wrong: 1, skipped: 400 }],
      }),
    ).toBe(true);
    expect(bad({ byCategory: [{ category: 'multiply', correct: -1, wrong: 0, skipped: 0 }] })).toBe(
      false,
    );
  });
});
