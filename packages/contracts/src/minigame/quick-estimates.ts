import { z } from 'zod';
import { defineMinigame, MINIGAME_GRACE_MS } from './spec';

export const QUICK_ESTIMATES_ITEM_MS = 60_000;
export const QUICK_ESTIMATES_MARK_MS = 2000;
export const QUICK_ESTIMATES_TEXT_MAX = 160;
export const QUICK_ESTIMATES_SHORTCUT_MAX = 160;
export const QUICK_ESTIMATES_VALUE_MAX = 1e16;
export const QUICK_ESTIMATES_ANSWER_MAX = 1e18;
export const QUICK_ESTIMATES_MAX_POINTS = 10;

export const QUICK_ESTIMATES_KINDS = [
  'arithmetic',
  'shortcut',
  'powers',
  'series',
  'rates',
  'counting',
] as const;
export type QuickEstimatesKind = (typeof QUICK_ESTIMATES_KINDS)[number];

export type QuickEstimatesRule = 'estimate' | 'exact';

export const QUICK_ESTIMATES_FAMILIES = {
  product: { kind: 'arithmetic', rule: 'estimate' },
  quotient: { kind: 'arithmetic', rule: 'estimate' },
  percent: { kind: 'arithmetic', rule: 'estimate' },
  'difference-of-squares': { kind: 'shortcut', rule: 'exact' },
  'square-near-base': { kind: 'shortcut', rule: 'exact' },
  'times-quarter': { kind: 'shortcut', rule: 'exact' },
  'times-near-hundred': { kind: 'shortcut', rule: 'exact' },
  'square-root': { kind: 'powers', rule: 'estimate' },
  'cube-root': { kind: 'powers', rule: 'estimate' },
  power: { kind: 'powers', rule: 'estimate' },
  compound: { kind: 'powers', rule: 'estimate' },
  factorial: { kind: 'powers', rule: 'estimate' },
  'arithmetic-series': { kind: 'series', rule: 'estimate' },
  'sum-of-squares': { kind: 'series', rule: 'estimate' },
  'geometric-series': { kind: 'series', rule: 'estimate' },
  harmonic: { kind: 'series', rule: 'estimate' },
  drip: { kind: 'rates', rule: 'estimate' },
  heartbeats: { kind: 'rates', rule: 'estimate' },
  reading: { kind: 'rates', rule: 'estimate' },
  folding: { kind: 'rates', rule: 'estimate' },
  'time-units': { kind: 'rates', rule: 'estimate' },
  energy: { kind: 'rates', rule: 'estimate' },
  travel: { kind: 'rates', rule: 'estimate' },
  'primes-below': { kind: 'counting', rule: 'exact' },
  divisors: { kind: 'counting', rule: 'exact' },
  'trailing-zeros': { kind: 'counting', rule: 'exact' },
  'multiples-of-either': { kind: 'counting', rule: 'exact' },
  'digits-of-power': { kind: 'counting', rule: 'exact' },
  coprime: { kind: 'counting', rule: 'exact' },
} as const satisfies Record<string, { kind: QuickEstimatesKind; rule: QuickEstimatesRule }>;
export type QuickEstimatesFamily = keyof typeof QUICK_ESTIMATES_FAMILIES;
export const QUICK_ESTIMATES_FAMILY_IDS = Object.keys(QUICK_ESTIMATES_FAMILIES) as [
  QuickEstimatesFamily,
  ...QuickEstimatesFamily[],
];

export const quickEstimatesKindOf = (f: QuickEstimatesFamily): QuickEstimatesKind =>
  QUICK_ESTIMATES_FAMILIES[f].kind;
export const quickEstimatesRuleOf = (f: QuickEstimatesFamily): QuickEstimatesRule =>
  QUICK_ESTIMATES_FAMILIES[f].rule;

/**
 * The modes: how many items, and how many of each kind a full run has (at least one of every
 * kind always, never one kind more than its share).
 */
const QUICK_ESTIMATES_MODES = {
  standard: { items: 17, minPerKind: 2, maxPerKind: 4 },
  short: { items: 9, minPerKind: 1, maxPerKind: 2 },
} as const;
type QuickEstimatesMode = keyof typeof QUICK_ESTIMATES_MODES;
const QUICK_ESTIMATES_MAX_ITEMS = 17;

export const quickEstimatesMode = (mode: string) =>
  QUICK_ESTIMATES_MODES[mode as QuickEstimatesMode] ?? QUICK_ESTIMATES_MODES.standard;

const quickEstimatesDoublingsOff = (truth: number, answer: number) =>
  Math.abs(Math.log2(answer / truth));

export function quickEstimatesPoints(
  rule: QuickEstimatesRule,
  truth: number,
  answer: number,
): number {
  if (rule === 'exact') {
    const d = Math.abs(answer - truth);
    return d === 0 ? QUICK_ESTIMATES_MAX_POINTS : d <= 1 ? 5 : 0;
  }
  if (!(answer > 0) || !(truth > 0)) return 0;
  const lost = Math.round(10 * quickEstimatesDoublingsOff(truth, answer));
  return Math.max(0, QUICK_ESTIMATES_MAX_POINTS - lost);
}

const QuickEstimatesAnswer = z.discriminatedUnion('outcome', [
  z.object({
    outcome: z.literal('answered'),
    value: z.number().min(0).max(QUICK_ESTIMATES_ANSWER_MAX),
  }),
  z.object({ outcome: z.literal('skipped') }),
  z.object({ outcome: z.literal('timeout') }),
]);

export const QuickEstimatesItem = z.object({
  family: z.enum(QUICK_ESTIMATES_FAMILY_IDS),
  text: z.string().min(1).max(QUICK_ESTIMATES_TEXT_MAX),
  truth: z.number().positive().max(QUICK_ESTIMATES_VALUE_MAX),
  shortcut: z.string().min(1).max(QUICK_ESTIMATES_SHORTCUT_MAX).nullable(),
  answer: QuickEstimatesAnswer,
  ms: z.int().min(0).max(QUICK_ESTIMATES_ITEM_MS),
});
export type QuickEstimatesItem = z.infer<typeof QuickEstimatesItem>;

export const QuickEstimatesResult = z.object({
  items: z.array(QuickEstimatesItem).min(1).max(QUICK_ESTIMATES_MAX_ITEMS),
});
export type QuickEstimatesResult = z.infer<typeof QuickEstimatesResult>;

export const quickEstimatesItemPoints = (e: QuickEstimatesItem) =>
  e.answer.outcome === 'answered'
    ? quickEstimatesPoints(quickEstimatesRuleOf(e.family), e.truth, e.answer.value)
    : 0;

export const quickEstimatesScore = (r: QuickEstimatesResult) =>
  r.items.reduce((sum, e) => sum + quickEstimatesItemPoints(e), 0);

export function quickEstimatesMixProblems(
  families: readonly QuickEstimatesFamily[],
  mode: string,
): string[] {
  const m = quickEstimatesMode(mode);
  const problems: string[] = [];
  const seen = new Set<QuickEstimatesFamily>();
  families.forEach((f, i) => {
    if (seen.has(f)) problems.push(`item ${i + 1} repeats the ${f} family`);
    seen.add(f);
    const prev = families[i - 1];
    if (prev !== undefined && quickEstimatesKindOf(prev) === quickEstimatesKindOf(f))
      problems.push(`item ${i + 1} is another ${quickEstimatesKindOf(f)} item`);
  });
  for (const k of QUICK_ESTIMATES_KINDS) {
    const n = families.filter((f) => quickEstimatesKindOf(f) === k).length;
    if (n > m.maxPerKind) problems.push(`too many ${k} items`);
    if (families.length === m.items && n < m.minPerKind) problems.push(`too few ${k} items`);
  }
  return problems;
}

export const quickEstimates = defineMinigame<QuickEstimatesResult>({
  id: 'quick-estimates',
  title: 'Quick estimates',
  blurb: 'One-minute number-sense items answered with a single number, scored by how close.',
  group: 'speed',
  modes: [
    {
      id: 'standard',
      label: '17 items',
      hint: 'Estimates, shortcuts, series, rates and counts, a minute each.',
    },
    {
      id: 'short',
      label: '9 items',
      hint: 'One of every kind and three more, a minute each.',
    },
  ],
  result: QuickEstimatesResult,
  check(result, mode, elapsedMs) {
    const m = quickEstimatesMode(mode);
    const problems: string[] = [];
    if (result.items.length > m.items)
      problems.push(`${result.items.length} items, the mode has ${m.items}`);
    const texts = new Set<string>();
    result.items.forEach((e, i) => {
      if (texts.has(e.text)) problems.push(`item ${i + 1} is asked twice`);
      texts.add(e.text);
      if (quickEstimatesRuleOf(e.family) === 'exact' && !Number.isInteger(e.truth))
        problems.push(`item ${i + 1} has an exact answer that is not a whole number`);
      if (e.answer.outcome === 'timeout' && e.ms !== QUICK_ESTIMATES_ITEM_MS)
        problems.push(`item ${i + 1} ran out of time before its minute`);
    });
    problems.push(
      ...quickEstimatesMixProblems(
        result.items.map((e) => e.family),
        mode,
      ),
    );
    const played = result.items.reduce((sum, e) => sum + e.ms, 0);
    if (played > elapsedMs + MINIGAME_GRACE_MS)
      problems.push('more time on the items than the run lasted');
    return problems.slice(0, 5);
  },
  score: (r) => quickEstimatesScore(r),
  scoreUnit: 'points',
  maxElapsedMs: (mode) =>
    3000 +
    quickEstimatesMode(mode).items * (QUICK_ESTIMATES_ITEM_MS + QUICK_ESTIMATES_MARK_MS) +
    60_000,
});
