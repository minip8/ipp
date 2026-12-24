import type { ProblemProgress } from '@ipp/contracts';
import { localRuns, pads, runs } from '@ipp/db';
import { and, eq, isNotNull, max, sql } from '@ipp/db/orm';
import type { Ctx } from '../context';

/**
 * A user's own standing on each problem they have touched: solved with an accepted submission of
 * theirs in any pad or in their editor, attempted with any other run of theirs or a practice
 * interview of their own on it. Only their rows are read: a room's host does not get their
 * candidate's runs, nor the candidate the host's.
 */
export async function problemProgress(ctx: Ctx, userId: string): Promise<ProblemProgress> {
  const [ran, ranLocally, started] = await Promise.all([
    ctx.db
      .select({
        slug: runs.problemSlug,
        solved: sql<boolean>`bool_or(${runs.mode} = 'submit' and ${runs.verdict} = 'accepted')`,
        last: max(runs.createdAt),
      })
      .from(runs)
      .where(and(eq(runs.userId, userId), isNotNull(runs.problemSlug)))
      .groupBy(runs.problemSlug),
    ctx.db
      .select({
        slug: localRuns.problemSlug,
        solved: sql<boolean>`bool_or(${localRuns.mode} = 'submit' and ${localRuns.verdict} = 'accepted')`,
        last: max(localRuns.ranAt),
      })
      .from(localRuns)
      .where(eq(localRuns.userId, userId))
      .groupBy(localRuns.problemSlug),
    ctx.db
      .select({ slug: pads.problemSlug, last: max(pads.startedAt) })
      .from(pads)
      .where(
        and(
          eq(pads.ownerId, userId),
          eq(pads.kind, 'practice'),
          eq(pads.format, 'coding'),
          isNotNull(pads.problemSlug),
        ),
      )
      .groupBy(pads.problemSlug),
  ]);
  const bySlug = new Map<string, { solved: boolean; last: Date }>();
  for (const row of [...ran, ...ranLocally, ...started]) {
    if (!row.slug || !row.last) continue;
    const solved = 'solved' in row && row.solved === true;
    const seen = bySlug.get(row.slug);
    bySlug.set(row.slug, {
      solved: solved || (seen?.solved ?? false),
      last: seen && seen.last > row.last ? seen.last : row.last,
    });
  }
  return [...bySlug]
    .map(([slug, p]) => ({
      slug,
      status: p.solved ? ('solved' as const) : ('attempted' as const),
      lastActivityAt: p.last.toISOString(),
    }))
    .sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt));
}
