/**
 * The Interviews tab's lists (@ipp/contracts `interview-history.ts`).
 *
 * All of the user's interviews are read, then filtered, counted and cut to a page here: what a
 * filter needs (the overall recommendation, which pads are solo) are rules of the contracts, and
 * a copy of them in SQL could give a count that does not match the rows.
 */
import {
  filterHistory,
  historyPage,
  historyRows,
  type InterviewHistoryPage,
  type InterviewHistoryQuery,
  type InterviewOverview,
  type InterviewStageView,
  Recommendation,
  ReportAssessment,
  type ReportScores,
  scoredPads,
  solvedCount,
  type Track,
} from '@ipp/contracts';
import { pads, reports } from '@ipp/db';
import { and, eq, inArray, isNotNull, or, sql } from '@ipp/db/orm';
import type { Ctx } from '../context';
import { padSummaries } from '../pads/list';
import { allInterviewsOf } from './service';

type Results = Map<string, NonNullable<InterviewStageView['result']>>;

/** Reports of the practice pads `userId` owns. A room's is its host's alone, so never here. */
async function ownResults(ctx: Ctx, userId: string): Promise<Results> {
  const rows = await ctx.db
    .select({
      padId: reports.padId,
      status: reports.status,
      recommendation: sql<unknown>`${reports.assessment}->'recommendation'`,
    })
    .from(reports)
    .innerJoin(pads, eq(pads.id, reports.padId))
    .where(and(eq(pads.ownerId, userId), eq(pads.kind, 'practice'), eq(pads.status, 'ended')));
  return new Map(
    rows.map((r) => {
      const recommendation = Recommendation.safeParse(r.recommendation);
      return [
        r.padId,
        { report: r.status, recommendation: recommendation.success ? recommendation.data : null },
      ];
    }),
  );
}

async function rowsOf(ctx: Ctx, userId: string, track: Track) {
  const [interviews, summaries, results] = await Promise.all([
    allInterviewsOf(ctx, userId, track),
    padSummaries(ctx, userId, {
      where: or(
        isNotNull(pads.interviewId),
        eq(pads.format, track === 'quant' ? 'quant' : 'coding'),
      ),
    }),
    ownResults(ctx, userId),
  ]);
  return {
    ...historyRows(track, interviews, summaries, (id) => results.get(id) ?? null),
    summaries,
  };
}

export async function interviewOverview(
  ctx: Ctx,
  userId: string,
  track: Track,
): Promise<InterviewOverview> {
  const { active, ended, summaries } = await rowsOf(ctx, userId, track);
  return { active, finished: ended.length, solved: solvedCount(ended, summaries) };
}

async function scoresOf(ctx: Ctx, of: Omit<ReportScores, 'scores'>[]): Promise<ReportScores[]> {
  if (of.length === 0) return [];
  const rows = await ctx.db
    .select({ padId: reports.padId, scores: sql<unknown>`${reports.assessment}->'scores'` })
    .from(reports)
    .where(
      inArray(
        reports.padId,
        of.map((x) => x.padId),
      ),
    );
  const byPad = new Map(rows.map((r) => [r.padId, r.scores]));
  return of.flatMap((x) => {
    const scores = ReportAssessment.shape.scores.safeParse(byPad.get(x.padId));
    if (!scores.success || scores.data.length === 0) return [];
    return [{ ...x, scores: scores.data.map(({ dimension, score }) => ({ dimension, score })) }];
  });
}

export async function interviewHistory(
  ctx: Ctx,
  userId: string,
  { track, cursor, ...filters }: InterviewHistoryQuery,
): Promise<InterviewHistoryPage> {
  const { ended } = await rowsOf(ctx, userId, track);
  const matching = filterHistory(ended, filters);
  return {
    ...historyPage(matching, cursor),
    total: matching.length,
    scores: cursor ? null : await scoresOf(ctx, scoredPads(ended)),
  };
}
