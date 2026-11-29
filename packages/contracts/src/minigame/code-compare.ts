/**
 * Code compare: a reference code is shown with four candidates under it, one identical and three
 * a single mutation away (two neighbours swapped, a lookalike, another character, two characters
 * a little apart swapped). Pick the identical one before the round's window closes; the window
 * shrinks from round to round. +1 right, −1 wrong, 0 when the window closes.
 */
import { z } from 'zod';
import { defineMinigame } from './spec';

export const CODE_COMPARE_ROUNDS = 30;
/** Candidates in each round. */
export const CODE_COMPARE_CHOICES = 4;
/** The blank between two rounds. */
export const CODE_COMPARE_GAP_MS = 300;
/** The 3-2-1 every run opens with (the shell's). */
const COUNTDOWN_MS = 3000;

export const CODE_COMPARE_MODES = ['standard', 'pressure'] as const;
export type CodeCompareMode = (typeof CODE_COMPARE_MODES)[number];

/** The window of the first and the last round, per mode, in milliseconds. */
export const CODE_COMPARE_WINDOWS: Record<CodeCompareMode, { first: number; last: number }> = {
  standard: { first: 6000, last: 3000 },
  pressure: { first: 4000, last: 1500 },
};

const windowsOf = (mode: string) =>
  CODE_COMPARE_WINDOWS[mode as CodeCompareMode] ?? CODE_COMPARE_WINDOWS.standard;

/** How long the `index`-th round (from 0) is open, in whole milliseconds: even steps down. */
export function codeCompareWindowMs(mode: string, index: number): number {
  const { first, last } = windowsOf(mode);
  const i = Math.max(0, Math.min(CODE_COMPARE_ROUNDS - 1, index));
  return Math.round(first + ((last - first) * i) / (CODE_COMPARE_ROUNDS - 1));
}

/** The length of the `index`-th round's code: 7 for ten rounds, 8 for ten, then 9 and 10. */
export function codeCompareLength(index: number): number {
  if (index < 10) return 7;
  if (index < 20) return 8;
  return index < 25 ? 9 : 10;
}

/** How a code of `length` is grouped for reading (the reference and the candidates alike). */
export function codeCompareGroups(length: number): number[] {
  if (length === 7) return [4, 3];
  if (length === 8) return [4, 4];
  if (length === 9) return [3, 3, 3];
  if (length === 10) return [4, 3, 3];
  return [length];
}

export const CODE_COMPARE_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

/** Characters easily read as each other, both ways round. */
const LOOKALIKE_PAIRS = [
  ['O', '0'],
  ['D', '0'],
  ['Q', 'O'],
  ['I', '1'],
  ['S', '5'],
  ['B', '8'],
  ['Z', '2'],
  ['G', '6'],
  ['A', '4'],
  ['T', '7'],
  ['U', 'V'],
  ['M', 'N'],
  ['E', 'F'],
  ['P', 'R'],
] as const;

/** Each character's lookalikes (absent: it has none). */
export const CODE_COMPARE_LOOKALIKES: Readonly<Record<string, readonly string[]>> = (() => {
  const out: Record<string, string[]> = {};
  for (const [a, b] of LOOKALIKE_PAIRS) {
    out[a] = [...(out[a] ?? []), b];
    out[b] = [...(out[b] ?? []), a];
  }
  return out;
})();

export const codeCompareIsLookalike = (a: string, b: string) =>
  CODE_COMPARE_LOOKALIKES[a]?.includes(b) ?? false;

/** How a wrong candidate differs from the reference. */
export const CODE_COMPARE_MUTATIONS = [
  'adjacent-swap',
  'lookalike',
  'replace',
  'gap-swap',
] as const;
export const CodeCompareMutation = z.enum(CODE_COMPARE_MUTATIONS);
export type CodeCompareMutation = z.infer<typeof CodeCompareMutation>;

export const CodeCompareRound = z.object({
  outcome: z.enum(['right', 'wrong', 'timeout']),
  /** From the round appearing to the pick; the whole window for a timeout. */
  ms: z.int().min(0).max(CODE_COMPARE_WINDOWS.standard.first),
  /** The mutation of the candidate picked, for a wrong pick only. */
  kind: CodeCompareMutation.optional(),
});
export type CodeCompareRound = z.infer<typeof CodeCompareRound>;

export const CodeCompareResult = z.object({
  rounds: z.array(CodeCompareRound).min(1).max(CODE_COMPARE_ROUNDS),
});
export type CodeCompareResult = z.infer<typeof CodeCompareResult>;

export interface CodeCompareTally {
  right: number;
  wrong: number;
  timeout: number;
}

export function codeCompareTally(rounds: readonly CodeCompareRound[]): CodeCompareTally {
  const t = { right: 0, wrong: 0, timeout: 0 };
  for (const r of rounds) t[r.outcome]++;
  return t;
}

/** Right picks less wrong ones. */
export function codeCompareScore(r: CodeCompareResult): number {
  const t = codeCompareTally(r.rounds);
  return t.right - t.wrong;
}

/** The longest a run of the mode can take: every window, the blanks between and the 3-2-1. */
function longest(mode: string): number {
  let total = COUNTDOWN_MS + (CODE_COMPARE_ROUNDS - 1) * CODE_COMPARE_GAP_MS;
  for (let i = 0; i < CODE_COMPARE_ROUNDS; i++) total += codeCompareWindowMs(mode, i);
  return total;
}

export const codeCompare = defineMinigame<CodeCompareResult>({
  id: 'code-compare',
  title: 'Code compare',
  blurb: 'Find the one code of four that matches the reference exactly, before the window closes.',
  group: 'attention',
  modes: [
    {
      id: 'standard',
      label: 'Standard',
      hint: 'Six seconds a round at first, three by the last.',
    },
    {
      id: 'pressure',
      label: 'Pressure',
      hint: 'Four seconds a round at first, one and a half by the last.',
    },
  ],
  result: CodeCompareResult,
  check(result, mode, elapsedMs) {
    const problems: string[] = [];
    let spent = 0;
    result.rounds.forEach((r, i) => {
      const window = codeCompareWindowMs(mode, i);
      if (r.ms > window) problems.push(`round ${i + 1} answered after its ${window} ms window`);
      if (r.outcome === 'timeout' && r.ms !== window)
        problems.push(`round ${i + 1} timed out before its window closed`);
      if ((r.outcome === 'wrong') !== (r.kind !== undefined))
        problems.push(`round ${i + 1} names a mutation only a wrong pick has`);
      spent += r.ms + (i > 0 ? CODE_COMPARE_GAP_MS : 0);
    });
    if (spent > elapsedMs) problems.push('the rounds take longer than the run lasted');
    return problems.slice(0, 3);
  },
  score: codeCompareScore,
  scoreUnit: 'points',
  maxElapsedMs: longest,
});
