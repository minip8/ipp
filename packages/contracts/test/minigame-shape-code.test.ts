import { describe, expect, it } from 'vitest';
import {
  RecordMinigameRunRequest,
  SHAPE_CODE_CHAINED_PAIRS,
  SHAPE_CODE_CLOCK_MS,
  SHAPE_CODE_COUNT,
  type ShapeCodeItem,
  type ShapeCodeResult,
  shapeCode,
  shapeCodeApply,
  shapeCodeChainLength,
  shapeCodeIsCode,
  shapeCodeMark,
  shapeCodeRun,
  shapeCodeScore,
} from '../src';

// Circle, square, triangle, diamond in; 3142 takes the third first, then the first, the fourth
// and the second: triangle, circle, diamond, square.
const single = (extra: Partial<ShapeCodeItem> = {}): ShapeCodeItem => ({
  input: [0, 1, 2, 3],
  codes: ['3142'],
  hidden: 0,
  output: [2, 0, 3, 1],
  options: ['2413', '3142', '3124', '4321'],
  given: 1,
  ms: 4000,
  ...extra,
});

/** Distinct codes to ask for, so a run of them never asks for one twice. */
const CODES = [
  '2134',
  '1324',
  '1243',
  '2314',
  '3124',
  '1342',
  '1423',
  '2143',
  '3412',
  '4321',
  '2341',
  '4123',
  '3142',
  '2413',
  '4312',
  '3421',
  '4213',
  '2431',
  '3241',
  '1432',
];

/** An item asking for `code` (in place `hidden` of `chain` codes), its candidate `given` picked. */
function item(code: string, chain = 1, hidden = 0, given: number | null = 0): ShapeCodeItem {
  const input = [5, 4, 1, 0];
  // The codes shown beside it: the first filler that leaves the row changed.
  let codes: string[] = [];
  for (const filler of ['2341', '4123', '2134']) {
    codes = Array.from({ length: chain }, (_, i) => (i === hidden ? code : filler));
    if (shapeCodeRun(codes, input).join() !== input.join()) break;
  }
  const others = ['1432', '3241', '2431', '4213'].filter((c) => c !== code).slice(0, 3);
  return {
    input,
    codes,
    hidden,
    output: shapeCodeRun(codes, input),
    options: [code, ...others],
    given,
    ms: 3000,
  };
}
const run = (mode: string, n = SHAPE_CODE_COUNT[mode as 'single']): ShapeCodeItem[] =>
  CODES.slice(0, n).map((c, i) => {
    const chain = shapeCodeChainLength(mode, i);
    return item(c, chain, i % chain);
  });

const problems = (r: ShapeCodeResult, mode = 'single') => shapeCode.check?.(r, mode, 0) ?? [];
const ok = (r: unknown) => shapeCode.result.safeParse(r).success;

describe('shape code: codes', () => {
  it('reads a code as where each place comes from', () => {
    expect(shapeCodeApply('3142', ['a', 'b', 'c', 'd'])).toEqual(['c', 'a', 'd', 'b']);
    expect(shapeCodeApply('1234', ['a', 'b', 'c', 'd'])).toEqual(['a', 'b', 'c', 'd']);
    // 3142 then 2413: from c a d b, take the 2nd, 4th, 1st and 3rd.
    expect(shapeCodeRun(['3142', '2413'], ['a', 'b', 'c', 'd'])).toEqual(['a', 'b', 'c', 'd']);
    expect(shapeCodeRun(['2134', '1243'], ['a', 'b', 'c', 'd'])).toEqual(['b', 'a', 'd', 'c']);
    expect(shapeCodeRun([], ['a', 'b'])).toEqual(['a', 'b']);
    expect(shapeCodeIsCode('4321')).toBe(true);
    expect(shapeCodeIsCode('1123')).toBe(false);
    expect(shapeCodeIsCode('12345')).toBe(false);
    expect(shapeCodeIsCode('5123')).toBe(false);
  });

  it('chains one code, or two and then three', () => {
    expect(shapeCodeChainLength('single', 5)).toBe(1);
    expect(shapeCodeChainLength('chained', 0)).toBe(2);
    expect(shapeCodeChainLength('chained', SHAPE_CODE_CHAINED_PAIRS - 1)).toBe(2);
    expect(shapeCodeChainLength('chained', SHAPE_CODE_CHAINED_PAIRS)).toBe(3);
  });

  it('marks a pick by applying it: +1 right, −1 wrong, 0 skipped', () => {
    expect(shapeCodeMark(single())).toBe('right');
    expect(shapeCodeMark(single({ given: 0 }))).toBe('wrong');
    expect(shapeCodeMark(single({ given: null }))).toBe('blank');
    const chained = item('3142', 3, 1, 0);
    expect(shapeCodeMark(chained)).toBe('right');
    expect(shapeCodeMark({ ...chained, given: 2 })).toBe('wrong');
    const items = [single(), single(), single({ given: 3 }), single({ given: null })];
    expect(shapeCodeScore({ items })).toBe(1);
    expect(shapeCode.score({ items, ended: 'stopped' }, 'single')).toBe(1);
    expect(shapeCodeScore({ items: [single({ given: 0 }), single({ given: 2 })] })).toBe(-2);
  });
});

describe('shape code: results', () => {
  it('bounds what a result may hold', () => {
    expect(ok({ items: run('single'), ended: 'finished' })).toBe(true);
    expect(ok({ items: run('chained'), ended: 'finished' })).toBe(true);
    expect(ok({ items: [], ended: 'finished' })).toBe(false);
    expect(ok({ items: [...run('single'), single()], ended: 'finished' })).toBe(false);
    expect(ok({ items: [single()], ended: 'done' })).toBe(false);
    const valid = (extra: Partial<ShapeCodeItem>) =>
      ok({ items: [single(extra)], ended: 'stopped' });
    expect(valid({})).toBe(true);
    expect(valid({ input: [0, 1, 2] })).toBe(false);
    expect(valid({ input: [0, 0, 2, 3], output: [2, 0, 3, 0] })).toBe(false);
    expect(valid({ input: [0, 1, 2, 6], output: [2, 0, 6, 1] })).toBe(false);
    expect(valid({ codes: ['3143'] })).toBe(false);
    expect(valid({ codes: ['1234'], output: [0, 1, 2, 3] })).toBe(false);
    expect(valid({ options: ['2413', '3142', '3124'] })).toBe(false);
    expect(valid({ options: ['2413', '3142', '3124', '1234'] })).toBe(false);
    expect(valid({ given: 4 })).toBe(false);
    expect(valid({ given: 1.5 })).toBe(false);
    expect(valid({ ms: -1 })).toBe(false);
    expect(valid({ ms: SHAPE_CODE_CLOCK_MS.chained + 1 })).toBe(false);
    expect(
      ok({
        items: [{ ...item('3142', 3, 1), codes: ['2134', '3142', '2134', '2134'] }],
        ended: 'stopped',
      }),
    ).toBe(false);
  });

  it('refuses an item whose codes do not give its output, or whose answer is not a candidate', () => {
    const valid = (extra: Partial<ShapeCodeItem>) =>
      ok({ items: [single(extra)], ended: 'stopped' });
    expect(valid({ output: [2, 0, 1, 3] })).toBe(false);
    expect(valid({ options: ['2413', '4312', '3124', '4321'], given: 0 })).toBe(false);
    expect(valid({ options: ['2413', '3142', '3142', '4321'] })).toBe(false);
    expect(valid({ hidden: 1 })).toBe(false);
    const chained = item('3142', 2, 1);
    expect(ok({ items: [chained], ended: 'stopped' })).toBe(true);
    expect(ok({ items: [{ ...chained, hidden: 0 }], ended: 'stopped' })).toBe(false);
  });

  it('asks for the whole run of a finished one, and no more', () => {
    expect(problems({ items: run('single'), ended: 'finished' })).toEqual([]);
    expect(problems({ items: run('chained'), ended: 'finished' }, 'chained')).toEqual([]);
    expect(problems({ items: run('single', 5), ended: 'time' })).toEqual([]);
    expect(problems({ items: run('single', 5), ended: 'stopped' })).toEqual([]);
    expect(problems({ items: run('single', 5), ended: 'finished' })).toEqual([
      'a finished run has 20 items, not 5',
    ]);
    expect(problems({ items: run('chained', 17), ended: 'stopped' }, 'chained')).toContain(
      '17 items, more than the 16 of a run',
    );
    expect(problems({ items: [single()], ended: 'stopped' }, 'sideways')).toEqual([
      'no mode sideways',
    ]);
  });

  it('refuses chains of the wrong length, a code asked for twice and too much time', () => {
    expect(problems({ items: run('single', 3), ended: 'stopped' }, 'chained')).toEqual([
      'item 1 chains 1 codes, not 2',
      'item 2 chains 1 codes, not 2',
      'item 3 chains 1 codes, not 2',
    ]);
    const nine = run('chained', 9);
    expect(problems({ items: nine, ended: 'stopped' }, 'chained')).toEqual([]);
    nine[8] = item(CODES[8] as string, 2);
    expect(problems({ items: nine, ended: 'stopped' }, 'chained')).toEqual([
      'item 9 chains 2 codes, not 3',
    ]);
    expect(problems({ items: [single(), single()], ended: 'stopped' })).toEqual([
      'item 2 asks for a code already asked for',
    ]);
    const slow = run('single').map((it) => ({ ...it, ms: 7000 }));
    expect(problems({ items: slow, ended: 'finished' })).toEqual([
      'more time spent than the clock',
    ]);
    // Two codes that undo each other leave the row as it was: no item to solve.
    const still = item('3142', 2, 0);
    still.codes = ['3142', '2413'];
    still.output = [...still.input];
    expect(problems({ items: [still], ended: 'stopped' }, 'chained')).toEqual([
      'item 1 changes nothing',
    ]);
  });

  it('lasts as long as its clock and the countdown', () => {
    expect(shapeCode.maxElapsedMs('single')).toBe(2 * 60_000 + 3_000);
    expect(shapeCode.maxElapsedMs('chained')).toBe(5 * 60_000 + 3_000);
  });

  it('is recorded through the run request', () => {
    const parsed = RecordMinigameRunRequest.safeParse({
      game: 'shape-code',
      mode: 'chained',
      result: { items: run('chained'), ended: 'finished' },
      elapsedMs: 200_000,
    });
    expect(parsed.success).toBe(true);
  });
});
