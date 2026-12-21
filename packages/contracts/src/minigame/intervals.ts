import { z } from 'zod';
import { defineMinigame } from './spec';

export const INTERVALS_QUESTIONS = 15;
export const INTERVALS_QUESTION_MS = 45_000;
export const INTERVALS_MARK_MS = 1500;
export const INTERVALS_TEXT_MAX = 160;
export const INTERVALS_VALUE_MAX = 1e12;

export const INTERVALS_KINDS = ['probability', 'expectation', 'numeric', 'dots'] as const;
export type IntervalsKind = (typeof INTERVALS_KINDS)[number];

export const intervalsKindsFor = (mode: string): readonly IntervalsKind[] =>
  mode === 'probability' ? ['probability', 'expectation'] : INTERVALS_KINDS;

export const INTERVALS_MAX_RUN = 2;
export const INTERVALS_MIN_PER_KIND = 3;

export const INTERVALS_TIERS: readonly (readonly [maxWidth: number, points: number])[] = [
  [0.1, 10],
  [0.25, 8],
  [0.5, 6],
  [1, 4],
  [2, 2],
  [Number.POSITIVE_INFINITY, 1],
];

const WIDTH_EPSILON = 1e-9;

export const intervalsRelativeWidth = (truth: number, lo: number, hi: number) =>
  (hi - lo) / Math.abs(truth);

const intervalsContains = (truth: number, lo: number, hi: number) => lo <= truth && truth <= hi;

export function intervalsPoints(truth: number, lo: number, hi: number): number {
  if (!intervalsContains(truth, lo, hi) || truth === 0) return 0;
  const w = intervalsRelativeWidth(truth, lo, hi);
  for (const [max, points] of INTERVALS_TIERS) if (w <= max + WIDTH_EPSILON) return points;
  return 1;
}

const Value = z.number().min(0).max(INTERVALS_VALUE_MAX);

const IntervalsOutcome = z.discriminatedUnion('outcome', [
  z.object({ outcome: z.literal('answered'), lo: Value, hi: Value }),
  z.object({ outcome: z.literal('skipped') }),
  z.object({ outcome: z.literal('timeout') }),
]);

export const IntervalsEntry = z.object({
  kind: z.enum(INTERVALS_KINDS),
  text: z.string().min(1).max(INTERVALS_TEXT_MAX),
  truth: z.number().positive().max(INTERVALS_VALUE_MAX),
  unit: z.enum(['number', 'percent']),
  decimals: z.int().min(0).max(4),
  answer: IntervalsOutcome,
});
export type IntervalsEntry = z.infer<typeof IntervalsEntry>;

export const IntervalsResult = z.object({
  questions: z.array(IntervalsEntry).min(1).max(INTERVALS_QUESTIONS),
});
export type IntervalsResult = z.infer<typeof IntervalsResult>;

export const intervalsEntryPoints = (e: IntervalsEntry) =>
  e.answer.outcome === 'answered' ? intervalsPoints(e.truth, e.answer.lo, e.answer.hi) : 0;

export const intervalsScore = (r: IntervalsResult) =>
  r.questions.reduce((sum, e) => sum + intervalsEntryPoints(e), 0);

export function intervalsMixProblems(kinds: readonly IntervalsKind[], mode: string): string[] {
  const allowed = intervalsKindsFor(mode);
  const problems: string[] = [];
  let run = 0;
  kinds.forEach((k, i) => {
    if (!allowed.includes(k)) problems.push(`question ${i + 1} is a ${k} question`);
    run = i > 0 && kinds[i - 1] === k ? run + 1 : 1;
    if (run === INTERVALS_MAX_RUN + 1) problems.push(`question ${i + 1} is a ${k} question again`);
  });
  if (mode !== 'probability' && kinds.length === INTERVALS_QUESTIONS)
    for (const k of allowed)
      if (kinds.filter((x) => x === k).length < INTERVALS_MIN_PER_KIND)
        problems.push(`too few ${k} questions`);
  return problems;
}

export const intervals = defineMinigame<IntervalsResult>({
  id: 'intervals',
  title: 'Interval estimation',
  blurb:
    'Give a low and a high bound for awkward quantities. Tight intervals score, misses do not.',
  group: 'judgement',
  modes: [
    {
      id: 'mixed',
      label: 'Mixed',
      hint: 'Probabilities, expected values, quick arithmetic and dots to count.',
    },
    {
      id: 'probability',
      label: 'Probability only',
      hint: 'Chances and expected values on dice, coins and cards.',
    },
  ],
  result: IntervalsResult,
  check(result, mode) {
    const problems: string[] = [];
    result.questions.forEach((e, i) => {
      if (e.answer.outcome === 'answered' && e.answer.lo > e.answer.hi)
        problems.push(`question ${i + 1} has its low bound above its high`);
      if (e.unit === 'percent' && e.truth > 100)
        problems.push(`question ${i + 1} is a percentage over 100`);
    });
    problems.push(
      ...intervalsMixProblems(
        result.questions.map((e) => e.kind),
        mode,
      ),
    );
    return problems.slice(0, 5);
  },
  score: (r) => intervalsScore(r),
  scoreUnit: 'points',
  maxElapsedMs: () =>
    3000 + INTERVALS_QUESTIONS * (INTERVALS_QUESTION_MS + INTERVALS_MARK_MS) + 60_000,
});
