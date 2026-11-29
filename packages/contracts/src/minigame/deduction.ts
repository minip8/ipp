/**
 * Hidden figure: a figure is hidden, described by a few attributes of four values each (shape,
 * colour, fill, count, frame, mark). Each guess is a whole figure, and the only feedback is how
 * many of its attributes are right, not which. Five rounds, the figure growing an attribute or
 * so each round; a round solved in fewer guesses earns more points.
 */
import { z } from 'zod';
import { defineMinigame } from './spec';

/** Every attribute a figure can have, in the order rounds take them up. */
export const DEDUCTION_ATTRIBUTES = ['shape', 'colour', 'fill', 'count', 'frame', 'mark'] as const;
export type DeductionAttribute = (typeof DEDUCTION_ATTRIBUTES)[number];
/** Values of each attribute (a figure is a value index, 0 to 3, per attribute). */
export const DEDUCTION_VALUES = 4;
export const DEDUCTION_MAX_GUESSES = 12;
export const DEDUCTION_MIN_ATTRIBUTES = 2;

/** How many attributes each round of a mode uses, round by round. */
export const DEDUCTION_MODE_ROUNDS: Record<string, readonly number[]> = {
  standard: [2, 3, 3, 4, 4],
  deep: [3, 4, 5, 5, 6],
};

export const deductionRoundsOf = (mode: string): readonly number[] =>
  DEDUCTION_MODE_ROUNDS[mode] ?? [];

const Figure = z
  .array(
    z
      .int()
      .min(0)
      .max(DEDUCTION_VALUES - 1),
  )
  .min(DEDUCTION_MIN_ATTRIBUTES)
  .max(DEDUCTION_ATTRIBUTES.length);
/** A figure: one value index per attribute of its round, in attribute order. */
export const DeductionFigure = Figure;
export type DeductionFigure = z.infer<typeof DeductionFigure>;

export const DeductionRound = z
  .object({
    /** How many attributes the round used (the first this many of `DEDUCTION_ATTRIBUTES`). */
    attributes: z.int().min(DEDUCTION_MIN_ATTRIBUTES).max(DEDUCTION_ATTRIBUTES.length),
    hidden: Figure,
    /** Every guess, in order. */
    guesses: z.array(Figure).min(1).max(DEDUCTION_MAX_GUESSES),
  })
  .refine(
    (r) => r.hidden.length === r.attributes && r.guesses.every((g) => g.length === r.attributes),
    { message: 'a figure has a value for each attribute of its round, no more' },
  );
export type DeductionRound = z.infer<typeof DeductionRound>;

export const DeductionResult = z.object({
  rounds: z.array(DeductionRound).min(1).max(5),
});
export type DeductionResult = z.infer<typeof DeductionResult>;

/** The feedback on a guess: how many of its attributes have the hidden figure's value. */
export function deductionFeedback(guess: readonly number[], hidden: readonly number[]): number {
  let n = 0;
  for (let i = 0; i < guess.length; i++) if (guess[i] === hidden[i]) n++;
  return n;
}

export const deductionIsRight = (guess: readonly number[], hidden: readonly number[]) =>
  guess.length === hidden.length && deductionFeedback(guess, hidden) === hidden.length;

/** A round is solved when its last guess is the hidden figure. */
export const deductionSolved = (r: Pick<DeductionRound, 'guesses' | 'hidden'>) => {
  const last = r.guesses.at(-1);
  return last !== undefined && deductionIsRight(last, r.hidden);
};

/** Points for a round of `attributes` solved in `guesses` guesses: more for fewer, at least 1. */
export const deductionPoints = (attributes: number, guesses: number) =>
  Math.max(1, 2 * attributes + 2 - guesses);

/** A round's points: 0 when it was not solved. */
export const deductionRoundPoints = (r: DeductionRound) =>
  deductionSolved(r) ? deductionPoints(r.attributes, r.guesses.length) : 0;

export const deductionScore = (r: DeductionResult) =>
  r.rounds.reduce((s, round) => s + deductionRoundPoints(round), 0);

export const deduction = defineMinigame<DeductionResult>({
  id: 'deduction',
  title: 'Hidden figure',
  blurb:
    'Find a hidden figure by guessing whole figures: you hear only how many attributes are right.',
  group: 'planning',
  modes: [
    {
      id: 'standard',
      label: 'Standard',
      hint: 'Five rounds of two to four attributes: shape, colour, fill, count.',
    },
    {
      id: 'deep',
      label: 'Deep',
      hint: 'Five rounds of three to six attributes, adding a frame and a corner mark.',
    },
  ],
  result: DeductionResult,
  check(result, mode) {
    const plan = deductionRoundsOf(mode);
    const problems: string[] = [];
    if (result.rounds.length > plan.length)
      problems.push(`${result.rounds.length} rounds, more than the mode's ${plan.length}`);
    result.rounds.forEach((r, i) => {
      const n = i + 1;
      if (plan[i] !== undefined && r.attributes !== plan[i])
        problems.push(`round ${n} has ${r.attributes} attributes, not ${plan[i]}`);
      const right = r.guesses.findIndex((g) => deductionIsRight(g, r.hidden));
      if (right !== -1 && right < r.guesses.length - 1)
        problems.push(`round ${n} has guesses after the figure was found`);
      const last = i === result.rounds.length - 1;
      if (!last && right === -1 && r.guesses.length < DEDUCTION_MAX_GUESSES)
        problems.push(`round ${n} ended unsolved before its ${DEDUCTION_MAX_GUESSES} guesses`);
    });
    return problems.slice(0, 3);
  },
  score: (result) => deductionScore(result),
  scoreUnit: 'points',
  // No clock: sixty guesses at most, with all the time anyone needs to think.
  maxElapsedMs: () => 60 * 60_000,
});
