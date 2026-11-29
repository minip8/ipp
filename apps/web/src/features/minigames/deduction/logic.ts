/**
 * Hidden figure, in the browser: the hidden figures (from the run's seed), the run as a pure
 * reducer, a solver that always guesses a figure consistent with the feedback so far (the tests
 * and the browser test play with it), and what the review computes: how many figures were still
 * possible after each guess, and which guesses the feedback had already ruled out. Feedback and
 * points are the contract's (`deductionFeedback`, `deductionPoints`).
 */
import {
  DEDUCTION_ATTRIBUTES,
  DEDUCTION_MAX_GUESSES,
  DEDUCTION_VALUES,
  type DeductionAttribute,
  type DeductionResult,
  type DeductionRound,
  deductionFeedback,
  deductionIsRight,
  deductionRoundPoints,
  deductionRoundsOf,
  deductionScore,
  deductionSolved,
} from '@ipp/contracts';
import { COUNTDOWN_MS, countdownDigit } from '../shell/logic';
import { Rng } from '../shell/rng';

export type Figure = readonly number[];

/** Each attribute's name and its four values, in words (a colour is always named). */
export const ATTRIBUTE_INFO: Record<DeductionAttribute, { label: string; values: string[] }> = {
  shape: { label: 'Shape', values: ['Circle', 'Square', 'Triangle', 'Diamond'] },
  colour: { label: 'Colour', values: ['Blue', 'Green', 'Amber', 'Red'] },
  fill: { label: 'Fill', values: ['Solid', 'Striped', 'Dotted', 'Empty'] },
  count: { label: 'Count', values: ['One', 'Two', 'Three', 'Four'] },
  frame: { label: 'Frame', values: ['None', 'Round', 'Square', 'Double'] },
  mark: { label: 'Mark', values: ['Dot', 'Bar', 'Cross', 'Ring'] },
};

export const attributesOf = (n: number) => DEDUCTION_ATTRIBUTES.slice(0, n);

/** A figure in words: "Triangle, red, striped". */
export const describeFigure = (f: Figure) =>
  f
    .map((v, i) => {
      const a = DEDUCTION_ATTRIBUTES[i];
      const word = a ? (ATTRIBUTE_INFO[a].values[v] ?? '') : '';
      return i === 0 ? word : word.toLowerCase();
    })
    .join(', ');

/** The hidden figure of round `index`: a function of the seed and the index alone. */
export function hiddenAt(seed: number, index: number, attributes: number): number[] {
  const rng = new Rng((seed ^ Math.imul(index + 1, 0x9e3779b1)) >>> 0);
  return Array.from({ length: attributes }, () => rng.int(0, DEDUCTION_VALUES - 1));
}

const figuresCache = new Map<number, number[][]>();
/** Every figure of `n` attributes (4ⁿ of them, at most 4096). */
export function allFigures(n: number): number[][] {
  const cached = figuresCache.get(n);
  if (cached) return cached;
  const out: number[][] = [];
  for (let i = 0; i < DEDUCTION_VALUES ** n; i++) {
    const f: number[] = [];
    let x = i;
    for (let k = 0; k < n; k++) {
      f.push(x % DEDUCTION_VALUES);
      x = Math.floor(x / DEDUCTION_VALUES);
    }
    out.push(f.reverse());
  }
  figuresCache.set(n, out);
  return out;
}

export interface Scored {
  guess: Figure;
  feedback: number;
}

/** Whether `f` could be the hidden figure, given each guess's feedback. */
export const consistentWith = (f: Figure, history: readonly Scored[]) =>
  history.every((h) => deductionFeedback(h.guess, f) === h.feedback);

export const possibleFigures = (n: number, history: readonly Scored[]) =>
  allFigures(n).filter((f) => consistentWith(f, history));

export const scoredGuesses = (guesses: readonly Figure[], hidden: Figure): Scored[] =>
  guesses.map((guess) => ({ guess, feedback: deductionFeedback(guess, hidden) }));

/** How many candidates the solver tries as the next guess (spread through the possibles). */
const SOLVER_TRIES = 40;

/**
 * Figures as small integers for the solver: two bits per attribute, the first attribute highest,
 * so a figure's code is its index in `allFigures`.
 */
export const figureCode = (f: Figure) => f.reduce((code, v) => code * DEDUCTION_VALUES + v, 0);

export const figureOfCode = (code: number, n: number): number[] => {
  const out = new Array<number>(n);
  for (let k = n - 1; k >= 0; k--) {
    out[k] = code & 3;
    code >>= 2;
  }
  return out;
};

/** Set bits of every 12-bit number. */
const POPCOUNT = (() => {
  const t = new Uint8Array(1 << 12);
  for (let i = 1; i < t.length; i++) t[i] = (t[i >> 1] ?? 0) + (i & 1);
  return t;
})();
/** The low bit of each attribute's pair, for `n` attributes. */
const lowBits = (n: number) => 0x555 & ((1 << (2 * n)) - 1);

/** `deductionFeedback` of two codes: the attributes whose pairs of bits are equal. */
export const codeFeedback = (a: number, b: number, n: number) => {
  const x = a ^ b;
  return n - (POPCOUNT[(x | (x >> 1)) & lowBits(n)] ?? 0);
};

/**
 * A guess that is always consistent with the feedback so far: the first is all first values;
 * after that, among a spread of the figures still possible, the one whose worst feedback leaves
 * the fewest. Over every hidden figure of up to six attributes it finds the figure within 11.
 */
export function solverGuess(n: number, history: readonly Scored[]): number[] {
  if (history.length === 0) return Array.from({ length: n }, () => 0);
  const guesses = history.map((h) => figureCode(h.guess));
  const total = DEDUCTION_VALUES ** n;
  const possible = new Int16Array(total);
  let len = 0;
  for (let c = 0; c < total; c++) {
    let ok = true;
    for (let j = 0; j < guesses.length; j++)
      if (codeFeedback(guesses[j] ?? 0, c, n) !== history[j]?.feedback) {
        ok = false;
        break;
      }
    if (ok) possible[len++] = c;
  }
  if (len <= 2) return figureOfCode(possible[0] ?? 0, n);
  const step = Math.max(1, Math.floor(len / SOLVER_TRIES));
  const counts = new Int32Array(n + 1);
  let best = possible[0] ?? 0;
  let bestWorst = Number.POSITIVE_INFINITY;
  for (let i = 0; i < len; i += step) {
    const g = possible[i] ?? 0;
    counts.fill(0);
    let worst = 0;
    for (let j = 0; j < len; j++) {
      const k = codeFeedback(g, possible[j] ?? 0, n);
      const c = (counts[k] ?? 0) + 1;
      counts[k] = c;
      if (c > worst) worst = c;
    }
    if (worst < bestWorst) {
      bestWorst = worst;
      best = g;
    }
  }
  return figureOfCode(best, n);
}

// ---------------------------------------------------------------- the run

export type Phase = 'countdown' | 'guessing' | 'between' | 'over';

export interface RunState {
  mode: string;
  seed: number;
  phase: Phase;
  phaseAt: number;
  /** The countdown's digit. */
  frame: number;
  /** Attributes per round, the mode's. */
  plan: readonly number[];
  /** The round being played (or just finished, between rounds). */
  index: number;
  hidden: number[];
  guesses: number[][];
  /** The figure being built: a value per attribute of the round. */
  choice: number[];
  /** The attribute the keyboard is on. */
  cursor: number;
  /** Rounds finished (solved, or out of guesses). */
  rounds: DeductionRound[];
}

export type RunAction =
  | { type: 'tick'; now: number }
  | { type: 'choose'; attribute: number; value: number }
  | { type: 'move'; by: number }
  | { type: 'cycle'; by: number }
  | { type: 'guess' }
  | { type: 'next' }
  | { type: 'stop' };

function startRound(s: RunState, index: number, now: number): RunState {
  const n = s.plan[index] ?? 0;
  return {
    ...s,
    phase: 'guessing',
    phaseAt: now,
    index,
    hidden: hiddenAt(s.seed, index, n),
    guesses: [],
    choice: Array.from({ length: n }, () => 0),
    cursor: 0,
  };
}

export const initRun = (mode: string, seed: number, now: number): RunState => ({
  mode,
  seed,
  phase: 'countdown',
  phaseAt: now,
  frame: 3,
  plan: deductionRoundsOf(mode),
  index: 0,
  hidden: [],
  guesses: [],
  choice: [],
  cursor: 0,
  rounds: [],
});

const wrap = (v: number, n: number) => ((v % n) + n) % n;

export function runReducer(s: RunState, a: RunAction): RunState {
  if (s.phase === 'over') return s;
  switch (a.type) {
    case 'tick': {
      if (s.phase !== 'countdown') return s;
      const digit = countdownDigit(a.now - s.phaseAt);
      if (digit === null) return startRound(s, 0, s.phaseAt + COUNTDOWN_MS);
      return digit === s.frame ? s : { ...s, frame: digit };
    }
    case 'choose': {
      if (s.phase !== 'guessing') return s;
      if (a.attribute < 0 || a.attribute >= s.choice.length) return s;
      if (a.value < 0 || a.value >= DEDUCTION_VALUES) return s;
      if (s.choice[a.attribute] === a.value && s.cursor === a.attribute) return s;
      const choice = [...s.choice];
      choice[a.attribute] = a.value;
      return { ...s, choice, cursor: a.attribute };
    }
    case 'move': {
      if (s.phase !== 'guessing') return s;
      const cursor = Math.max(0, Math.min(s.choice.length - 1, s.cursor + a.by));
      return cursor === s.cursor ? s : { ...s, cursor };
    }
    case 'cycle': {
      if (s.phase !== 'guessing') return s;
      const choice = [...s.choice];
      choice[s.cursor] = wrap((choice[s.cursor] ?? 0) + a.by, DEDUCTION_VALUES);
      return { ...s, choice };
    }
    case 'guess': {
      if (s.phase !== 'guessing') return s;
      const guesses = [...s.guesses, [...s.choice]];
      const done = deductionIsRight(s.choice, s.hidden) || guesses.length >= DEDUCTION_MAX_GUESSES;
      if (!done) return { ...s, guesses };
      return {
        ...s,
        phase: 'between',
        guesses,
        rounds: [...s.rounds, { attributes: s.hidden.length, hidden: s.hidden, guesses }],
      };
    }
    case 'next':
      if (s.phase !== 'between') return s;
      return s.index + 1 < s.plan.length
        ? startRound(s, s.index + 1, s.phaseAt)
        : { ...s, phase: 'over' };
    case 'stop':
      return { ...s, phase: 'over' };
  }
}

/** The rounds so far, the one being played included once it has a guess. */
export function roundsOf(s: RunState): DeductionRound[] {
  if (s.phase === 'guessing' && s.guesses.length > 0)
    return [...s.rounds, { attributes: s.hidden.length, hidden: s.hidden, guesses: s.guesses }];
  if (s.phase === 'over' && s.rounds.length === s.index && s.guesses.length > 0)
    return [...s.rounds, { attributes: s.hidden.length, hidden: s.hidden, guesses: s.guesses }];
  return s.rounds;
}

/** What the run reports: null when it was stopped before the first guess. */
export function resultOf(s: RunState): DeductionResult | null {
  const rounds = roundsOf(s);
  return rounds.length > 0 ? { rounds } : null;
}

/** The running score: finished rounds only (an unfinished one scores nothing yet). */
export const scoreOf = (s: RunState) => deductionScore({ rounds: s.rounds });

/** The earlier guess of this round equal to the figure being built, or -1. */
export const alreadyGuessed = (s: RunState) =>
  s.guesses.findIndex((g) => g.every((v, i) => v === s.choice[i]));

export const lastFeedback = (s: RunState) => {
  const last = s.guesses.at(-1);
  return last ? deductionFeedback(last, s.hidden) : null;
};

/** The round just finished, between rounds. */
export const finishedRound = (s: RunState) =>
  s.phase === 'between' ? (s.rounds.at(-1) ?? null) : null;

export const roundLine = (r: DeductionRound) => {
  const points = deductionRoundPoints(r);
  return deductionSolved(r)
    ? `Found in ${r.guesses.length} ${r.guesses.length === 1 ? 'guess' : 'guesses'}, ${points} ${points === 1 ? 'point' : 'points'}`
    : `Not found in ${DEDUCTION_MAX_GUESSES} guesses, 0 points`;
};

// ---------------------------------------------------------------- the review

export interface GuessReview {
  guess: Figure;
  feedback: number;
  /** Figures still consistent with every feedback up to and including this one. */
  possible: number;
  /** The feedback before it had already ruled this guess out. */
  ruledOut: boolean;
  /** Attributes changed from the guess before (null for the first). */
  changed: number | null;
}

export interface RoundReview {
  attributes: number;
  hidden: Figure;
  solved: boolean;
  points: number;
  guesses: GuessReview[];
}

export function reviewRound(r: DeductionRound): RoundReview {
  const history: Scored[] = [];
  let possible = allFigures(r.attributes);
  const guesses = r.guesses.map((guess, i) => {
    const ruledOut = !consistentWith(guess, history);
    const feedback = deductionFeedback(guess, r.hidden);
    history.push({ guess, feedback });
    possible = possible.filter((f) => deductionFeedback(guess, f) === feedback);
    const prev = r.guesses[i - 1];
    const changed = prev ? guess.filter((v, k) => v !== prev[k]).length : null;
    return { guess, feedback, possible: possible.length, ruledOut, changed };
  });
  return {
    attributes: r.attributes,
    hidden: r.hidden,
    solved: deductionSolved(r),
    points: deductionRoundPoints(r),
    guesses,
  };
}

export interface RunReview {
  score: number;
  solved: number;
  guesses: number;
  rounds: RoundReview[];
  ruledOut: number;
  zeros: number;
  advice: string[];
}

export function reviewRun(result: DeductionResult): RunReview {
  const rounds = result.rounds.map(reviewRound);
  const all = rounds.flatMap((r) => r.guesses);
  const ruledOut = all.filter((g) => g.ruledOut).length;
  const zeros = all.filter((g) => g.feedback === 0).length;
  // Opening moves: the second and third guesses of each round, against the one before. A guess
  // after 0 right has to change every attribute, so it is not counted.
  const openings = rounds.flatMap((r) =>
    r.guesses
      .slice(1, 3)
      .filter((_, i) => (r.guesses[i]?.feedback ?? 0) > 0)
      .map((g) => (g.changed ?? 0) > r.attributes / 2),
  );
  const jumps = openings.filter(Boolean).length;
  const later = all.length - rounds.length;
  const advice: string[] = [];
  if (ruledOut >= 2 && ruledOut >= later * 0.2)
    advice.push(
      `${ruledOut} of your guesses could not have been right: the feedback before them had already ruled them out. Before each guess, check it against every earlier one: it should match each in exactly as many attributes as that guess scored.`,
    );
  if (openings.length >= 2 && jumps >= openings.length / 2)
    advice.push(
      'Your early guesses often changed most of the figure at once, so a change in the count could not say which attribute caused it. Change one attribute at a time to read the difference, or pick guesses that split the remaining figures into even groups.',
    );
  advice.push(
    zeros > 0
      ? `A guess with 0 right is worth a lot: it rules out its value in every attribute at once. You had ${zeros} of them; the figures still possible after them show how much each cut.`
      : 'A guess with 0 right is very informative: it rules out its value in every attribute at once, so a figure made of values you suspect are wrong is a good probe.',
  );
  if (advice.length === 1 && rounds.every((r) => r.solved))
    advice.unshift(
      'Every guess was consistent with the feedback so far. To save more guesses, prefer the consistent figure whose possible feedbacks split what remains most evenly.',
    );
  return {
    score: deductionScore(result),
    solved: rounds.filter((r) => r.solved).length,
    guesses: all.length,
    rounds,
    ruledOut,
    zeros,
    advice,
  };
}
