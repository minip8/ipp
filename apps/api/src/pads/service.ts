import {
  CLOCK_MAX_MIN,
  LANGUAGE_LABELS,
  type Language,
  type NextRoom,
  PAD_MEMBERS_MAX,
  type PadMember,
  type PadProblem,
  type Report,
} from '@ipp/contracts';
import {
  type Db,
  interviews,
  messages,
  type PadRole,
  padMembers,
  pads,
  problems,
  problemTests,
  reports,
  runs,
  timelineEvents,
  user,
} from '@ipp/db';
import { and, asc, count, desc, eq, inArray, ne, or, sql } from '@ipp/db/orm';
import type { Ctx } from '../context';
import { badRequest, conflict, HttpError, notFound } from '../http/errors';
import { isForeignKeyViolation } from '../pg';
import { finishRound } from '../quant/round';
import { padView, problemDetail, roleView } from '../views';
import { addedMinutes } from './clock';
import { newShareToken } from './create';
import { forProblemOfPad } from './problems-used';

export type PadRow = typeof pads.$inferSelect;
type ProblemRow = typeof problems.$inferSelect;

export async function padMembersOf(ctx: Ctx, padId: string): Promise<PadMember[]> {
  const rows = await ctx.db
    .select({
      userId: padMembers.userId,
      name: user.name,
      role: padMembers.role,
      guest: user.isAnonymous,
    })
    .from(padMembers)
    .innerJoin(user, eq(user.id, padMembers.userId))
    .where(eq(padMembers.padId, padId))
    .orderBy(asc(padMembers.joinedAt));
  return [...rows.filter((m) => m.role === 'owner'), ...rows.filter((m) => m.role !== 'owner')].map(
    (m) => ({ ...m, ...roleView(m.role) }),
  );
}

/** The problem as a member sees it (no server-only fields); null for a blank room. */
export async function publicProblem(ctx: Ctx, problem: ProblemRow | null) {
  if (!problem) return null;
  const tests = await ctx.db
    .select()
    .from(problemTests)
    .where(eq(problemTests.problemSlug, problem.slug));
  return problemDetail(problem, tests);
}

/** The pad if the user is a member. Non-members get 404 so pad ids cannot be probed. */
export async function padForMember(
  ctx: Ctx,
  padId: string,
  userId: string,
): Promise<{ pad: PadRow; role: PadRole }> {
  if (!/^[0-9a-f-]{36}$/i.test(padId)) throw notFound('Pad');
  const [row] = await ctx.db
    .select({ pad: pads, role: padMembers.role })
    .from(pads)
    .innerJoin(padMembers, and(eq(padMembers.padId, pads.id), eq(padMembers.userId, userId)))
    .where(eq(pads.id, padId));
  if (!row) throw notFound('Pad');
  return row;
}

/** As `padForMember`, for whatever changes the pad or its runs: a room's observer only watches. */
export async function padForParticipant(
  ctx: Ctx,
  padId: string,
  userId: string,
): Promise<{ pad: PadRow; role: PadRole }> {
  const found = await padForMember(ctx, padId, userId);
  if (found.role === 'observer') throw observerRefused();
  return found;
}

export const observerRefused = () =>
  new HttpError(403, 'observer', 'An observer can watch and chat, nothing else');

export function assertLanguageOffered(
  problem: { title: string; languages: Language[] },
  language: Language,
): void {
  if (problem.languages.includes(language)) return;
  const offered = problem.languages.map((l) => LANGUAGE_LABELS[l]).join(', ');
  throw badRequest(
    `${problem.title} can only be solved in ${offered}, not ${LANGUAGE_LABELS[language]}`,
    'language_unavailable',
  );
}

/** 409 `wrong_format`: what a coding pad has (code, runs, a language, a problem) and a quant pad does not. */
export const wrongFormat = (what: string) =>
  conflict('wrong_format', `A quant round has no ${what}`);

/**
 * Changes the pad language (any member, active pads only); timeline, broadcast, trigger.
 * Throws `language_unavailable` when the pad's problem does not offer the language, and
 * `wrong_format` for a quant pad.
 */
export async function changeLanguage(
  ctx: Ctx,
  padId: string,
  language: Language,
  by: string,
): Promise<PadRow | null> {
  const [pad] = await ctx.db.select({ format: pads.format }).from(pads).where(eq(pads.id, padId));
  if (pad?.format === 'quant') throw wrongFormat('language');
  const [problem] = await ctx.db
    .select({ title: problems.title, languages: problems.languages })
    .from(pads)
    .innerJoin(problems, eq(problems.slug, pads.problemSlug))
    .where(eq(pads.id, padId));
  if (problem) assertLanguageOffered(problem, language);
  const [row] = await ctx.db
    .update(pads)
    .set({ language })
    .where(and(eq(pads.id, padId), eq(pads.status, 'active'), sql`${pads.language} <> ${language}`))
    .returning();
  if (!row) return null;
  await ctx.db.insert(timelineEvents).values({ padId, event: { type: 'language', language } });
  ctx.rooms.broadcast(padId, { type: 'pad.updated', pad: padView(row, null), by });
  ctx.ai.trigger(padId, { type: 'language_changed', language });
  return row;
}

export async function computeStats(ctx: Ctx, pad: PadRow): Promise<Report['stats']> {
  const [runAgg] = await ctx.db
    .select({
      runs: count(),
      // Not the ones that were stopped, which say nothing about the code.
      submissions:
        sql<number>`count(*) filter (where ${runs.mode} = 'submit' and not (${runs.status} = 'finished' and ${runs.result} is null))`.mapWith(
          Number,
        ),
      accepted: sql<boolean>`coalesce(bool_or(${runs.mode} = 'submit' and ${runs.verdict} = 'accepted' and ${forProblemOfPad}), false)`,
    })
    .from(runs)
    .innerJoin(pads, eq(pads.id, runs.padId))
    .where(eq(runs.padId, pad.id));
  const [msgAgg] = await ctx.db
    .select({
      candidate: sql<number>`count(*) filter (where ${messages.role} = 'candidate')`.mapWith(
        Number,
      ),
      interviewer:
        sql<number>`count(*) filter (where ${messages.role} = 'interviewer' and not ${messages.observer} and ${messages.intent} is distinct from 'question')`.mapWith(
          Number,
        ),
    })
    .from(messages)
    .where(eq(messages.padId, pad.id));
  const end = pad.endedAt ?? new Date();
  const quant = pad.format === 'quant';
  const addedMin = await addedMinutes(ctx, pad.id);
  return {
    durationSec: Math.max(0, Math.round((end.getTime() - pad.startedAt.getTime()) / 1000)),
    runs: quant ? null : (runAgg?.runs ?? 0),
    submissions: quant ? null : (runAgg?.submissions ?? 0),
    accepted: quant || pad.problemSlug === null ? null : Boolean(runAgg?.accepted),
    candidateMessages: msgAgg?.candidate ?? 0,
    interviewerMessages: msgAgg?.interviewer ?? 0,
    plannedMin: pad.durationMin === null ? null : pad.durationMin - addedMin,
    addedMin,
  };
}

async function endInterviewAfterLastStage(ctx: Ctx, pad: PadRow): Promise<void> {
  if (pad.interviewId === null || pad.stageIndex === null) return;
  await ctx.db
    .update(interviews)
    .set({ status: 'ended', endedAt: new Date() })
    .where(
      and(
        eq(interviews.id, pad.interviewId),
        eq(interviews.status, 'active'),
        sql`jsonb_array_length(${interviews.stages}) = ${pad.stageIndex + 1}`,
      ),
    );
}

export async function endPad(ctx: Ctx, padId: string): Promise<PadRow | null> {
  const [row] = await ctx.db
    .update(pads)
    .set({ status: 'ended', endedAt: new Date() })
    .where(and(eq(pads.id, padId), eq(pads.status, 'active')))
    .returning();
  if (!row) return null;
  ctx.ai.invalidate(padId);
  if (row.interviewId !== null)
    await endInterviewAfterLastStage(ctx, row).catch((err) =>
      ctx.log.error({ err, padId }, 'ending the interview after its last stage failed'),
    );
  await ctx.db.insert(timelineEvents).values({ padId, event: { type: 'ended' } });
  ctx.rooms.broadcast(padId, { type: 'pad.updated', pad: padView(row, null) });
  await ctx.collab.endPad(padId).catch((err) => ctx.log.error({ err, padId }, 'collab end failed'));
  // A quant round ends with its pad: the open question is closed and the rest are never posed.
  if (row.format === 'quant')
    await finishRound(ctx, padId).catch((err) =>
      ctx.log.error({ err, padId }, 'finishing the quant round failed'),
    );
  ctx.ai.trigger(padId, { type: 'session_ended' });
  const stats = await computeStats(ctx, row);
  if (row.kind === 'room') {
    await ctx.db
      .insert(reports)
      .values({ padId, status: 'ready', stats, assessment: null, generatedAt: new Date() })
      .onConflictDoNothing();
    return row;
  }
  await ctx.db
    .insert(reports)
    .values({ padId, status: 'pending', stats, assessment: null })
    .onConflictDoNothing();
  void generateAssessment(ctx, row).catch((err) =>
    ctx.log.error({ err, padId }, 'report generation failed'),
  );
  return row;
}

/**
 * A room's host changes its problem (null = a blank editor). The editor keeps one buffer per
 * language; the code of the problem being left is stashed in the document and comes back when
 * the host returns to it. The pad's language follows when the new problem does not offer it.
 * Returns null when the pad ended or its problem changed in the meantime.
 */
export async function changeProblem(
  ctx: Ctx,
  pad: PadRow,
  next: ProblemRow | null,
): Promise<PadProblem | null> {
  const language: Language =
    !next || next.languages.includes(pad.language)
      ? pad.language
      : (next.languages[0] ?? pad.language);
  const row = await ctx.collab.switchProblem(pad.id, pad.problemSlug, next, async () => {
    const [updated] = await ctx.db
      .update(pads)
      .set({ problemSlug: next?.slug ?? null, language })
      .where(
        and(
          eq(pads.id, pad.id),
          eq(pads.status, 'active'),
          sql`${pads.problemSlug} is not distinct from ${pad.problemSlug}`,
        ),
      )
      .returning();
    return updated ?? null;
  });
  if (!row) return null;
  await ctx.db.insert(timelineEvents).values({
    padId: pad.id,
    event: {
      type: 'problem',
      problemSlug: next?.slug ?? null,
      title: next?.title ?? 'Blank',
      from: pad.problemSlug,
    },
  });
  ctx.ai.invalidate(pad.id);
  const problem = await publicProblem(ctx, next);
  ctx.rooms.broadcast(pad.id, { type: 'pad.problem', pad: padView(row, null), problem });
  return { pad: padView(row, null), problem };
}

/**
 * An assessment is written by a promise of this process, so one still pending when the API starts
 * was cut off by the restart and nothing will ever finish it. Failing it lets its owner ask again.
 * With the interviewer off there was no assessment to write, and the report is complete.
 */
export async function settleInterruptedReports(ctx: Ctx): Promise<void> {
  const rows = await ctx.db
    .update(reports)
    .set({
      status: sql`case when ${pads.kind} = 'room' or (${pads.interviewer}->>'enabled')::boolean
        then 'failed' else 'ready' end`,
      generatedAt: new Date(),
    })
    .from(pads)
    .where(and(eq(pads.id, reports.padId), eq(reports.status, 'pending')))
    .returning({ padId: reports.padId });
  if (rows.length) ctx.log.warn({ reports: rows.length }, 'settled reports cut off by a restart');
}

export async function generateAssessment(ctx: Ctx, pad: PadRow): Promise<void> {
  const stats = await computeStats(ctx, pad);
  let status: Report['status'] = 'ready';
  let assessment: Report['assessment'] = null;
  if (pad.kind === 'room' || pad.interviewer.enabled) {
    try {
      // A quant pad's is over the quant dimensions, and first judges any question closed
      // without a verdict (written back to the round with `verdict` steps).
      // A quant room's is the host's adviser's, over the questions the host posed and the
      // host's verdicts (it never writes a verdict back).
      assessment =
        pad.kind === 'room'
          ? pad.format === 'quant'
            ? await ctx.ai.interviewer.generateQuantRoomAssessment(pad.id)
            : await ctx.ai.interviewer.generateRoomAssessment(pad.id)
          : pad.format === 'quant'
            ? await ctx.ai.interviewer.generateQuantAssessment(pad.id)
            : await ctx.ai.interviewer.generateAssessment(pad.id);
      if (pad.kind === 'room' && !assessment) status = 'failed';
    } catch (err) {
      ctx.log.error({ err, padId: pad.id }, 'assessment failed');
      status = 'failed';
    }
  }
  try {
    await ctx.db
      .insert(reports)
      .values({ padId: pad.id, status, stats, assessment, generatedAt: new Date() })
      .onConflictDoUpdate({
        target: reports.padId,
        set: { status, stats, assessment, generatedAt: new Date() },
      });
  } catch (err) {
    if (!isForeignKeyViolation(err)) throw err;
  }
  ctx.ai.release(pad.id);
}

const PAD_GONE = { code: 4404, reason: 'pad-deleted' } as const;

/** Deletes those of the guests who are in no room any more. */
export async function deleteStrandedGuests(q: Pick<Db, 'delete'>, guestIds: string[]) {
  if (guestIds.length === 0) return;
  await q
    .delete(user)
    .where(
      and(
        inArray(user.id, guestIds),
        eq(user.isAnonymous, true),
        sql`not exists (select 1 from pad_members m where m.user_id = ${user.id})`,
      ),
    );
}

/** After its row is gone: everything of a pad that is still in memory, live sockets above all. */
export function forgetPad(ctx: Ctx, padId: string): void {
  ctx.rooms.close(padId, PAD_GONE.code, PAD_GONE.reason);
  ctx.collab.deletePad(padId);
  ctx.ai.forget(padId);
}

export async function deletePad(ctx: Ctx, padId: string): Promise<boolean> {
  const unfinished = await ctx.db
    .select({ id: runs.id, userId: runs.userId })
    .from(runs)
    .where(and(eq(runs.padId, padId), ne(runs.status, 'finished')));
  const guests = await ctx.db
    .select({ id: user.id })
    .from(padMembers)
    .innerJoin(user, eq(user.id, padMembers.userId))
    .where(and(eq(padMembers.padId, padId), eq(user.isAnonymous, true)));
  const deleted = await ctx.db.delete(pads).where(eq(pads.id, padId)).returning({ id: pads.id });
  if (deleted.length === 0) return false;
  await deleteStrandedGuests(
    ctx.db,
    guests.map((g) => g.id),
  ).catch((err) => ctx.log.warn({ err, padId }, 'removing guests of a deleted pad failed'));
  forgetPad(ctx, padId);
  await ctx.runs
    .forget(unfinished)
    .catch((err) => ctx.log.warn({ err, padId }, 'releasing runs of a deleted pad failed'));
  ctx.log.info({ padId, unfinishedRuns: unfinished.length }, 'pad deleted');
  return true;
}

const anyoneButOwner = (padId: string, userId: string) =>
  and(eq(padMembers.padId, padId), eq(padMembers.userId, userId), ne(padMembers.role, 'owner'));

function memberGone(ctx: Ctx, padId: string, userId: string): void {
  ctx.rooms.close(padId, PAD_GONE.code, PAD_GONE.reason, userId);
  ctx.collab.closeUser(padId, userId);
  ctx.lsp.closeUser(padId, userId);
  ctx.rooms.broadcast(padId, { type: 'member.left', userId });
}

export async function leavePad(ctx: Ctx, padId: string, userId: string): Promise<void> {
  await ctx.db.delete(padMembers).where(anyoneButOwner(padId, userId));
  memberGone(ctx, padId, userId);
}

/**
 * Takes someone out of a room for its host. The link changes with it, or they would be back at
 * once; `joinByLink` locks the same row, so a join under way is either undone here or refused.
 * An ended room takes nobody new, and its link is how the others find their pad again: it stays.
 */
export async function removeMember(ctx: Ctx, padId: string, userId: string): Promise<void> {
  const row = await ctx.db.transaction(async (tx) => {
    const row = await newLink(tx, padId);
    const gone = await tx.delete(padMembers).where(anyoneButOwner(padId, userId)).returning();
    if (!gone.length) throw notFound('Member');
    return row;
  });
  memberGone(ctx, padId, userId);
  if (row) linkChanged(ctx, row);
}

export async function replaceLink(ctx: Ctx, padId: string): Promise<void> {
  const row = await newLink(ctx.db, padId);
  if (!row) throw conflict('pad_ended', 'This interview has ended');
  linkChanged(ctx, row);
}

/** The links of a room are replaced together, and it is offered to nobody any more. */
async function newLink(db: Pick<Ctx['db'], 'update'>, padId: string): Promise<PadRow | undefined> {
  const [row] = await db
    .update(pads)
    .set({
      shareToken: newShareToken(),
      observerToken: sql`case when ${pads.observerToken} is null then null else ${newShareToken()} end`,
      followsId: null,
    })
    .where(and(eq(pads.id, padId), eq(pads.status, 'active')))
    .returning();
  return row;
}

/** For the host's other tabs, which would go on copying a dead link; nobody else may have it. */
function linkChanged(ctx: Ctx, row: PadRow): void {
  const event = { type: 'pad.updated', pad: padView(row, row.ownerId) } as const;
  ctx.rooms.broadcast(row.id, event, row.ownerId);
}

/** Makes the link for observers, unless the room has one. */
export async function addObserverLink(ctx: Ctx, padId: string): Promise<void> {
  const [row] = await ctx.db
    .update(pads)
    .set({ observerToken: sql`coalesce(${pads.observerToken}, ${newShareToken()})` })
    .where(and(eq(pads.id, padId), eq(pads.status, 'active')))
    .returning();
  if (!row) throw conflict('pad_ended', 'This interview has ended');
  linkChanged(ctx, row);
}

/** The pad either of its invite links leads to. */
export const byLink = (token: string) =>
  or(eq(pads.shareToken, token), eq(pads.observerToken, token));

/** Makes the user a member through an invite link, unless they are one already. */
export async function joinByLink(ctx: Ctx, shareToken: string, userId: string): Promise<string> {
  const { pad, joined, started } = await ctx.db.transaction(async (tx) => {
    const [pad] = await tx.select().from(pads).where(byLink(shareToken)).for('no key update');
    if (!pad) throw notFound('Invite');
    const role = pad.observerToken === shareToken ? 'observer' : 'collaborator';
    const members = await tx
      .select({ userId: padMembers.userId, role: padMembers.role })
      .from(padMembers)
      .where(eq(padMembers.padId, pad.id));
    if (members.some((m) => m.userId === userId)) return { pad, joined: false, started: null };
    if (pad.kind === 'room' && pad.status !== 'active')
      throw conflict('pad_ended', 'This interview has ended');
    if (members.filter((m) => m.role !== 'owner').length >= PAD_MEMBERS_MAX)
      throw conflict('pad_full', 'This interview is full');
    await tx.insert(padMembers).values({ padId: pad.id, userId, role });
    await tx.insert(timelineEvents).values({ padId: pad.id, event: { type: 'joined', userId } });
    const [started] =
      pad.clockWaiting && role !== 'observer'
        ? await tx
            .update(pads)
            .set({ startedAt: new Date(), clockWaiting: false })
            .where(eq(pads.id, pad.id))
            .returning()
        : [];
    return { pad, joined: true, started: started ?? null };
  });
  if (joined) {
    const member = (await padMembersOf(ctx, pad.id)).find((m) => m.userId === userId);
    if (member) ctx.rooms.broadcast(pad.id, { type: 'member.joined', member });
  }
  if (started) ctx.rooms.broadcast(pad.id, { type: 'pad.updated', pad: padView(started, null) });
  return pad.id;
}

/** What an ended room says about the one that follows it, to the two it concerns. */
export async function nextRoom(
  ctx: Ctx,
  pad: PadRow,
  viewer: { id: string; role: PadRole },
): Promise<NextRoom | null> {
  if (pad.kind !== 'room' || pad.status !== 'ended' || viewer.role === 'observer') return null;
  const [next] = await ctx.db
    .select({ ownerId: pads.ownerId, hostName: user.name, shareToken: pads.shareToken })
    .from(pads)
    .innerJoin(user, eq(user.id, pads.ownerId))
    .where(
      and(
        eq(pads.followsId, pad.id),
        eq(pads.status, 'active'),
        viewer.role === 'owner' ? undefined : eq(pads.ownerId, viewer.id),
      ),
    )
    .orderBy(desc(pads.startedAt))
    .limit(1);
  if (!next) return null;
  return {
    hostName: next.hostName,
    mine: next.ownerId === viewer.id,
    shareToken: next.shareToken,
  };
}

type ClockChange = { action: 'restart' } | { action: 'extend'; minutes: number };

/** Starts a pad's clock again, or gives everyone in it more time. */
export async function changeClock(ctx: Ctx, padId: string, change: ClockChange): Promise<PadRow> {
  const active = and(eq(pads.id, padId), eq(pads.status, 'active'));
  const [row] =
    change.action === 'restart'
      ? await ctx.db
          .update(pads)
          .set({ startedAt: new Date(), clockWaiting: false })
          .where(active)
          .returning()
      : await extendClock(ctx, padId, change.minutes);
  if (!row) {
    const [pad] = await ctx.db.select({ status: pads.status }).from(pads).where(eq(pads.id, padId));
    throw pad?.status === 'active'
      ? conflict('clock_limit', 'This clock cannot be made any longer')
      : conflict('pad_ended', 'This interview has ended');
  }
  ctx.rooms.broadcast(padId, { type: 'pad.updated', pad: padView(row, null) });
  ctx.ai.trigger(padId, { type: 'clock_changed', durationMin: row.durationMin });
  return row;
}

/** With its place in the timeline, or the report would pass the new length off as the planned one. */
function extendClock(ctx: Ctx, padId: string, minutes: number): Promise<PadRow[]> {
  return ctx.db.transaction(async (tx) => {
    const rows = await tx
      .update(pads)
      .set({ durationMin: sql`${pads.durationMin} + ${minutes}` })
      .where(
        and(
          eq(pads.id, padId),
          eq(pads.status, 'active'),
          sql`${pads.durationMin} + ${minutes} <= ${CLOCK_MAX_MIN}`,
        ),
      )
      .returning();
    const durationMin = rows[0]?.durationMin;
    if (durationMin)
      await tx
        .insert(timelineEvents)
        .values({ padId, event: { type: 'extended', minutes, durationMin } });
    return rows;
  });
}

/** Tells the rooms a guest is in about their new name. */
export async function announceName(ctx: Ctx, userId: string, name: string): Promise<void> {
  const rows = await ctx.db
    .select({ padId: padMembers.padId, role: padMembers.role })
    .from(padMembers)
    .where(eq(padMembers.userId, userId));
  for (const { padId, role } of rows)
    ctx.rooms.broadcast(padId, {
      type: 'member.joined',
      member: { userId, name, ...roleView(role), guest: true },
    });
}
