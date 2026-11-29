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
import { and, count, desc, eq, max, min } from '@ipp/db/orm';
import { Hono } from 'hono';
import type { Ctx } from '../context';
import { type Env, parseBody, requireAccount } from '../http/app';
import { badRequest, notFound, rateLimited } from '../http/errors';
import { bestsOfGame, minigameBests } from '../minigame/bests';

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

  /** One row per game, mode and score of the user's (its earliest run); `minigameBests` picks. */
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

  /** The caller's recent runs of one game, its bests and count (`GET`, and the answer to a delete). */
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

  /** The lobby: for each game the caller has played, its run count, last run and bests. */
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

  r.post('/minigames/runs', async (c) => {
    const user = requireAccount(c);
    const body = await parseBody(c, RecordMinigameRunRequest);
    const l = ctx.config.limits.minigameRuns;
    const wait = await ctx.limiter.hit([
      { key: `minigame:u:${user.id}:burst`, ...l.userBurst },
      { key: `minigame:u:${user.id}:day`, ...l.userDaily },
    ]);
    if (wait > 0) throw rateLimited(wait);
    const score = minigameScore(body.game, body.mode, body.result);
    const [prev] = await db
      .select({ best: max(minigameRuns.score) })
      .from(minigameRuns)
      .where(
        and(
          eq(minigameRuns.userId, user.id),
          eq(minigameRuns.game, body.game),
          eq(minigameRuns.mode, body.mode),
        ),
      );
    const previousBest = prev?.best ?? null;
    const [row] = await db
      .insert(minigameRuns)
      .values({
        userId: user.id,
        game: body.game,
        mode: body.mode,
        score,
        result: body.result,
        elapsedMs: body.elapsedMs,
      })
      .returning();
    if (!row) throw new Error('minigame run insert returned nothing');
    const res: RecordMinigameRunResponse = {
      run: view(row),
      newBest: isNewMinigameBest(score, previousBest),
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

  /**
   * Deletes one of the caller's runs and answers with the history of its game as it now is: a
   * run that held a best hands it to the next highest run of its mode, or to none. Someone
   * else's id is a 404.
   */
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

  /** Deletes every run of one game of the caller's, and so its bests. */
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
