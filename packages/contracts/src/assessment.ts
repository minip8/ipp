/**
 * A mock assessment: two or three problems drawn at random under one clock, with no interviewer.
 *
 *   POST /api/assessments           draw the problems and start the clock -> Assessment
 *   GET  /api/assessments           the user's, newest first              -> AssessmentSummary[]
 *   GET  /api/assessments/:id                                             -> Assessment
 *   POST /api/assessments/:id/end   end every pad of it still open        -> Assessment
 *
 * Each problem is an ordinary solo pad, all of them created at the start, so that the order and
 * when to move on are the user's choice. The assessment is only what its pads share: the owner,
 * the start and the length, both set by the server. It has ended when every pad has, and it is
 * gone when every pad is deleted. As with any pad, nothing ends by itself when the time is up;
 * what is solved after the deadline is marked as late instead.
 *
 * Accounts only, and only the owner.
 */
import { z } from 'zod';
import { Id, IsoDate, Language, Slug } from './common';
import { Difficulty, type ProblemSummary } from './problem';

export const ASSESSMENT_PROBLEMS_MIN = 2;
export const ASSESSMENT_PROBLEMS_MAX = 3;

export const CreateAssessmentRequest = z.object({
  /** One per problem, in the order they are listed. */
  difficulties: z.array(Difficulty).min(ASSESSMENT_PROBLEMS_MIN).max(ASSESSMENT_PROBLEMS_MAX),
  /** Draw only from the problems reported in online assessments. */
  reportedOnly: z.boolean().default(false),
  durationMin: z.int().min(15).max(180),
  language: Language,
});
export type CreateAssessmentRequest = z.infer<typeof CreateAssessmentRequest>;

/**
 *  solved     an accepted submission before the deadline
 *  late       the first accepted submission came after it
 *  attempted  something was written or run
 *  untouched  neither
 */
export const AssessmentOutcome = z.enum(['solved', 'late', 'attempted', 'untouched']);
export type AssessmentOutcome = z.infer<typeof AssessmentOutcome>;

export const AssessmentProblem = z.object({
  padId: Id,
  slug: Slug,
  title: z.string(),
  difficulty: Difficulty,
  status: z.enum(['active', 'ended']),
  outcome: AssessmentOutcome,
});
export type AssessmentProblem = z.infer<typeof AssessmentProblem>;

export const AssessmentSummary = z.object({
  id: Id,
  status: z.enum(['active', 'ended']),
  startedAt: IsoDate,
  deadline: IsoDate,
  durationMin: z.int(),
  problems: z.array(AssessmentProblem).min(1),
});
export type AssessmentSummary = z.infer<typeof AssessmentSummary>;

export const Assessment = AssessmentSummary.extend({
  problems: z
    .array(
      AssessmentProblem.extend({
        /** Of the time on the clock, worked out from the edits and runs (`assessmentTimes`). */
        spentSec: z.int().min(0),
      }),
    )
    .min(1),
});
export type Assessment = z.infer<typeof Assessment>;

/** What a pad says of the assessment it belongs to, to its owner only. */
export const PadAssessment = z.object({
  id: Id,
  problems: z.array(
    z.object({ padId: Id, title: z.string(), status: z.enum(['active', 'ended']) }),
  ),
});
export type PadAssessment = z.infer<typeof PadAssessment>;

export const reportedInAssessment = (p: Pick<ProblemSummary, 'companies'>): boolean =>
  p.companies.some((c) => c.round === 'oa' && c.match === 'reported');

/** How many mock assessments the list goes back. */
export const ASSESSMENTS_SHOWN = 20;
