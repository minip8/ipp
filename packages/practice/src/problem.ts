import type { EditorProblem, ProblemContent } from '@ipp/contracts';

/** A problem as the interviewer and the runner take it, without the reference solutions. */
export type BundledProblem = Omit<ProblemContent, 'referenceSolutions'> & {
  referenceSolutions: Record<string, never>;
};

export function withoutSolutions(problem: ProblemContent | EditorProblem): BundledProblem {
  return { ...problem, referenceSolutions: {} };
}
