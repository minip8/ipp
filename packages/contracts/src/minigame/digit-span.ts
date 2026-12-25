import { z } from 'zod';
import { defineMinigame, MINIGAME_UNTIMED_MS } from './spec';

export const DIGIT_SPAN_START = 3;
export const DIGIT_SPAN_MAX = 12;
const DIGIT_SPAN_TRIES = 2;

/** What the digits shown must be typed back as. */
export function digitSpanExpected(shown: string, mode: string): string {
  if (mode === 'reverse') return [...shown].reverse().join('');
  if (mode === 'sorted') return [...shown].sort().join('');
  return shown;
}

const Digits = (max: number) => z.string().regex(new RegExp(`^\\d{0,${max}}$`));

export const DigitSpanTrial = z.object({
  shown: Digits(DIGIT_SPAN_MAX).min(DIGIT_SPAN_START),
  typed: Digits(DIGIT_SPAN_MAX + 4),
});
export type DigitSpanTrial = z.infer<typeof DigitSpanTrial>;

export const DigitSpanResult = z.object({
  trials: z
    .array(DigitSpanTrial)
    .min(1)
    .max((DIGIT_SPAN_MAX - DIGIT_SPAN_START + 1) * DIGIT_SPAN_TRIES),
});
export type DigitSpanResult = z.infer<typeof DigitSpanResult>;

export const digitSpanCorrect = (t: DigitSpanTrial, mode: string) =>
  t.typed === digitSpanExpected(t.shown, mode);

export const digitSpanOf = (r: DigitSpanResult, mode: string) =>
  r.trials.reduce(
    (best, t) => (digitSpanCorrect(t, mode) ? Math.max(best, t.shown.length) : best),
    0,
  );

export function digitSpanNextLength(
  trials: readonly DigitSpanTrial[],
  mode: string,
): number | null {
  const last = trials.at(-1);
  if (!last) return DIGIT_SPAN_START;
  const length = last.shown.length;
  if (digitSpanCorrect(last, mode)) return length < DIGIT_SPAN_MAX ? length + 1 : null;
  const misses = trials.filter((t) => t.shown.length === length).length;
  return misses < DIGIT_SPAN_TRIES ? length : null;
}

export const digitSpan = defineMinigame<DigitSpanResult>({
  id: 'digit-span',
  title: 'Digit span',
  blurb: 'Digits flash one at a time. Type them back as shown, reversed or sorted.',
  group: 'memory',
  modes: [
    { id: 'forward', label: 'Forward', hint: 'Type the digits in the order they appeared.' },
    { id: 'reverse', label: 'Reverse', hint: 'Type them last to first.' },
    { id: 'sorted', label: 'Sorted', hint: 'Type them from lowest to highest.' },
  ],
  result: DigitSpanResult,
  check(result, mode) {
    // The trials must be the staircase's: each at the length the ones before it lead to.
    const problems: string[] = [];
    result.trials.forEach((t, i) => {
      const expected = digitSpanNextLength(result.trials.slice(0, i), mode);
      if (expected === null) problems.push(`trial ${i + 1} comes after the run ended`);
      else if (t.shown.length !== expected)
        problems.push(`trial ${i + 1} has ${t.shown.length} digits, not ${expected}`);
    });
    return problems.slice(0, 3);
  },
  score: digitSpanOf,
  scoreUnit: 'digits',
  maxElapsedMs: () => MINIGAME_UNTIMED_MS,
});
