/** The problems of a pad: a room's host may change it, and every run keeps the one it was for. */
import type { Report } from '@ipp/contracts';
import { pads, problems, runs, timelineEvents } from '@ipp/db';
import { and, asc, eq, inArray, min, sql } from '@ipp/db/orm';
import type { Ctx } from '../context';
import type { PadRow } from './service';

/** A run without a problem that was submitted is from before rooms, when a pad had only one. */
export const forProblemOfPad = sql`coalesce(${runs.problemSlug}, ${pads.problemSlug}) = ${pads.problemSlug}`;

/** `Report.problems`, and whether the problem the pad ended on was solved. */
export async function problemsUsed(
  ctx: Ctx,
  pad: PadRow,
): Promise<{ problems: Report['problems']; accepted: boolean | null }> {
  const [ran, changes] = await Promise.all([
    ctx.db
      .select({
        slug: runs.problemSlug,
        at: min(runs.createdAt),
        solved: sql<boolean>`bool_or(${runs.mode} = 'submit' and ${runs.verdict} = 'accepted') is true`,
      })
      .from(runs)
      .where(eq(runs.padId, pad.id))
      .groupBy(runs.problemSlug),
    ctx.db
      .select({ at: timelineEvents.at, event: timelineEvents.event })
      .from(timelineEvents)
      .where(
        and(eq(timelineEvents.padId, pad.id), sql`${timelineEvents.event}->>'type' = 'problem'`),
      )
      .orderBy(asc(timelineEvents.at)),
  ]);
  const solved = new Set(ran.filter((r) => r.solved).map((r) => r.slug));
  const seen: { slug: string | null; at: number }[] = ran.map((r) => ({
    slug: r.slug,
    at: r.at?.getTime() ?? 0,
  }));
  // A problem the host only passed over before the clock started was never the candidate's.
  const start = pad.startedAt.getTime();
  const [early, later] = [
    changes.filter((c) => c.at.getTime() <= start),
    changes.filter((c) => c.at.getTime() > start),
  ];
  const last = early.at(-1)?.event;
  const first = later[0]?.event;
  if (last?.type === 'problem') seen.push({ slug: last.problemSlug, at: start });
  else if (first?.type === 'problem') seen.push({ slug: first.from ?? null, at: start });
  for (const { at, event } of later)
    if (event.type === 'problem') seen.push({ slug: event.problemSlug, at: at.getTime() });
  seen.push({ slug: pad.problemSlug, at: Number.POSITIVE_INFINITY });
  seen.sort((a, b) => a.at - b.at);
  const slugs = [...new Set(seen.flatMap((s) => s.slug ?? []))];
  const accepted = pad.problemSlug === null ? null : solved.has(pad.problemSlug);
  if (slugs.every((s) => s === pad.problemSlug)) return { problems: [], accepted };
  const rows = await ctx.db
    .select({ slug: problems.slug, title: problems.title })
    .from(problems)
    .where(inArray(problems.slug, slugs));
  const title = new Map(rows.map((r) => [r.slug, r.title]));
  return {
    problems: slugs.map((slug) => ({
      slug,
      title: title.get(slug) ?? slug,
      solved: solved.has(slug),
    })),
    accepted,
  };
}
