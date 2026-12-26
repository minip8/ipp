import { type Mark, MarkKind, type Marks, Slug, UpdateMarkRequest } from '@ipp/contracts';
import { padMembers, pads, problems, quizQuestions, userMarks } from '@ipp/db';
import { and, eq, gt, isNotNull, ne, not, or, sql } from '@ipp/db/orm';
import { Hono } from 'hono';
import type { Ctx } from '../context';
import { type Env, parseBody, requireAccount } from '../http/app';
import { badRequest, conflict, notFound, rateLimited } from '../http/errors';
import { soloPad } from '../pads/list';
import { INTERVIEW_GUARD_HOURS, inQuantInterview } from '../quant/guard';

export function markRoutes(ctx: Ctx) {
  const r = new Hono<Env>();
  const { db } = ctx;

  /**
   * The problems the user is being interviewed on, by the AI or by someone in a room. Not as a
   * room's host, and not in a room its host forgot to end (see `quant/guard.ts`).
   */
  async function interviewedOn(userId: string): Promise<string[]> {
    const rows = await db
      .selectDistinct({ slug: pads.problemSlug })
      .from(padMembers)
      .innerJoin(pads, eq(pads.id, padMembers.padId))
      .where(
        and(
          eq(padMembers.userId, userId),
          eq(pads.status, 'active'),
          isNotNull(pads.problemSlug),
          or(
            and(eq(pads.kind, 'practice'), not(soloPad(ctx))),
            and(
              eq(pads.kind, 'room'),
              ne(padMembers.role, 'owner'),
              gt(pads.startedAt, new Date(Date.now() - INTERVIEW_GUARD_HOURS * 3_600_000)),
            ),
          ),
        ),
      );
    return rows.flatMap((p) => (p.slug ? [p.slug] : []));
  }

  const notesHidden = (kind: MarkKind, userId: string): Promise<Marks['notesHidden']> =>
    kind === 'problem' ? interviewedOn(userId) : inQuantInterview(ctx, userId);

  const isHidden = (hidden: Marks['notesHidden'], id: string) =>
    typeof hidden === 'boolean' ? hidden : hidden.includes(id);

  r.get('/marks', async (c) => {
    const user = requireAccount(c);
    const kind = MarkKind.safeParse(c.req.query('kind'));
    if (!kind.success) throw badRequest('Unknown kind', 'validation_error');
    const hidden = await notesHidden(kind.data, user.id);
    const rows = await db
      .select({ id: userMarks.itemId, starred: userMarks.starred, note: userMarks.note })
      .from(userMarks)
      .where(and(eq(userMarks.userId, user.id), eq(userMarks.kind, kind.data)));
    const out: Marks = {
      marks: rows.map((m) => (isHidden(hidden, m.id) ? { ...m, note: '' } : m)),
      notesHidden: hidden,
    };
    return c.json(out);
  });

  r.put('/marks/:kind/:id', async (c) => {
    const user = requireAccount(c);
    const kind = MarkKind.safeParse(c.req.param('kind'));
    const id = c.req.param('id');
    if (!kind.success || !Slug.safeParse(id).success) throw notFound('Item');
    const { starred, note: written } = await parseBody(c, UpdateMarkRequest);
    const wait = await ctx.limiter.hit([
      { key: `mark:u:${user.id}`, ...ctx.config.limits.markWrites.userBurst },
    ]);
    if (wait > 0) throw rateLimited(wait);
    const [item] =
      kind.data === 'problem'
        ? await db.select({ id: problems.slug }).from(problems).where(eq(problems.slug, id))
        : await db
            .select({ id: quizQuestions.id })
            .from(quizQuestions)
            .where(eq(quizQuestions.id, id));
    if (!item) throw notFound(kind.data === 'problem' ? 'Problem' : 'Question');
    const hidden = isHidden(await notesHidden(kind.data, user.id), id);
    if (hidden && written !== undefined)
      throw conflict('in_interview', 'Your notes are available again when the interview ends.');
    // Blank is none, but what was typed is otherwise kept as it is.
    const note = written?.trim() === '' ? '' : written;
    const [saved] = await db
      .insert(userMarks)
      .values({ userId: user.id, kind: kind.data, itemId: id, starred, note })
      .onConflictDoUpdate({
        target: [userMarks.userId, userMarks.kind, userMarks.itemId],
        // Only what was sent: the star and the note are changed apart, perhaps in two tabs.
        set: {
          ...(starred === undefined ? {} : { starred }),
          ...(note === undefined ? {} : { note }),
          updatedAt: sql`now()`,
        },
      })
      .returning();
    if (!saved) throw notFound('Item');
    if (!saved.starred && saved.note === '')
      await db
        .delete(userMarks)
        .where(
          and(
            eq(userMarks.userId, user.id),
            eq(userMarks.kind, kind.data),
            eq(userMarks.itemId, id),
            eq(userMarks.starred, false),
            eq(userMarks.note, ''),
          ),
        );
    const out: Mark = { id, starred: saved.starred, note: hidden ? '' : saved.note };
    return c.json(out);
  });

  return r;
}
