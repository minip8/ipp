/**
 * Code compare, in the browser: each round's reference and candidates (from the run's seed and
 * the round's index), the run as a pure reducer driven by the clock and the picks, and what the
 * review shows. The windows, the code lengths, the lookalikes and the score are the contract's,
 * so what this plays is what the API accepts.
 */
import {
  CODE_COMPARE_ALPHABET,
  CODE_COMPARE_CHOICES,
  CODE_COMPARE_GAP_MS,
  CODE_COMPARE_LOOKALIKES,
  CODE_COMPARE_MUTATIONS,
  CODE_COMPARE_ROUNDS,
  type CodeCompareMutation,
  type CodeCompareResult,
  type CodeCompareRound,
  codeCompareGroups,
  codeCompareIsLookalike,
  codeCompareLength,
  codeCompareScore,
  codeCompareTally,
  codeCompareWindowMs,
} from '@ipp/contracts';
import { COUNTDOWN_MS, countdownDigit } from '../shell/logic';
import { Rng } from '../shell/rng';

/** How finely the window's bar moves (a tick within the same step changes nothing). */
export const BAR_STEP_MS = 50;

export interface CodeRound {
  reference: string;
  /** Four distinct codes, exactly one of them the reference. */
  candidates: string[];
  /** The mutation of each candidate, null for the one that matches. */
  kinds: (CodeCompareMutation | null)[];
  /** Where the matching candidate is. */
  answer: number;
}

const ALPHABET = [...CODE_COMPARE_ALPHABET];

const hasLookalike = (c: string) => (CODE_COMPARE_LOOKALIKES[c]?.length ?? 0) > 0;

/** A code of `length` characters with at least two that have lookalikes. */
function codeOf(rng: Rng, length: number): string {
  for (;;) {
    let code = '';
    for (let i = 0; i < length; i++) code += rng.pick(ALPHABET);
    if ([...code].filter(hasLookalike).length >= 2) return code;
  }
}

const swap = (s: string, i: number, j: number) => {
  const c = [...s];
  [c[i], c[j]] = [c[j] as string, c[i] as string];
  return c.join('');
};
const put = (s: string, i: number, ch: string) => s.slice(0, i) + ch + s.slice(i + 1);

/** One mutation of `kind` of `code`, or null when the draw gives back the code itself. */
function mutate(rng: Rng, code: string, kind: CodeCompareMutation): string | null {
  const n = code.length;
  if (kind === 'adjacent-swap') {
    const i = rng.int(0, n - 2);
    return code[i] === code[i + 1] ? null : swap(code, i, i + 1);
  }
  if (kind === 'gap-swap') {
    const d = rng.int(2, 3);
    const i = rng.int(0, n - 1 - d);
    return code[i] === code[i + d] ? null : swap(code, i, i + d);
  }
  if (kind === 'lookalike') {
    const at = [...code].flatMap((c, i) => (hasLookalike(c) ? [i] : []));
    const i = rng.pick(at);
    return put(code, i, rng.pick(CODE_COMPARE_LOOKALIKES[code[i] as string] ?? []));
  }
  const i = rng.int(0, n - 1);
  const was = code[i] as string;
  const others = ALPHABET.filter((c) => c !== was && !codeCompareIsLookalike(c, was));
  return put(code, i, rng.pick(others));
}

/** How often each mutation is drawn for a wrong candidate. */
const KIND_WEIGHTS: readonly (readonly [CodeCompareMutation, number])[] = [
  ['adjacent-swap', 3],
  ['lookalike', 3],
  ['replace', 2],
  ['gap-swap', 2],
];

/** The `index`-th round of a run: a function of the seed and the index alone. */
export function roundAt(seed: number, index: number): CodeRound {
  const rng = new Rng((seed ^ Math.imul(index + 1, 0x9e3779b1)) >>> 0);
  const reference = codeOf(rng, codeCompareLength(index));
  const wrongs: { code: string; kind: CodeCompareMutation }[] = [];
  while (wrongs.length < CODE_COMPARE_CHOICES - 1) {
    const kind = rng.weighted(KIND_WEIGHTS);
    const code = mutate(rng, reference, kind);
    if (code && code !== reference && !wrongs.some((w) => w.code === code))
      wrongs.push({ code, kind });
  }
  const answer = rng.int(0, CODE_COMPARE_CHOICES - 1);
  const all: { code: string; kind: CodeCompareMutation | null }[] = [...wrongs];
  all.splice(answer, 0, { code: reference, kind: null });
  return {
    reference,
    candidates: all.map((c) => c.code),
    kinds: all.map((c) => c.kind),
    answer,
  };
}

/** A code cut into its reading groups. */
export function grouped(code: string): string[] {
  const out: string[] = [];
  let at = 0;
  for (const g of codeCompareGroups(code.length)) {
    out.push(code.slice(at, at + g));
    at += g;
  }
  return out;
}

export type Phase = 'countdown' | 'round' | 'blank' | 'over';

export interface RunState {
  mode: string;
  seed: number;
  phase: Phase;
  /** When the phase began (`performance.now()`). */
  phaseAt: number;
  /** The countdown's digit, or the window's steps gone in a round (`BAR_STEP_MS` each). */
  frame: number;
  /** The round being played (the one just played, in the blank). */
  index: number;
  round: CodeRound | null;
  rounds: CodeCompareRound[];
}

export type RunAction =
  | { type: 'tick'; now: number }
  | { type: 'pick'; choice: number; now: number }
  | { type: 'stop' };

export const initRun = (mode: string, seed: number, now: number): RunState => ({
  mode,
  seed,
  phase: 'countdown',
  phaseAt: now,
  frame: 3,
  index: 0,
  round: null,
  rounds: [],
});

export const windowOf = (s: RunState) => codeCompareWindowMs(s.mode, s.index);

/** What is left of the round's window, 0 to 1 (full outside a round). */
export const windowLeft = (s: RunState) =>
  s.phase === 'round' ? Math.max(0, 1 - (s.frame * BAR_STEP_MS) / windowOf(s)) : 1;

const start = (s: RunState, index: number, at: number): RunState => ({
  ...s,
  phase: 'round',
  phaseAt: at,
  frame: 0,
  index,
  round: roundAt(s.seed, index),
});

/** The round is over: recorded, then the blank (or the end, after the last). */
function close(s: RunState, entry: CodeCompareRound, at: number): RunState {
  const rounds = [...s.rounds, entry];
  return {
    ...s,
    phase: rounds.length >= CODE_COMPARE_ROUNDS ? 'over' : 'blank',
    phaseAt: at,
    frame: 0,
    rounds,
  };
}

function tick(s: RunState, now: number): RunState {
  const t = now - s.phaseAt;
  if (s.phase === 'countdown') {
    const digit = countdownDigit(t);
    if (digit === null) return start(s, 0, s.phaseAt + COUNTDOWN_MS);
    return digit === s.frame ? s : { ...s, frame: digit };
  }
  if (s.phase === 'round') {
    const window = windowOf(s);
    if (t >= window) return close(s, { outcome: 'timeout', ms: window }, s.phaseAt + window);
    const frame = Math.floor(t / BAR_STEP_MS);
    return frame === s.frame ? s : { ...s, frame };
  }
  if (s.phase === 'blank' && t >= CODE_COMPARE_GAP_MS)
    return start(s, s.index + 1, s.phaseAt + CODE_COMPARE_GAP_MS);
  return s;
}

export function runReducer(s: RunState, a: RunAction): RunState {
  if (s.phase === 'over') return s;
  switch (a.type) {
    case 'tick':
      return tick(s, a.now);
    case 'pick': {
      if (s.phase !== 'round' || !s.round) return s;
      if (!Number.isInteger(a.choice) || a.choice < 0 || a.choice >= CODE_COMPARE_CHOICES) return s;
      // A pick that arrives after the window closed is the timeout the next tick would have seen.
      if (a.now - s.phaseAt >= windowOf(s)) return tick(s, a.now);
      const ms = Math.max(0, Math.round(a.now - s.phaseAt));
      const kind = s.round.kinds[a.choice];
      return close(s, kind ? { outcome: 'wrong', ms, kind } : { outcome: 'right', ms }, a.now);
    }
    case 'stop':
      return { ...s, phase: 'over' };
  }
}

/** What the run reports: null when it was stopped before a round was played. */
export const resultOf = (s: RunState): CodeCompareResult | null =>
  s.rounds.length > 0 ? { rounds: s.rounds } : null;

export const scoreOf = (s: RunState) =>
  s.rounds.length ? codeCompareScore({ rounds: s.rounds }) : 0;

export const lastRound = (s: RunState) => s.rounds.at(-1) ?? null;

// ---------------------------------------------------------------- the review

export const KIND_INFO: Record<
  CodeCompareMutation,
  { label: string; description: string; example: [string, string] }
> = {
  'adjacent-swap': {
    label: 'Neighbours swapped',
    description: 'Two characters side by side change places.',
    example: ['7KM4', '7MK4'],
  },
  lookalike: {
    label: 'Lookalike',
    description: 'A character becomes one that looks like it: O for 0, I for 1, S for 5.',
    example: ['K0P3', 'KOP3'],
  },
  replace: {
    label: 'Changed character',
    description: 'One character becomes another that looks nothing like it.',
    example: ['H3XW', 'H3KW'],
  },
  'gap-swap': {
    label: 'Swapped across a gap',
    description: 'Two characters two or three places apart change places.',
    example: ['4M7K', '7M4K'],
  },
};

export interface HalfStats {
  played: number;
  right: number;
  /** Right picks of the rounds played, 0 to 1 (null when none were). */
  accuracy: number | null;
}

export interface RunSummary {
  right: number;
  wrong: number;
  timeout: number;
  score: number;
  /** Mean response time of the picks (right or wrong), null when none was made. */
  meanMs: number | null;
  /** Wrong picks per mutation, in the contract's order. */
  fooledBy: { kind: CodeCompareMutation; count: number }[];
  firstHalf: HalfStats;
  secondHalf: HalfStats;
  advice: string[];
}

const half = (rounds: readonly CodeCompareRound[]): HalfStats => {
  const right = rounds.filter((r) => r.outcome === 'right').length;
  return { played: rounds.length, right, accuracy: rounds.length ? right / rounds.length : null };
};

export function summarize(r: CodeCompareResult): RunSummary {
  const t = codeCompareTally(r.rounds);
  const picks = r.rounds.filter((x) => x.outcome !== 'timeout');
  const fooledBy = CODE_COMPARE_MUTATIONS.map((kind) => ({
    kind,
    count: r.rounds.filter((x) => x.kind === kind).length,
  }));
  const cut = CODE_COMPARE_ROUNDS / 2;
  const s: RunSummary = {
    ...t,
    score: codeCompareScore(r),
    meanMs: picks.length ? Math.round(picks.reduce((a, x) => a + x.ms, 0) / picks.length) : null,
    fooledBy,
    firstHalf: half(r.rounds.slice(0, cut)),
    secondHalf: half(r.rounds.slice(cut)),
    advice: [],
  };
  s.advice = adviceFor(s);
  return s;
}

function adviceFor(s: RunSummary): string[] {
  const out: string[] = [];
  const lookalikes = s.fooledBy.find((f) => f.kind === 'lookalike')?.count ?? 0;
  const swaps = s.fooledBy
    .filter((f) => f.kind === 'adjacent-swap' || f.kind === 'gap-swap')
    .reduce((a, f) => a + f.count, 0);
  if (s.timeout >= 3 && s.timeout >= s.wrong)
    out.push(
      'Most of what you lost was to the clock. Commit as soon as one candidate is left standing: you do not need to read it again. A round that passes costs nothing and a wrong pick costs a point, so a blind guess among four loses half a point on average and is worse than letting it pass; a pick between the last two breaks even, and once three are ruled out it is a sure point.',
    );
  if (lookalikes >= 2 && lookalikes * 2 >= s.wrong)
    out.push(
      'Lookalikes caught you most. Check the characters that have a twin first (O and 0, I and 1, S and 5, B and 8, Z and 2, G and 6): most rounds hide one there, and it rules a candidate out at a glance.',
    );
  else if (swaps >= 2 && swaps * 2 >= s.wrong)
    out.push(
      'Swapped characters caught you most: every character is there, only in the wrong place. Read each group as a short word in order, not as a set of characters.',
    );
  if (s.firstHalf.accuracy !== null && s.secondHalf.accuracy !== null)
    if (s.secondHalf.accuracy < s.firstHalf.accuracy - 0.15)
      out.push(
        'Accuracy fell as the window shrank and the codes grew. Keep the same method when time is short: drop the candidates that differ in the first group, then compare the rest.',
      );
  out.push(
    'Compare in chunks of three or four characters, group against group, rather than letter by letter: hold the reference group in mind and drop each candidate whose group does not match.',
  );
  return out;
}

export const percent = (x: number | null) => (x === null ? '–' : `${Math.round(x * 100)}%`);
