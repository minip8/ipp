import type { ProblemContent } from '@ipp/contracts';

/** A problem as shipped with the extension: everything but the reference solutions. */
export type BundledProblem = Omit<ProblemContent, 'referenceSolutions'> & {
  referenceSolutions: Record<string, never>;
};

export function withoutSolutions(problem: ProblemContent): BundledProblem {
  return { ...problem, referenceSolutions: {} };
}
