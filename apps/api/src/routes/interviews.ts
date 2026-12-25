import {
  AdvanceInterviewRequest,
  CreateInterviewRequest,
  type DeleteInterviewResponse,
  InterviewHistoryQuery,
} from '@ipp/contracts';
import { Hono } from 'hono';
import type { Ctx } from '../context';
import { type Env, parseBody, requireAccount } from '../http/app';
import { badRequest } from '../http/errors';
import { interviewHistory, interviewOverview } from '../interviews/history';
import {
  advanceInterview,
  createInterview,
  deleteInterview,
  endInterview,
  interviewOf,
  ownInterview,
  recentInterviewsOf,
} from '../interviews/service';

export function interviewRoutes(ctx: Ctx) {
  const r = new Hono<Env>();

  r.post('/interviews', async (c) => {
    const user = requireAccount(c);
    const body = await parseBody(c, CreateInterviewRequest);
    return c.json(await createInterview(ctx, user, body));
  });

  r.get('/interviews', async (c) => {
    const user = requireAccount(c);
    return c.json(await recentInterviewsOf(ctx, user.id));
  });

  // Before `/interviews/:id`, which would take their names for an id.
  r.get('/interviews/overview', async (c) => {
    const user = requireAccount(c);
    const query = InterviewHistoryQuery.pick({ track: true }).safeParse(c.req.query());
    if (!query.success) throw badRequest('Invalid query');
    return c.json(await interviewOverview(ctx, user.id, query.data.track));
  });

  r.get('/interviews/history', async (c) => {
    const user = requireAccount(c);
    const query = InterviewHistoryQuery.safeParse(c.req.query());
    if (!query.success) throw badRequest('Invalid query');
    return c.json(await interviewHistory(ctx, user.id, query.data));
  });

  r.get('/interviews/:id', async (c) => {
    const user = requireAccount(c);
    const row = await ownInterview(ctx, user.id, c.req.param('id'));
    return c.json(await interviewOf(ctx, row));
  });

  r.post('/interviews/:id/next', async (c) => {
    const user = requireAccount(c);
    const { from } = await parseBody(c, AdvanceInterviewRequest);
    return c.json(await advanceInterview(ctx, user.id, c.req.param('id'), from));
  });

  r.post('/interviews/:id/end', async (c) => {
    const user = requireAccount(c);
    return c.json(await endInterview(ctx, user.id, c.req.param('id')));
  });

  r.delete('/interviews/:id', async (c) => {
    const user = requireAccount(c);
    const id = c.req.param('id');
    await deleteInterview(ctx, user.id, id);
    const res: DeleteInterviewResponse = { interviewId: id };
    return c.json(res);
  });

  return r;
}
