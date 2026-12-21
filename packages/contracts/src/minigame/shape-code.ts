import { z } from 'zod';
import { defineMinigame } from './spec';

export const SHAPE_CODE_MODES = ['single', 'chained'] as const;
export type ShapeCodeMode = (typeof SHAPE_CODE_MODES)[number];

export const SHAPE_CODE_COUNT: Record<ShapeCodeMode, number> = { single: 20, chained: 16 };
export const SHAPE_CODE_CLOCK_MS: Record<ShapeCodeMode, number> = {
  single: 2 * 60_000,
  chained: 5 * 60_000,
};
export const SHAPE_CODE_CHAINED_PAIRS = 8;
export const SHAPE_CODE_LENGTH = 4;
export const SHAPE_CODE_SHAPES = [
  'circle',
  'square',
  'triangle',
  'diamond',
  'star',
  'cross',
] as const;
export type ShapeCodeShape = (typeof SHAPE_CODE_SHAPES)[number];
export const SHAPE_CODE_OPTIONS = 4;
const COUNTDOWN_MS = 3000;

const isMode = (mode: string): mode is ShapeCodeMode =>
  (SHAPE_CODE_MODES as readonly string[]).includes(mode);
const shapeCodeClockMs = (mode: string) => (isMode(mode) ? SHAPE_CODE_CLOCK_MS[mode] : 0);

export const shapeCodeChainLength = (mode: string, index: number) =>
  mode === 'chained' ? (index < SHAPE_CODE_CHAINED_PAIRS ? 2 : 3) : 1;

/** The code that changes nothing. Never shown: it would be no puzzle. */
export const SHAPE_CODE_IDENTITY = '1234';

export const shapeCodeIsCode = (s: string) =>
  /^[1-4]{4}$/.test(s) && new Set(s).size === SHAPE_CODE_LENGTH;

export function shapeCodeApply<T>(code: string, row: readonly T[]): T[] {
  return [...code].map((d) => row[Number(d) - 1] as T);
}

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
    input: Row,
    codes: z.array(Code).min(1).max(3),
    hidden: z.int().min(0).max(2),
    output: Row,
    options: z.array(Code).length(SHAPE_CODE_OPTIONS),
    given: z
      .int()
      .min(0)
      .max(SHAPE_CODE_OPTIONS - 1)
      .nullable(),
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
  items: z.array(ShapeCodeItem).min(1).max(SHAPE_CODE_COUNT.single),
  ended: z.enum(['finished', 'time', 'stopped']),
});
export type ShapeCodeResult = z.infer<typeof ShapeCodeResult>;

const shapeCodeWith = (it: Pick<ShapeCodeItem, 'codes' | 'hidden'>, code: string) =>
  it.codes.map((c, i) => (i === it.hidden ? code : c));

export type ShapeCodeMark = 'right' | 'wrong' | 'blank';

export function shapeCodeMark(
  it: Pick<ShapeCodeItem, 'input' | 'codes' | 'hidden' | 'output' | 'options' | 'given'>,
): ShapeCodeMark {
  if (it.given === null) return 'blank';
  const pick = it.options[it.given];
  if (pick === undefined) return 'wrong';
  return sameRow(shapeCodeRun(shapeCodeWith(it, pick), it.input), it.output) ? 'right' : 'wrong';
}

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
