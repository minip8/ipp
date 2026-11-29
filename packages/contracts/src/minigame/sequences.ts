/**
 * Number sequences: a few terms of a pattern with one missing (usually the next, sometimes one
 * inside), found against the clock. `standard` is the multiple-choice test, free to move around
 * and marked only at the end; `sprint` has the missing term typed, one sequence after another.
 * Both mark +1 right, −1 wrong, 0 unanswered or skipped, and the score is right minus wrong.
 *
 * The sequences are generated in the browser (apps/web/src/features/minigames/sequences); a
 * result carries each sequence as shown, its right answer and what was given, so the score is
 * computed here by comparing the two.
 */
import { z } from 'zod';
import { defineMinigame } from './spec';

export const SEQUENCES_MODES = ['standard', 'sprint'] as const;
export type SequencesMode = (typeof SEQUENCES_MODES)[number];

/** Sequences in a test of each mode. */
export const SEQUENCES_COUNT: Record<SequencesMode, number> = { standard: 26, sprint: 24 };
/** The clock of each mode. */
export const SEQUENCES_CLOCK_MS: Record<SequencesMode, number> = {
  standard: 25 * 60_000,
  sprint: 12 * 60_000,
};
/** Options of a multiple-choice sequence. */
export const SEQUENCES_OPTIONS = 5;

const isMode = (mode: string): mode is SequencesMode =>
  (SEQUENCES_MODES as readonly string[]).includes(mode);
export const sequencesCount = (mode: string) => (isMode(mode) ? SEQUENCES_COUNT[mode] : 0);
export const sequencesClockMs = (mode: string) => (isMode(mode) ? SEQUENCES_CLOCK_MS[mode] : 0);

/** The kinds of pattern the game generates, each tagged on its sequences for the review. */
export const SEQUENCES_FAMILIES = [
  'arithmetic',
  'geometric',
  'quadratic',
  'geometric-differences',
  'alternating-ops',
  'interleaved',
  'fibonacci',
  'linear-recurrence',
  'tribonacci',
  'powers',
  'primes',
  'prime-differences',
  'power-plus',
  'alternating-signs',
  'index-rule',
  'fractions',
  'cycle-differences',
] as const;
export type SequencesFamily = (typeof SEQUENCES_FAMILIES)[number];

/** An answer or a term: a whole number, or a fraction `n/d` (written as shown, not reduced). */
const VALUE = /^-?\d{1,7}(?:\/[1-9]\d{0,6})?$/;
export const SequencesValue = z.string().regex(VALUE);

/** Parses a value (`-12`, `7/9`), or null when it is not one. */
export function sequencesParse(s: string): { n: number; d: number } | null {
  if (!VALUE.test(s)) return null;
  const [n, d = '1'] = s.split('/');
  return { n: Number(n), d: Number(d) };
}

/** Whether two values are the same number (`14/18` is `7/9`, `6/3` is `2`). */
export function sequencesSame(a: string, b: string): boolean {
  const x = sequencesParse(a);
  const y = sequencesParse(b);
  return x !== null && y !== null && x.n * y.d === y.n * x.d;
}

/** The terms as shown, `?` for the missing one: `2, 4, ?, 16, 32`. */
const TERMS = /^(?:-?\d{1,7}(?:\/\d{1,7})?|\?)(?:, (?:-?\d{1,7}(?:\/\d{1,7})?|\?))*$/;

export const SequencesItem = z.object({
  terms: z
    .string()
    .max(96)
    .regex(TERMS)
    .refine((t) => t.split(', ').filter((x) => x === '?').length === 1, 'one term is missing')
    .refine((t) => {
      const n = t.split(', ').length;
      return n >= 6 && n <= 9;
    }, 'five to eight terms are shown'),
  /** The right value of the missing term. */
  answer: SequencesValue,
  /** What was chosen or typed; null when the sequence was left or skipped. */
  given: SequencesValue.nullable(),
  /** The choices, in the order shown (multiple choice only). */
  options: z.array(SequencesValue).length(SEQUENCES_OPTIONS).optional(),
  family: z.enum(SEQUENCES_FAMILIES),
  /** The rule in words, for the review. */
  rule: z.string().min(3).max(120),
  /** Time spent on this sequence, in milliseconds. */
  ms: z.int().min(0).max(SEQUENCES_CLOCK_MS.standard),
});
export type SequencesItem = z.infer<typeof SequencesItem>;

export const SequencesResult = z.object({
  /** One per sequence of the test, in order: all of them unless the run was stopped. */
  items: z.array(SequencesItem).min(1).max(SEQUENCES_COUNT.standard),
  /** By Finish (or the last answer), by the clock, or by Stop. */
  ended: z.enum(['finished', 'time', 'stopped']),
});
export type SequencesResult = z.infer<typeof SequencesResult>;

export type SequencesMark = 'right' | 'wrong' | 'blank';
export const sequencesMark = (item: Pick<SequencesItem, 'answer' | 'given'>): SequencesMark =>
  item.given === null ? 'blank' : sequencesSame(item.given, item.answer) ? 'right' : 'wrong';

/** Right minus wrong. */
export function sequencesScore(r: Pick<SequencesResult, 'items'>): number {
  let s = 0;
  for (const it of r.items) {
    const m = sequencesMark(it);
    if (m === 'right') s++;
    else if (m === 'wrong') s--;
  }
  return s;
}

export const sequences = defineMinigame<SequencesResult>({
  id: 'sequences',
  title: 'Number sequences',
  blurb: 'Find the term a pattern leads to, against the clock. A wrong answer costs a point.',
  group: 'speed',
  modes: [
    {
      id: 'standard',
      label: '26 in 25 minutes',
      hint: 'Five choices each, move freely between them, marked at the end.',
    },
    {
      id: 'sprint',
      label: '24 in 12 minutes, typed',
      hint: 'Type the missing term, one after another, no going back.',
    },
  ],
  result: SequencesResult,
  check(result, mode) {
    const problems: string[] = [];
    if (!isMode(mode)) return [`no mode ${mode}`];
    const count = SEQUENCES_COUNT[mode];
    const n = result.items.length;
    const complete =
      result.ended === 'finished' || (mode === 'standard' && result.ended === 'time');
    if (n > count) problems.push(`${n} sequences, more than the ${count} of a test`);
    else if (complete && n !== count)
      problems.push(`a whole test has ${count} sequences, not ${n}`);
    const spent = result.items.reduce((s, it) => s + it.ms, 0);
    if (spent > SEQUENCES_CLOCK_MS[mode] + 5_000) problems.push('more time spent than the clock');
    result.items.forEach((it, i) => {
      if (mode === 'sprint') {
        if (it.options) problems.push(`sequence ${i + 1} has choices in a typed test`);
        return;
      }
      const opts = it.options;
      if (!opts) {
        problems.push(`sequence ${i + 1} has no choices`);
        return;
      }
      const values = opts.map((o) => sequencesParse(o) as { n: number; d: number });
      const right = opts.filter((o) => sequencesSame(o, it.answer)).length;
      if (right !== 1) problems.push(`sequence ${i + 1} does not have one right choice`);
      for (let k = 1; k < values.length; k++) {
        const a = values[k - 1] as { n: number; d: number };
        const b = values[k] as { n: number; d: number };
        if (a.n * b.d >= b.n * a.d) {
          problems.push(`sequence ${i + 1}: the choices are not distinct and in order`);
          break;
        }
      }
      if (it.given !== null && !opts.includes(it.given))
        problems.push(`sequence ${i + 1}: the answer is not one of the choices`);
    });
    return problems.slice(0, 5);
  },
  score: (r) => sequencesScore(r),
  scoreUnit: 'points',
  maxElapsedMs: (mode) => sequencesClockMs(mode) + 3_000,
});
