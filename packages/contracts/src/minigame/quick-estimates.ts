/**
 * Quick estimates: one-minute number-sense items (awkward products and quotients, roots and
 * powers, compound growth, sums of series, rates worked out from stated inputs, small counts from
 * number theory), each answered with a single number and scored by how close it is. Estimation
 * items score by the ratio of the answer to the truth, so a third too high costs the same however
 * large the number; the items with an exact answer (a count, a product with a shortcut) score
 * only when exact or off by one. The items are generated in the browser from families whose true
 * value is computed exactly in code (apps/web/src/features/minigames/quick-estimates); a run
 * reports each item's family, text and true value with the answer given, and the score is
 * computed here from those.
 */
import { z } from 'zod';
import { defineMinigame, MINIGAME_GRACE_MS } from './spec';

/** Each item's clock. */
export const QUICK_ESTIMATES_ITEM_MS = 60_000;
/** How long the mark of an answer (the true value, how far off, the points) shows. */
export const QUICK_ESTIMATES_MARK_MS = 2000;
/** The longest an item's text, and its shortcut line, may be. */
export const QUICK_ESTIMATES_TEXT_MAX = 160;
export const QUICK_ESTIMATES_SHORTCUT_MAX = 160;
/** No true value is larger than this; no answer is taken above the second. */
export const QUICK_ESTIMATES_VALUE_MAX = 1e16;
export const QUICK_ESTIMATES_ANSWER_MAX = 1e18;
/** What one item is worth at most. */
export const QUICK_ESTIMATES_MAX_POINTS = 10;

/** What an item exercises: the review's groups and the rule of the mix. */
export const QUICK_ESTIMATES_KINDS = [
  'arithmetic',
  'shortcut',
  'powers',
  'series',
  'rates',
  'counting',
] as const;
export type QuickEstimatesKind = (typeof QUICK_ESTIMATES_KINDS)[number];

/**
 * How an item is marked. `estimate`: by the ratio of the answer to the truth. `exact`: the
 * answer is a whole number worked out exactly, and only exact or off by one scores.
 */
export type QuickEstimatesRule = 'estimate' | 'exact';

/** Every family of item, with its kind and rule. A run asks each family once at most. */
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
export const QUICK_ESTIMATES_MODES = {
  standard: { items: 17, minPerKind: 2, maxPerKind: 4 },
  short: { items: 9, minPerKind: 1, maxPerKind: 2 },
} as const;
export type QuickEstimatesMode = keyof typeof QUICK_ESTIMATES_MODES;
/** The longest run of any mode, in items. */
export const QUICK_ESTIMATES_MAX_ITEMS = 17;

/** The mode's settings; the first mode's for an unknown id. */
export const quickEstimatesMode = (mode: string) =>
  QUICK_ESTIMATES_MODES[mode as QuickEstimatesMode] ?? QUICK_ESTIMATES_MODES.standard;

/** How far off an estimate is: the size of the ratio of answer to truth, in doublings. */
export const quickEstimatesDoublingsOff = (truth: number, answer: number) =>
  Math.abs(Math.log2(answer / truth));

/**
 * What an answer scores. An estimate loses a point for every tenth of a doubling it is off
 * (about 7%), either way: within about 3.5% scores 10, 10% off 9, a third off 6, half or double
 * nothing. An exact item scores 10 when exact, 5 when off by one, else nothing.
 */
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

export const QuickEstimatesAnswer = z.discriminatedUnion('outcome', [
  z.object({
    outcome: z.literal('answered'),
    value: z.number().min(0).max(QUICK_ESTIMATES_ANSWER_MAX),
  }),
  z.object({ outcome: z.literal('skipped') }),
  /** The item's minute ran out; whatever was typed was not submitted. */
  z.object({ outcome: z.literal('timeout') }),
]);
export type QuickEstimatesAnswer = z.infer<typeof QuickEstimatesAnswer>;

export const QuickEstimatesItem = z.object({
  family: z.enum(QUICK_ESTIMATES_FAMILY_IDS),
  text: z.string().min(1).max(QUICK_ESTIMATES_TEXT_MAX),
  /** The true value, exact for a whole number, else to six significant figures. */
  truth: z.number().positive().max(QUICK_ESTIMATES_VALUE_MAX),
  /** A line on the quick way to the answer, for the review. */
  shortcut: z.string().min(1).max(QUICK_ESTIMATES_SHORTCUT_MAX).nullable(),
  answer: QuickEstimatesAnswer,
  /** Time from the item appearing to its answer, skip or end, ms. */
  ms: z.int().min(0).max(QUICK_ESTIMATES_ITEM_MS),
});
export type QuickEstimatesItem = z.infer<typeof QuickEstimatesItem>;

export const QuickEstimatesResult = z.object({
  items: z.array(QuickEstimatesItem).min(1).max(QUICK_ESTIMATES_MAX_ITEMS),
});
export type QuickEstimatesResult = z.infer<typeof QuickEstimatesResult>;

/** What one item scored. */
export const quickEstimatesItemPoints = (e: QuickEstimatesItem) =>
  e.answer.outcome === 'answered'
    ? quickEstimatesPoints(quickEstimatesRuleOf(e.family), e.truth, e.answer.value)
    : 0;

export const quickEstimatesScore = (r: QuickEstimatesResult) =>
  r.items.reduce((sum, e) => sum + quickEstimatesItemPoints(e), 0);

/**
 * Problems with the order of families: one asked twice, a kind twice running, a kind more often
 * than the mode allows, or (in a full run) less often.
 */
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
  // The countdown, then every item to its clock and its mark, with room to spare.
  maxElapsedMs: (mode) =>
    3000 +
    quickEstimatesMode(mode).items * (QUICK_ESTIMATES_ITEM_MS + QUICK_ESTIMATES_MARK_MS) +
    60_000,
});
