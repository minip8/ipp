/**
 * Assessment games: the browser plays and marks a run, the API stores its result for the user's
 * own history and bests. The contract's request decides what a game could have produced; the
 * score is computed here from the accepted result, never taken from the client.
 */
import {
  isMinigame,
  isNewMinigameBest,
  MINIGAME_HISTORY_LIMIT,
  type Minigame,
  type MinigameHistory,
  type MinigameOverview,
  type MinigameRun,
  minigameScore,
  RecordMinigameRunRequest,
  type RecordMinigameRunResponse,
} from '@ipp/contracts';
import { minigameRuns } from '@ipp/db';
import { and, count, desc, eq, max, min, ne } from '@ipp/db/orm';
import { Hono } from 'hono';
import type { Ctx } from '../context';
import { type Env, parseBody, requireAccount } from '../http/app';
import { badRequest, notFound, rateLimited } from '../http/errors';
import { bestsOfGame, minigameBests } from '../minigame/bests';
import { deliveredTo } from '../minigame/delivery';

type Row = typeof minigameRuns.$inferSelect;

const view = (r: Row): MinigameRun => ({
  id: r.id,
  game: r.game,
  mode: r.mode,
  score: r.score,
  result: r.result,
  elapsedMs: r.elapsedMs,
  finishedAt: r.finishedAt.toISOString(),
});

export function minigameRoutes(ctx: Ctx) {
  const r = new Hono<Env>();
  const { db } = ctx;

  const bestCandidates = (userId: string, game?: Minigame) =>
    db
      .select({
        game: minigameRuns.game,
        mode: minigameRuns.mode,
        score: minigameRuns.score,
        finishedAt: min(minigameRuns.finishedAt),
      })
      .from(minigameRuns)
      .where(
        game
          ? and(eq(minigameRuns.userId, userId), eq(minigameRuns.game, game))
          : eq(minigameRuns.userId, userId),
      )
      .groupBy(minigameRuns.game, minigameRuns.mode, minigameRuns.score)
      .then((rows) =>
        minigameBests(
          rows.flatMap((b) => (b.finishedAt ? [{ ...b, finishedAt: b.finishedAt }] : [])),
        ),
      );

  async function historyOf(userId: string, game: Minigame): Promise<MinigameHistory> {
    const mine = and(eq(minigameRuns.userId, userId), eq(minigameRuns.game, game));
    const [rows, bests, [total]] = await Promise.all([
      db
        .select()
        .from(minigameRuns)
        .where(mine)
        .orderBy(desc(minigameRuns.finishedAt), desc(minigameRuns.id))
        .limit(MINIGAME_HISTORY_LIMIT),
      bestCandidates(userId, game),
      db.select({ n: count() }).from(minigameRuns).where(mine),
    ]);
    return { game, runs: rows.map(view), bests, totalRuns: total?.n ?? 0 };
  }

  const gameParam = (raw: string | undefined): Minigame => {
    if (!isMinigame(raw)) throw badRequest('Name a game: ?game=<id>');
    return raw;
  };

  r.get('/minigames', async (c) => {
    const user = requireAccount(c);
    const [counts, bests] = await Promise.all([
      db
        .select({
          game: minigameRuns.game,
          runs: count(),
          lastPlayedAt: max(minigameRuns.finishedAt),
        })
        .from(minigameRuns)
        .where(eq(minigameRuns.userId, user.id))
        .groupBy(minigameRuns.game),
      bestCandidates(user.id),
    ]);
    const res: MinigameOverview = {
      games: counts.flatMap((g) =>
        isMinigame(g.game) && g.lastPlayedAt
          ? [
              {
                game: g.game,
                runs: g.runs,
                lastPlayedAt: g.lastPlayedAt.toISOString(),
                bests: bestsOfGame(bests, g.game),
              },
            ]
          : [],
      ),
    };
    return c.json(res);
  });

  async function alreadyStored(userId: string, clientId: string | undefined) {
    if (!clientId) return undefined;
    const [row] = await db
      .select()
      .from(minigameRuns)
      .where(and(eq(minigameRuns.userId, userId), eq(minigameRuns.clientId, clientId)));
    return row;
  }

  r.post('/minigames/runs', async (c) => {
    const user = requireAccount(c);
    const body = await parseBody(c, RecordMinigameRunRequest);
    const delivered = deliveredTo(user.id, body.delivery);
    const l = ctx.config.limits.minigameRuns;
    const wait = await ctx.limiter.hit([
      { key: `minigame:u:${user.id}:burst`, ...l.userBurst },
      { key: `minigame:u:${user.id}:day`, ...l.userDaily },
    ]);
    if (wait > 0) throw rateLimited(wait);
    const score = minigameScore(body.game, body.mode, body.result);
    const [inserted] = await db
      .insert(minigameRuns)
      .values({
        userId: user.id,
        game: body.game,
        mode: body.mode,
        score,
        result: body.result,
        elapsedMs: body.elapsedMs,
        ...delivered,
      })
      .onConflictDoNothing({ target: [minigameRuns.userId, minigameRuns.clientId] })
      .returning();
    const row = inserted ?? (await alreadyStored(user.id, delivered.clientId));
    if (!row) throw new Error('minigame run insert returned nothing');
    const [others] = await db
      .select({ best: max(minigameRuns.score) })
      .from(minigameRuns)
      .where(
        and(
          eq(minigameRuns.userId, user.id),
          eq(minigameRuns.game, row.game),
          eq(minigameRuns.mode, row.mode),
          ne(minigameRuns.id, row.id),
        ),
      );
    const previousBest = others?.best ?? null;
    const res: RecordMinigameRunResponse = {
      run: view(row),
      newBest: isNewMinigameBest(row.score, previousBest),
      previousBest,
    };
    return c.json(res);
  });

  r.get('/minigames/runs', async (c) => {
    const user = requireAccount(c);
    return c.json(await historyOf(user.id, gameParam(c.req.query('game'))));
  });

  async function deleteLimit(userId: string) {
    const wait = await ctx.limiter.hit([
      { key: `histdel:u:${userId}`, ...ctx.config.limits.historyDeletes.userBurst },
    ]);
    if (wait > 0) throw rateLimited(wait);
  }

  r.delete('/minigames/runs/:id', async (c) => {
    const user = requireAccount(c);
    await deleteLimit(user.id);
    const id = c.req.param('id');
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound('Run');
    const [row] = await db
      .delete(minigameRuns)
      .where(and(eq(minigameRuns.id, id), eq(minigameRuns.userId, user.id)))
      .returning({ game: minigameRuns.game });
    if (!row || !isMinigame(row.game)) throw notFound('Run');
    return c.json(await historyOf(user.id, row.game));
  });

  r.delete('/minigames/runs', async (c) => {
    const user = requireAccount(c);
    const game = gameParam(c.req.query('game'));
    await deleteLimit(user.id);
    await db
      .delete(minigameRuns)
      .where(and(eq(minigameRuns.userId, user.id), eq(minigameRuns.game, game)));
    return c.json(await historyOf(user.id, game));
  });

  return r;
}
