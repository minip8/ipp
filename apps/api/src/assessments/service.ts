/**
 * Mock assessments (@ipp/contracts `assessment.ts`): solo pads that share an `assessment_id`. There
 * is no parent row, so nothing can disagree with the pads: they start in one transaction with one
 * start and one length, neither of which can be changed on a solo pad.
 */
import { randomUUID } from 'node:crypto';
import {
  ASSESSMENTS_SHOWN,
  type Assessment,
  type AssessmentProblem,
  type AssessmentSummary,
  type CreateAssessmentRequest,
  type PadAssessment,
  reportedInAssessment,
} from '@ipp/contracts';
import { pads, padUpdates, problems, runs } from '@ipp/db';
import { and, arrayContains, asc, desc, eq, inArray, isNotNull, min, sql } from '@ipp/db/orm';
import type { SessionUser } from '../auth';
import type { Ctx } from '../context';
import { conflict, notFound } from '../http/errors';
import { isId } from '../interviews/service';
import { insertPad, padCreateLimit } from '../pads/create';
import { endPad, type PadRow } from '../pads/service';
import { problemProgress } from '../problems/progress';
import { type Activity, assessmentTimes, drawProblems } from './logic';

const DIFFICULTY_ORDER = { easy: 0, medium: 1, hard: 2 };

interface AssessmentPad {
  pad: PadRow;
  title: string;
  difficulty: AssessmentProblem['difficulty'];
}

/** The pads of the user's assessments, each assessment's in the order its problems are shown. */
async function padsOf(ctx: Ctx, userId: string, ids: string[]): Promise<AssessmentPad[]> {
  if (ids.length === 0) return [];
  const rows = await ctx.db
    .select({ pad: pads, title: problems.title, difficulty: problems.difficulty })
    .from(pads)
    .innerJoin(problems, eq(problems.slug, pads.problemSlug))
    .where(and(inArray(pads.assessmentId, ids), eq(pads.ownerId, userId)))
    .orderBy(asc(problems.title));
  return rows.sort((a, b) => DIFFICULTY_ORDER[a.difficulty] - DIFFICULTY_ORDER[b.difficulty]);
}

const deadlineOf = (pad: PadRow) =>
  new Date(pad.startedAt.getTime() + (pad.durationMin ?? 0) * 60_000);

async function summaryOf(ctx: Ctx, id: string, rows: AssessmentPad[]): Promise<AssessmentSummary> {
  const first = rows[0]?.pad;
  if (!first) throw notFound('Assessment');
  const padIds = rows.map((r) => r.pad.id);
  const deadline = deadlineOf(first);
  const [ran, edited] = await Promise.all([
    ctx.db
      .select({
        padId: runs.padId,
        solvedAt: sql<string | null>`min(${runs.createdAt}) filter (
          where ${runs.mode} = 'submit' and ${runs.verdict} = 'accepted')`,
      })
      .from(runs)
      .where(and(inArray(runs.padId, padIds), eq(runs.userId, first.ownerId)))
      .groupBy(runs.padId),
    ctx.db
      .select({ padId: padUpdates.padId })
      .from(padUpdates)
      // The first update is the starting code, written when the pad is first opened.
      .where(and(inArray(padUpdates.padId, padIds), sql`${padUpdates.seq} > 1`))
      .groupBy(padUpdates.padId),
  ]);
  const solvedAt = new Map(ran.map((r) => [r.padId, r.solvedAt]));
  const touched = new Set([...ran, ...edited].map((r) => r.padId));
  const outcome = (padId: string): AssessmentProblem['outcome'] => {
    const at = solvedAt.get(padId);
    if (at) return new Date(at) <= deadline ? 'solved' : 'late';
    return touched.has(padId) ? 'attempted' : 'untouched';
  };
  return {
    id,
    status: rows.some((r) => r.pad.status === 'active') ? 'active' : 'ended',
    startedAt: first.startedAt.toISOString(),
    deadline: deadline.toISOString(),
    durationMin: first.durationMin ?? 0,
    problems: rows.map(({ pad, title, difficulty }) => ({
      padId: pad.id,
      slug: pad.problemSlug ?? '',
      title,
      difficulty,
      status: pad.status,
      outcome: outcome(pad.id),
    })),
  };
}

/** 404 for someone else's, so ids cannot be probed. */
async function ownPads(ctx: Ctx, userId: string, id: string): Promise<AssessmentPad[]> {
  const rows = isId(id) ? await padsOf(ctx, userId, [id]) : [];
  if (rows.length === 0) throw notFound('Assessment');
  return rows;
}

export async function assessmentOf(ctx: Ctx, userId: string, id: string): Promise<Assessment> {
  const rows = await ownPads(ctx, userId, id);
  const summary = await summaryOf(ctx, id, rows);
  const padIds = rows.map((r) => r.pad.id);
  const [updates, ran] = await Promise.all([
    ctx.db
      .select({ padId: padUpdates.padId, at: padUpdates.at, seq: padUpdates.seq })
      .from(padUpdates)
      .where(inArray(padUpdates.padId, padIds)),
    ctx.db
      .select({ padId: runs.padId, at: runs.createdAt })
      .from(runs)
      .where(inArray(runs.padId, padIds)),
  ]);
  const activity: Activity[] = [
    ...updates.map((u) => ({ padId: u.padId, at: u.at, opened: u.seq === 1 })),
    ...ran.map((r) => ({ ...r, opened: false })),
  ];
  const spent = assessmentTimes(activity, new Date(summary.startedAt), new Date(summary.deadline));
  return {
    ...summary,
    problems: summary.problems.map((p) => ({ ...p, spentSec: spent.get(p.padId) ?? 0 })),
  };
}

export async function assessmentsOf(ctx: Ctx, userId: string): Promise<AssessmentSummary[]> {
  const recent = await ctx.db
    .select({ id: pads.assessmentId, startedAt: min(pads.startedAt) })
    .from(pads)
    .where(and(eq(pads.ownerId, userId), isNotNull(pads.assessmentId)))
    .groupBy(pads.assessmentId)
    .orderBy(desc(min(pads.startedAt)))
    .limit(ASSESSMENTS_SHOWN);
  const ids = recent.flatMap((r) => (r.id ? [r.id] : []));
  const rows = await padsOf(ctx, userId, ids);
  return Promise.all(
    ids.flatMap((id) => {
      const own = rows.filter((r) => r.pad.assessmentId === id);
      return own.length > 0 ? [summaryOf(ctx, id, own)] : [];
    }),
  );
}

export async function createAssessment(
  ctx: Ctx,
  user: SessionUser,
  body: CreateAssessmentRequest,
): Promise<Assessment> {
  // Each problem is a pad, and counts as one.
  for (const _ of body.difficulties) await padCreateLimit(ctx, user.id);
  const [all, progress] = await Promise.all([
    ctx.db
      .select()
      .from(problems)
      .where(and(eq(problems.active, true), arrayContains(problems.languages, [body.language]))),
    problemProgress(ctx, user.id),
  ]);
  const drawn = drawProblems(
    body.reportedOnly ? all.filter(reportedInAssessment) : all,
    body.difficulties,
    new Set(progress.filter((p) => p.status === 'solved').map((p) => p.slug)),
  );
  if (!drawn)
    throw conflict(
      'assessment_unavailable',
      'There are not enough problems of those difficulties. Change one, or draw from all problems.',
    );
  const id = randomUUID();
  const startedAt = new Date();
  await ctx.db.transaction(async (tx) => {
    for (const p of drawn)
      await insertPad(tx, {
        ownerId: user.id,
        title: p.title,
        kind: 'practice',
        problemSlug: p.slug,
        language: body.language,
        startedAt,
        durationMin: body.durationMin,
        interviewer: { enabled: false, style: 'neutral', proactivity: 'normal', voice: false },
        assessmentId: id,
      });
  });
  return assessmentOf(ctx, user.id, id);
}

export async function endAssessment(ctx: Ctx, userId: string, id: string): Promise<Assessment> {
  for (const { pad } of await ownPads(ctx, userId, id))
    if (pad.status === 'active') await endPad(ctx, pad.id);
  return assessmentOf(ctx, userId, id);
}

export async function padAssessmentOf(
  ctx: Ctx,
  pad: Pick<PadRow, 'assessmentId' | 'ownerId'>,
  viewerId: string,
): Promise<PadAssessment | null> {
  if (pad.assessmentId === null || pad.ownerId !== viewerId) return null;
  const rows = await padsOf(ctx, viewerId, [pad.assessmentId]);
  return {
    id: pad.assessmentId,
    problems: rows.map((r) => ({ padId: r.pad.id, title: r.title, status: r.pad.status })),
  };
}
