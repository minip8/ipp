import { CreateRunRequest } from '@ipp/contracts';
import { padMembers, runs } from '@ipp/db';
import { and, eq } from '@ipp/db/orm';
import { Hono } from 'hono';
import type { Ctx } from '../context';
import { type Env, parseBody, requireUser } from '../http/app';
import { conflict, notFound } from '../http/errors';
import { padForParticipant, wrongFormat } from '../pads/service';
import { toPublicRun } from '../runs/redact';
import { storedRun } from '../views';

export function runRoutes(ctx: Ctx) {
  const r = new Hono<Env>();

  r.post('/pads/:id/runs', async (c) => {
    const user = requireUser(c);
    const { pad } = await padForParticipant(ctx, c.req.param('id'), user.id);
    if (pad.format === 'quant') throw wrongFormat('code to run');
    if (pad.status !== 'active') throw conflict('pad_ended', 'This pad has ended');
    const body = await parseBody(c, CreateRunRequest);
    const run = await ctx.runs.create({
      userId: user.id,
      ...(pad.kind === 'room' ? { chargeUserId: pad.ownerId } : {}),
      ip: c.get('ip'),
      padId: pad.id,
      problemSlug: pad.problemSlug,
      body,
    });
    return c.json(run, 201);
  });

  async function runForMember(id: string, userId: string): Promise<typeof runs.$inferSelect> {
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound('Run');
    const [row] = await ctx.db
      .select({ run: runs })
      .from(runs)
      .innerJoin(padMembers, and(eq(padMembers.padId, runs.padId), eq(padMembers.userId, userId)))
      .where(eq(runs.id, id));
    if (!row) throw notFound('Run');
    return row.run;
  }

  r.get('/runs/:id', async (c) => {
    const user = requireUser(c);
    return c.json(toPublicRun(storedRun(await runForMember(c.req.param('id'), user.id))));
  });

  // For whoever may start one: a run holds up everyone in the pad, not only who started it.
  r.post('/runs/:id/cancel', async (c) => {
    const user = requireUser(c);
    const run = await runForMember(c.req.param('id'), user.id);
    const { pad } = await padForParticipant(ctx, run.padId, user.id);
    if (pad.status !== 'active') throw conflict('pad_ended', 'This pad has ended');
    const now = await ctx.runs.cancel(run.id);
    if (!now) throw notFound('Run');
    return c.json(now);
  });

  return r;
}
