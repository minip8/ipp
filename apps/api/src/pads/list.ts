/** A user's pads as list rows (`PadSummary`): every pad they are a member of, newest first. */
import { isSolo, PADS_LIST_MAX, type PadSummary, type QuantPath } from '@ipp/contracts';
import { messages, padMembers, pads, problems, quantRounds, runs, user } from '@ipp/db';
import { and, asc, desc, eq, exists, inArray, ne, not, type SQL, sql } from '@ipp/db/orm';
import type { Ctx } from '../context';
import { roleView } from '../views';
import { forProblemOfPad } from './problems-used';

export async function padSummaries(
  ctx: Ctx,
  userId: string,
  opts: { where?: SQL; limit?: number } = {},
): Promise<PadSummary[]> {
  const { db } = ctx;
  const accepted = exists(
    db
      .select({ one: sql`1` })
      .from(runs)
      .where(
        and(
          eq(runs.padId, pads.id),
          eq(runs.mode, 'submit'),
          eq(runs.verdict, 'accepted'),
          forProblemOfPad,
        ),
      ),
  );
  const query = db
    .select({
      pad: pads,
      problemTitle: problems.title,
      difficulty: problems.difficulty,
      accepted,
      interviewerSpoke: interviewerSpoke(ctx),
      role: padMembers.role,
      // Only the path: the rest of the round's state is server-only.
      quantPath: sql<QuantPath | null>`${quantRounds.state}->>'path'`,
    })
    .from(pads)
    .innerJoin(padMembers, and(eq(padMembers.padId, pads.id), eq(padMembers.userId, userId)))
    .leftJoin(problems, eq(problems.slug, pads.problemSlug))
    .leftJoin(quantRounds, eq(quantRounds.padId, pads.id))
    .where(opts.where)
    .orderBy(desc(pads.startedAt));
  const rows = await (opts.limit === undefined ? query : query.limit(opts.limit));
  const people = await othersIn(
    ctx,
    userId,
    rows.filter((r) => r.pad.kind === 'room').map((r) => r.pad.id),
  );
  return rows.map(
    ({ pad, problemTitle, difficulty, accepted, interviewerSpoke, role, quantPath }) => ({
      id: pad.id,
      title: pad.title,
      kind: pad.kind,
      format: pad.format,
      problemSlug: pad.problemSlug,
      language: pad.language,
      status: pad.status,
      startedAt: pad.startedAt.toISOString(),
      endedAt: pad.endedAt?.toISOString() ?? null,
      interviewId: pad.interviewId,
      problemTitle,
      difficulty,
      accepted: Boolean(accepted),
      ...roleView(role),
      solo: isSolo(pad, Boolean(interviewerSpoke)),
      quantPath: pad.format === 'quant' ? quantPath : null,
      durationMin: pad.durationMin,
      titled: pad.titled,
      people: people.get(pad.id) ?? [],
    }),
  );
}

/** By pad, the host and candidates of these rooms other than the user, in the order they joined. */
async function othersIn(ctx: Ctx, userId: string, rooms: string[]): Promise<Map<string, string[]>> {
  const names = new Map<string, string[]>();
  if (!rooms.length) return names;
  const others = await ctx.db
    .select({ padId: padMembers.padId, name: user.name })
    .from(padMembers)
    .innerJoin(user, eq(user.id, padMembers.userId))
    .where(
      and(
        inArray(padMembers.padId, rooms),
        ne(padMembers.userId, userId),
        ne(padMembers.role, 'observer'),
      ),
    )
    .orderBy(asc(padMembers.joinedAt));
  for (const { padId, name } of others) names.set(padId, [...(names.get(padId) ?? []), name]);
  return names;
}

const interviewerSpoke = (ctx: Ctx) =>
  exists(
    ctx.db
      .select({ one: sql`1` })
      .from(messages)
      .where(and(eq(messages.padId, pads.id), eq(messages.role, 'interviewer'))),
  );

/** `isSolo` in SQL, for a limit that has to come after it. */
export const soloPad = (ctx: Ctx) =>
  sql`(${pads.kind} = 'practice' and ${pads.format} = 'coding' and ${pads.interviewId} is null
    and coalesce(${pads.interviewer}->>'enabled', 'false') = 'false'
    and not ${interviewerSpoke(ctx)})`;

/**
 * Every pad under way, and the newest finished ones. Solo pads have a limit of their own: the
 * stages of a few interviews must not push someone's practice out of the list, nor the reverse.
 */
export async function recentPads(ctx: Ctx, userId: string): Promise<PadSummary[]> {
  const ended = eq(pads.status, 'ended');
  const solo = soloPad(ctx);
  // In this order, or a pad that ends in between would be in neither.
  const active = await padSummaries(ctx, userId, { where: eq(pads.status, 'active') });
  const lists = await Promise.all([
    padSummaries(ctx, userId, { where: and(ended, solo), limit: PADS_LIST_MAX }),
    padSummaries(ctx, userId, { where: and(ended, not(solo)), limit: PADS_LIST_MAX }),
  ]);
  const byId = new Map([...active, ...lists.flat()].map((p) => [p.id, p]));
  return [...byId.values()].sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
}
