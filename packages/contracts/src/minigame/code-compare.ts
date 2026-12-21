import { z } from 'zod';
import { defineMinigame } from './spec';

export const CODE_COMPARE_ROUNDS = 30;
export const CODE_COMPARE_CHOICES = 4;
export const CODE_COMPARE_GAP_MS = 300;
const COUNTDOWN_MS = 3000;

const CODE_COMPARE_MODES = ['standard', 'pressure'] as const;
export type CodeCompareMode = (typeof CODE_COMPARE_MODES)[number];

export const CODE_COMPARE_WINDOWS: Record<CodeCompareMode, { first: number; last: number }> = {
  standard: { first: 6000, last: 3000 },
  pressure: { first: 4000, last: 1500 },
};

const windowsOf = (mode: string) =>
  CODE_COMPARE_WINDOWS[mode as CodeCompareMode] ?? CODE_COMPARE_WINDOWS.standard;

export function codeCompareWindowMs(mode: string, index: number): number {
  const { first, last } = windowsOf(mode);
  const i = Math.max(0, Math.min(CODE_COMPARE_ROUNDS - 1, index));
  return Math.round(first + ((last - first) * i) / (CODE_COMPARE_ROUNDS - 1));
}

export function codeCompareLength(index: number): number {
  if (index < 10) return 7;
  if (index < 20) return 8;
  return index < 25 ? 9 : 10;
}

export function codeCompareGroups(length: number): number[] {
  if (length === 7) return [4, 3];
  if (length === 8) return [4, 4];
  if (length === 9) return [3, 3, 3];
  if (length === 10) return [4, 3, 3];
  return [length];
}

export const CODE_COMPARE_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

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
  ms: z.int().min(0).max(CODE_COMPARE_WINDOWS.standard.first),
  kind: CodeCompareMutation.optional(),
});
export type CodeCompareRound = z.infer<typeof CodeCompareRound>;

export const CodeCompareResult = z.object({
  rounds: z.array(CodeCompareRound).min(1).max(CODE_COMPARE_ROUNDS),
});
export type CodeCompareResult = z.infer<typeof CodeCompareResult>;

interface CodeCompareTally {
  right: number;
  wrong: number;
  timeout: number;
}

export function codeCompareTally(rounds: readonly CodeCompareRound[]): CodeCompareTally {
  const t = { right: 0, wrong: 0, timeout: 0 };
  for (const r of rounds) t[r.outcome]++;
  return t;
}

export function codeCompareScore(r: CodeCompareResult): number {
  const t = codeCompareTally(r.rounds);
  return t.right - t.wrong;
}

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
