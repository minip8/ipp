import { describe, expect, it } from 'vitest';
import {
  MINIGAME_SPECS,
  minigameScore,
  QUICK_ESTIMATES_FAMILIES,
  QUICK_ESTIMATES_FAMILY_IDS,
  QUICK_ESTIMATES_ITEM_MS,
  QUICK_ESTIMATES_KINDS,
  type QuickEstimatesFamily,
  type QuickEstimatesItem,
  quickEstimates,
  quickEstimatesMixProblems,
  quickEstimatesPoints,
  quickEstimatesScore,
  RecordMinigameRunRequest,
} from '../src';

const item = (
  family: QuickEstimatesFamily,
  truth: number,
  answer: QuickEstimatesItem['answer'],
  ms = 20_000,
  text = `${family} ${truth}`,
): QuickEstimatesItem => ({ family, text, truth, shortcut: 'Round first.', answer, ms });
const said = (value: number) => ({ outcome: 'answered' as const, value });

/** A full standard run's families: each kind two to four times, never twice running. */
const STANDARD: QuickEstimatesFamily[] = [
  'product',
  'difference-of-squares',
  'square-root',
  'arithmetic-series',
  'drip',
  'primes-below',
  'quotient',
  'square-near-base',
  'power',
  'sum-of-squares',
  'heartbeats',
  'divisors',
  'percent',
  'times-quarter',
  'compound',
  'reading',
  'trailing-zeros',
];
const SHORT: QuickEstimatesFamily[] = [
  'product',
  'divisors',
  'harmonic',
  'times-quarter',
  'cube-root',
  'travel',
  'quotient',
  'factorial',
  'coprime',
];

const run = (families: QuickEstimatesFamily[]) =>
  families.map((f, i) => item(f, f === 'harmonic' ? 7.48 : 100 + i, { outcome: 'skipped' }));
const problems = (items: QuickEstimatesItem[], mode = 'standard', elapsedMs = 3_600_000) =>
  quickEstimates.check?.({ items }, mode, elapsedMs) ?? [];

describe('quick estimates', () => {
  it('scores an estimate by the ratio to the truth, a point per tenth of a doubling', () => {
    const at = (ratio: number) => quickEstimatesPoints('estimate', 1000, 1000 * ratio);
    expect(at(1)).toBe(10);
    expect(at(1.034)).toBe(10);
    expect(at(1 / 1.034)).toBe(10);
    expect(at(1.036)).toBe(9);
    expect(at(1.1)).toBe(9);
    expect(at(1.25)).toBe(7);
    expect(at(0.75)).toBe(6);
    expect(at(1.5)).toBe(4);
    expect(at(1 / 1.5)).toBe(4);
    expect(at(1.9)).toBe(1);
    expect(at(2)).toBe(0);
    expect(at(0.5)).toBe(0);
    expect(at(1e6)).toBe(0);
    expect(at(0)).toBe(0);
    // The same ratio scores the same at any size.
    expect(quickEstimatesPoints('estimate', 3.7e14, 3.7e14 * 1.25)).toBe(7);
    expect(quickEstimatesPoints('estimate', 0.4096, 0.4096 * 1.25)).toBe(7);
  });

  it('scores an exact item only when exact, half when off by one', () => {
    expect(quickEstimatesPoints('exact', 46, 46)).toBe(10);
    expect(quickEstimatesPoints('exact', 46, 47)).toBe(5);
    expect(quickEstimatesPoints('exact', 46, 45)).toBe(5);
    expect(quickEstimatesPoints('exact', 46, 45.5)).toBe(5);
    expect(quickEstimatesPoints('exact', 46, 48)).toBe(0);
    expect(quickEstimatesPoints('exact', 2491, 2500)).toBe(0);
  });

  it('sums the points of the items, by each family’s rule', () => {
    const r = {
      items: [
        item('product', 14_029_218, said(14_100_000)), // 0.5% -> 10
        item('primes-below', 46, said(47)), // off by one -> 5
        item('difference-of-squares', 2491, said(2500)), // exact only -> 0
        item('square-root', 230.217, said(300)), // 30% high -> 6
        item('compound', 38_696.8, { outcome: 'skipped' }),
        item('drip', 788.4, { outcome: 'timeout' }, QUICK_ESTIMATES_ITEM_MS),
      ],
    };
    expect(quickEstimatesScore(r)).toBe(21);
    expect(quickEstimates.score(r, 'standard')).toBe(21);
    expect(minigameScore('quick-estimates', 'short', r)).toBe(21);
    expect(MINIGAME_SPECS['quick-estimates']).toBe(quickEstimates);
  });

  it('gives every family a kind and a rule, and every kind families enough for its share', () => {
    for (const k of QUICK_ESTIMATES_KINDS) {
      const n = QUICK_ESTIMATES_FAMILY_IDS.filter(
        (f) => QUICK_ESTIMATES_FAMILIES[f].kind === k,
      ).length;
      expect(n, k).toBeGreaterThanOrEqual(3);
    }
    expect(QUICK_ESTIMATES_FAMILY_IDS).toHaveLength(Object.keys(QUICK_ESTIMATES_FAMILIES).length);
  });

  it('bounds what a result may hold', () => {
    const ok = (result: unknown) => quickEstimates.result.safeParse(result).success;
    expect(ok({ items: [item('product', 100, said(90))] })).toBe(true);
    expect(ok({ items: [] })).toBe(false);
    expect(
      ok({ items: Array.from({ length: 18 }, (_, i) => item('product', i + 1, said(1))) }),
    ).toBe(false);
    expect(ok({ items: [{ ...item('product', 100, said(90)), family: 'trivia' }] })).toBe(false);
    expect(ok({ items: [item('product', 0, said(1))] })).toBe(false);
    expect(ok({ items: [item('product', 1e17, said(1))] })).toBe(false);
    expect(ok({ items: [item('product', Number.NaN, said(1))] })).toBe(false);
    expect(ok({ items: [item('product', 100, said(-1))] })).toBe(false);
    expect(ok({ items: [item('product', 100, said(Number.POSITIVE_INFINITY))] })).toBe(false);
    expect(ok({ items: [item('product', 100, said(1e19))] })).toBe(false);
    expect(ok({ items: [item('product', 100, said(1), 60_001)] })).toBe(false);
    expect(ok({ items: [item('product', 100, said(1), 1.5)] })).toBe(false);
    expect(ok({ items: [item('product', 100, { outcome: 'guessed' } as never)] })).toBe(false);
    expect(ok({ items: [item('product', 100, said(1), 10, 'x'.repeat(161))] })).toBe(false);
    expect(ok({ items: [{ ...item('product', 100, said(1)), shortcut: null }] })).toBe(true);
    expect(ok({ items: [{ ...item('product', 100, said(1)), shortcut: '' }] })).toBe(false);
    // A full run's result stays small.
    const full = {
      items: STANDARD.map((f) => ({
        ...item(f, 123_456.789, said(1.23456789e15)),
        text: 'x'.repeat(160),
        shortcut: 'y'.repeat(160),
      })),
    };
    expect(ok(full)).toBe(true);
    expect(JSON.stringify(full).length).toBeLessThan(9000);
  });

  it('accepts what a run produces and refuses what none could', () => {
    expect(problems(run(STANDARD))).toEqual([]);
    expect(problems(run(SHORT), 'short')).toEqual([]);
    // A stopped run need not have every kind.
    expect(problems(run(STANDARD.slice(0, 5)))).toEqual([]);
    // More items than the mode has.
    expect(problems(run(STANDARD), 'short')).toContain('17 items, the mode has 9');
    // The same text twice.
    const twice = run(STANDARD.slice(0, 2));
    expect(
      problems([
        twice[0] as QuickEstimatesItem,
        { ...(twice[1] as QuickEstimatesItem), text: twice[0]?.text ?? '' },
      ]),
    ).toEqual(['item 2 is asked twice']);
    // An exact answer that is not whole.
    expect(problems([item('divisors', 12.5, said(12))])).toEqual([
      'item 1 has an exact answer that is not a whole number',
    ]);
    // Out of time before the minute.
    expect(problems([item('product', 100, { outcome: 'timeout' }, 30_000)])).toEqual([
      'item 1 ran out of time before its minute',
    ]);
    // More time on the items than the run lasted.
    expect(problems(run(STANDARD.slice(0, 3)), 'standard', 50_000)).toEqual([
      'more time on the items than the run lasted',
    ]);
    expect(problems(run(STANDARD.slice(0, 3)), 'standard', 56_000)).toEqual([]);
  });

  it('checks the mix: no family twice, no kind twice running, each kind its share', () => {
    expect(quickEstimatesMixProblems(['product', 'divisors', 'product'], 'standard')).toEqual([
      'item 3 repeats the product family',
    ]);
    expect(quickEstimatesMixProblems(['product', 'quotient'], 'standard')).toEqual([
      'item 2 is another arithmetic item',
    ]);
    expect(
      quickEstimatesMixProblems(['drip', 'product', 'heartbeats', 'quotient', 'reading'], 'short'),
    ).toEqual(['too many rates items']);
    // A full run needs every kind its least.
    const noCounting = STANDARD.map((f) =>
      f === 'primes-below' ? 'harmonic' : f === 'divisors' ? 'folding' : f,
    ) as QuickEstimatesFamily[];
    expect(quickEstimatesMixProblems(noCounting, 'standard')).toContain('too few counting items');
    expect(quickEstimatesMixProblems(noCounting.slice(0, 16), 'standard')).not.toContain(
      'too few counting items',
    );
  });

  it('allows the whole run in time, and goes through the record request', () => {
    expect(quickEstimates.maxElapsedMs('standard')).toBe(3000 + 17 * 62_000 + 60_000);
    expect(quickEstimates.maxElapsedMs('short')).toBe(3000 + 9 * 62_000 + 60_000);
    const body = {
      game: 'quick-estimates',
      mode: 'short',
      result: { items: run(SHORT) },
      elapsedMs: 300_000,
    };
    expect(RecordMinigameRunRequest.safeParse(body).success).toBe(true);
    expect(RecordMinigameRunRequest.safeParse({ ...body, elapsedMs: 700_000 }).success).toBe(false);
    expect(RecordMinigameRunRequest.safeParse({ ...body, mode: 'mixed' }).success).toBe(false);
  });
});
