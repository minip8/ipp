/**
 * Shape code: a row of four distinct shapes goes in, a code reorders it, and the reordered row
 * comes out. A code is four digits, a permutation of 1234, read position by position: the digit
 * in each place says which place of the row going in the shape there comes from. So 3142 puts
 * the third shape first, the first second, the fourth third and the second last.
 *
 * `single` shows the row in, the row out and four codes: pick the one that does it. `chained`
 * applies two codes in turn (then three), one of them hidden: given the row in, the codes shown
 * and the row out, pick the hidden one. One item after another against the clock; +1 right,
 * −1 wrong, 0 skipped, and the score is right minus wrong, so a blind guess among four loses
 * half a point on average.
 *
 * The items are generated in the browser (apps/web/src/features/minigames/shape-code); a result
 * carries each item as shown, so the check can apply its codes and the score is computed here
 * by applying the pick.
 */
import { z } from 'zod';
import { defineMinigame } from './spec';

export const SHAPE_CODE_MODES = ['single', 'chained'] as const;
export type ShapeCodeMode = (typeof SHAPE_CODE_MODES)[number];

/** Items in a run of each mode. */
export const SHAPE_CODE_COUNT: Record<ShapeCodeMode, number> = { single: 20, chained: 16 };
/** The clock of each mode. */
export const SHAPE_CODE_CLOCK_MS: Record<ShapeCodeMode, number> = {
  single: 2 * 60_000,
  chained: 5 * 60_000,
};
/** Items of a chained run that chain two codes; the rest chain three. */
export const SHAPE_CODE_CHAINED_PAIRS = 8;
/** Shapes in a row, and so digits in a code. */
export const SHAPE_CODE_LENGTH = 4;
/** The shapes a row is drawn from (by index), four of them in each row. */
export const SHAPE_CODE_SHAPES = [
  'circle',
  'square',
  'triangle',
  'diamond',
  'star',
  'cross',
] as const;
export type ShapeCodeShape = (typeof SHAPE_CODE_SHAPES)[number];
/** Candidate codes shown with each item. */
export const SHAPE_CODE_OPTIONS = 4;
/** The 3-2-1 every run opens with (the shell's). */
const COUNTDOWN_MS = 3000;

const isMode = (mode: string): mode is ShapeCodeMode =>
  (SHAPE_CODE_MODES as readonly string[]).includes(mode);
export const shapeCodeCount = (mode: string) => (isMode(mode) ? SHAPE_CODE_COUNT[mode] : 0);
export const shapeCodeClockMs = (mode: string) => (isMode(mode) ? SHAPE_CODE_CLOCK_MS[mode] : 0);

/** How many codes the `index`-th item (from 0) of a run chains: 1, or 2 then 3 when chained. */
export const shapeCodeChainLength = (mode: string, index: number) =>
  mode === 'chained' ? (index < SHAPE_CODE_CHAINED_PAIRS ? 2 : 3) : 1;

/** The code that changes nothing. Never shown: it would be no puzzle. */
export const SHAPE_CODE_IDENTITY = '1234';

/** Whether `s` is a code: the digits 1 to 4, each once. */
export const shapeCodeIsCode = (s: string) =>
  /^[1-4]{4}$/.test(s) && new Set(s).size === SHAPE_CODE_LENGTH;

/** A row with a code applied: place `i` of the result takes the row's place `code[i]`. */
export function shapeCodeApply<T>(code: string, row: readonly T[]): T[] {
  return [...code].map((d) => row[Number(d) - 1] as T);
}

/** A row with each code applied in turn, the first first. */
export const shapeCodeRun = <T>(codes: readonly string[], row: readonly T[]): T[] =>
  codes.reduce<T[]>((r, c) => shapeCodeApply(c, r), [...row]);

const sameRow = (a: readonly number[], b: readonly number[]) =>
  a.length === b.length && a.every((x, i) => x === b[i]);

const Code = z
  .string()
  .refine((s) => shapeCodeIsCode(s) && s !== SHAPE_CODE_IDENTITY, 'a code reorders 1234');

const Row = z
  .array(
    z
      .int()
      .min(0)
      .max(SHAPE_CODE_SHAPES.length - 1),
  )
  .length(SHAPE_CODE_LENGTH)
  .refine((r) => new Set(r).size === r.length, 'a row has four different shapes');

export const ShapeCodeItem = z
  .object({
    /** The row going in, as shape indices. */
    input: Row,
    /** The codes, in the order they are applied; `codes[hidden]` is the one asked for. */
    codes: z.array(Code).min(1).max(3),
    hidden: z.int().min(0).max(2),
    /** The row coming out: every code applied to the input. */
    output: Row,
    /** The candidates, in the order shown. */
    options: z.array(Code).length(SHAPE_CODE_OPTIONS),
    /** The candidate picked; null when the item was skipped or left. */
    given: z
      .int()
      .min(0)
      .max(SHAPE_CODE_OPTIONS - 1)
      .nullable(),
    /** Time spent on the item, in milliseconds. */
    ms: z.int().min(0).max(SHAPE_CODE_CLOCK_MS.chained),
  })
  .refine((it) => it.hidden < it.codes.length, 'the hidden code is one of the codes')
  .refine(
    (it) => sameRow(shapeCodeRun(it.codes, it.input), it.output),
    'the codes take the input to the output',
  )
  .refine(
    (it) => new Set(it.options).size === it.options.length,
    'the candidates are different codes',
  )
  .refine((it) => it.options.includes(it.codes[it.hidden] ?? ''), 'the hidden code is a candidate');
export type ShapeCodeItem = z.infer<typeof ShapeCodeItem>;

export const ShapeCodeResult = z.object({
  /** One per item reached, in order: all of them when the run was finished. */
  items: z.array(ShapeCodeItem).min(1).max(SHAPE_CODE_COUNT.single),
  /** By the last answer, by the clock, or by Stop. */
  ended: z.enum(['finished', 'time', 'stopped']),
});
export type ShapeCodeResult = z.infer<typeof ShapeCodeResult>;

/** The codes of an item with `code` in the hidden one's place. */
export const shapeCodeWith = (it: Pick<ShapeCodeItem, 'codes' | 'hidden'>, code: string) =>
  it.codes.map((c, i) => (i === it.hidden ? code : c));

export type ShapeCodeMark = 'right' | 'wrong' | 'blank';

/** Right when the candidate picked, in the hidden code's place, takes the input to the output. */
export function shapeCodeMark(
  it: Pick<ShapeCodeItem, 'input' | 'codes' | 'hidden' | 'output' | 'options' | 'given'>,
): ShapeCodeMark {
  if (it.given === null) return 'blank';
  const pick = it.options[it.given];
  if (pick === undefined) return 'wrong';
  return sameRow(shapeCodeRun(shapeCodeWith(it, pick), it.input), it.output) ? 'right' : 'wrong';
}

/** Right minus wrong. */
export function shapeCodeScore(r: Pick<ShapeCodeResult, 'items'>): number {
  let s = 0;
  for (const it of r.items) {
    const m = shapeCodeMark(it);
    if (m === 'right') s++;
    else if (m === 'wrong') s--;
  }
  return s;
}

export const shapeCode = defineMinigame<ShapeCodeResult>({
  id: 'shape-code',
  title: 'Shape code',
  blurb: 'A code reorders a row of shapes: find the code from the rows before and after.',
  group: 'planning',
  modes: [
    {
      id: 'single',
      label: '20 in 2 minutes',
      hint: 'One code between the rows: pick it from four.',
    },
    {
      id: 'chained',
      label: 'Chained, 16 in 5 minutes',
      hint: 'Two codes applied in turn, then three, one of them hidden: find it.',
    },
  ],
  result: ShapeCodeResult,
  check(result, mode) {
    if (!isMode(mode)) return [`no mode ${mode}`];
    const problems: string[] = [];
    const count = SHAPE_CODE_COUNT[mode];
    const n = result.items.length;
    if (n > count) problems.push(`${n} items, more than the ${count} of a run`);
    else if (result.ended === 'finished' && n !== count)
      problems.push(`a finished run has ${count} items, not ${n}`);
    const spent = result.items.reduce((s, it) => s + it.ms, 0);
    if (spent > SHAPE_CODE_CLOCK_MS[mode] + 5_000) problems.push('more time spent than the clock');
    const asked = new Set<string>();
    result.items.forEach((it, i) => {
      const chain = shapeCodeChainLength(mode, i);
      if (it.codes.length !== chain)
        problems.push(`item ${i + 1} chains ${it.codes.length} codes, not ${chain}`);
      const code = it.codes[it.hidden] ?? '';
      if (asked.has(code)) problems.push(`item ${i + 1} asks for a code already asked for`);
      asked.add(code);
      if (sameRow(it.input, it.output)) problems.push(`item ${i + 1} changes nothing`);
    });
    return problems.slice(0, 5);
  },
  score: (r) => shapeCodeScore(r),
  scoreUnit: 'points',
  maxElapsedMs: (mode) => shapeCodeClockMs(mode) + COUNTDOWN_MS,
});
