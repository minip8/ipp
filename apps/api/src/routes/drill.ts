import {
  DRILL_HISTORY_LIMIT,
  type DrillHistory,
  type DrillRun,
  isFullMix,
  RecordDrillRunRequest,
  type RecordDrillRunResponse,
} from '@ipp/contracts';
import { drillRuns } from '@ipp/db';
import { and, count, desc, eq, max, min, ne } from '@ipp/db/orm';
import { Hono } from 'hono';
import type { Ctx } from '../context';
import { drillBests, drillTotals, isNewBest, orderByCategory } from '../drill/bests';
import { type Env, parseBody, requireAccount } from '../http/app';
import { notFound, rateLimited } from '../http/errors';
import { deliveredTo } from '../minigame/delivery';

type DrillRow = typeof drillRuns.$inferSelect;

const view = (r: DrillRow): DrillRun => ({
  id: r.id,
  config: {
    durationSec: r.durationSec as DrillRun['config']['durationSec'],
    level: r.level,
    categories: r.categories,
  },
  byCategory: r.byCategory,
  correct: r.correct,
  wrong: r.wrong,
  skipped: r.skipped,
  score: r.score,
  elapsedMs: r.elapsedMs,
  finishedAt: r.finishedAt.toISOString(),
});

export function drillRoutes(ctx: Ctx) {
  const r = new Hono<Env>();
  const { db } = ctx;

  async function alreadyStored(userId: string, clientId: string | undefined) {
    if (!clientId) return undefined;
    const [row] = await db
      .select()
      .from(drillRuns)
      .where(and(eq(drillRuns.userId, userId), eq(drillRuns.clientId, clientId)));
    return row;
  }

  async function setsBest(row: DrillRow): Promise<boolean> {
    if (!row.fullMix) return false;
    const [others] = await db
      .select({ best: max(drillRuns.score) })
      .from(drillRuns)
      .where(
        and(
          eq(drillRuns.userId, row.userId),
          eq(drillRuns.fullMix, true),
          eq(drillRuns.durationSec, row.durationSec),
          eq(drillRuns.level, row.level),
          ne(drillRuns.id, row.id),
        ),
      );
    return isNewBest(row.score, others?.best ?? null);
  }

  r.post('/drill/runs', async (c) => {
    const user = requireAccount(c);
    const body = await parseBody(c, RecordDrillRunRequest);
    const delivered = deliveredTo(user.id, body.delivery);
    const l = ctx.config.limits.drillRuns;
    const wait = await ctx.limiter.hit([
      { key: `drill:u:${user.id}:burst`, ...l.userBurst },
      { key: `drill:u:${user.id}:day`, ...l.userDaily },
    ]);
    if (wait > 0) throw rateLimited(wait);
    const { durationSec, level, categories } = body.config;
    const totals = drillTotals(body.byCategory);

    const [inserted] = await db
      .insert(drillRuns)
      .values({
        userId: user.id,
        durationSec,
        level,
        categories,
        fullMix: isFullMix(body.config),
        byCategory: orderByCategory(body.byCategory),
        ...totals,
        elapsedMs: body.elapsedMs,
        ...delivered,
      })
      .onConflictDoNothing({ target: [drillRuns.userId, drillRuns.clientId] })
      .returning();
    const row = inserted ?? (await alreadyStored(user.id, delivered.clientId));
    if (!row) throw new Error('drill run insert returned nothing');
    const res: RecordDrillRunResponse = { run: view(row), newBest: await setsBest(row) };
    return c.json(res);
  });

  async function historyOf(userId: string): Promise<DrillHistory> {
    const mine = eq(drillRuns.userId, userId);
    const [rows, candidates, [total]] = await Promise.all([
      db
        .select()
        .from(drillRuns)
        .where(mine)
        .orderBy(desc(drillRuns.finishedAt), desc(drillRuns.id))
        .limit(DRILL_HISTORY_LIMIT),
      db
        .select({
          durationSec: drillRuns.durationSec,
          level: drillRuns.level,
          score: drillRuns.score,
          finishedAt: min(drillRuns.finishedAt),
        })
        .from(drillRuns)
        .where(and(mine, eq(drillRuns.fullMix, true)))
        .groupBy(drillRuns.durationSec, drillRuns.level, drillRuns.score),
      db.select({ n: count() }).from(drillRuns).where(mine),
    ]);
    return {
      runs: rows.map(view),
      bests: drillBests(
        candidates.flatMap((b) => (b.finishedAt ? [{ ...b, finishedAt: b.finishedAt }] : [])),
      ),
      totalRuns: total?.n ?? 0,
    };
  }

  r.get('/drill/runs', async (c) => {
    const user = requireAccount(c);
    return c.json(await historyOf(user.id));
  });

  async function deleteLimit(userId: string) {
    const wait = await ctx.limiter.hit([
      { key: `histdel:u:${userId}`, ...ctx.config.limits.historyDeletes.userBurst },
    ]);
    if (wait > 0) throw rateLimited(wait);
  }

  r.delete('/drill/runs/:id', async (c) => {
    const user = requireAccount(c);
    await deleteLimit(user.id);
    const id = c.req.param('id');
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound('Run');
    const [row] = await db
      .delete(drillRuns)
      .where(and(eq(drillRuns.id, id), eq(drillRuns.userId, user.id)))
      .returning({ id: drillRuns.id });
    if (!row) throw notFound('Run');
    return c.json(await historyOf(user.id));
  });

  r.delete('/drill/runs', async (c) => {
    const user = requireAccount(c);
    await deleteLimit(user.id);
    await db.delete(drillRuns).where(eq(drillRuns.userId, user.id));
    return c.json(await historyOf(user.id));
  });

  return r;
}
