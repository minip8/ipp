import { CreateAssessmentRequest } from '@ipp/contracts';
import { Hono } from 'hono';
import {
  assessmentOf,
  assessmentsOf,
  createAssessment,
  endAssessment,
} from '../assessments/service';
import type { Ctx } from '../context';
import { type Env, parseBody, requireAccount } from '../http/app';

export function assessmentRoutes(ctx: Ctx) {
  const r = new Hono<Env>();

  r.post('/assessments', async (c) => {
    const user = requireAccount(c);
    const body = await parseBody(c, CreateAssessmentRequest);
    return c.json(await createAssessment(ctx, user, body));
  });

  r.get('/assessments', async (c) => {
    const user = requireAccount(c);
    return c.json(await assessmentsOf(ctx, user.id));
  });

  r.get('/assessments/:id', async (c) => {
    const user = requireAccount(c);
    return c.json(await assessmentOf(ctx, user.id, c.req.param('id')));
  });

  r.post('/assessments/:id/end', async (c) => {
    const user = requireAccount(c);
    return c.json(await endAssessment(ctx, user.id, c.req.param('id')));
  });

  return r;
}
