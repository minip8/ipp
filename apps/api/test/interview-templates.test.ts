import {
  INTERVIEW_TEMPLATES_MAX,
  Interview,
  InterviewStart,
  InterviewTemplate,
} from '@ipp/contracts';
import { interviewTemplates } from '@ipp/db';
import { eq } from '@ipp/db/orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { saveTemplate } from '../src/interviews/templates';
import { Client, flushRedis, type Harness, startApi } from './helpers/harness';

let h: Harness;
const db = () => h.api.ctx.db;
const limits = () => h.api.ctx.config.limits.templateWrites;

beforeAll(async () => {
  await flushRedis();
  h = await startApi();
  limits().userBurst = { limit: 1000, windowSec: 60 };
});

afterAll(async () => {
  await h?.stop();
});

let ipSeq = 0;
async function account(name: string, withKey = false) {
  const c = new Client(h.base, `100.67.${Math.floor(ipSeq / 200)}.${(ipSeq++ % 200) + 1}`);
  const { id } = await c.signUp(name);
  if (withKey) await c.saveKey();
  return Object.assign(c, { userId: id });
}

const coding = (over: Record<string, unknown> = {}) => ({
  kind: 'coding',
  language: 'python',
  durationMin: 30,
  ...over,
});
const game = (durationMin = 10) => ({ kind: 'game', durationMin });

async function save(
  c: Client,
  name: string,
  over: { track?: string; stages?: unknown[] } = {},
): Promise<InterviewTemplate> {
  const res = await c.post('/api/interview-templates', {
    name,
    track: over.track ?? 'software',
    stages: over.stages ?? [coding()],
  });
  if (res.status !== 200) throw new Error(`save failed: ${res.status} ${res.text}`);
  return InterviewTemplate.parse(res.json);
}

async function list(c: Client): Promise<InterviewTemplate[]> {
  const res = await c.get('/api/interview-templates');
  if (res.status !== 200) throw new Error(`list failed: ${res.status} ${res.text}`);
  return InterviewTemplate.array().parse(res.json);
}

const rowsOf = (userId: string) =>
  db().select().from(interviewTemplates).where(eq(interviewTemplates.ownerId, userId));

describe('saving and listing', () => {
  it('refuses the same name saved twice at once, once', async () => {
    const c = await account('Racer');
    const body = { name: 'Twice', track: 'software', stages: [coding()] };
    const results = await Promise.all(
      Array.from({ length: 4 }, () => c.post('/api/interview-templates', body)),
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409, 409]);
    expect(results.filter((r) => r.status === 409).map((r) => r.json.error.code)).toEqual([
      'template_name_taken',
      'template_name_taken',
      'template_name_taken',
    ]);
    expect(await rowsOf(c.userId)).toHaveLength(1);
  });

  it('holds the limit when many saves race below the routes', async () => {
    const c = await account('TightRace');
    const stages = [{ kind: 'coding', language: 'python', durationMin: 30 } as const];
    for (let i = 0; i < INTERVIEW_TEMPLATES_MAX - 1; i++)
      await saveTemplate(h.api.ctx, c.userId, { name: `p${i}`, track: 'software', stages });
    const results = await Promise.allSettled(
      Array.from({ length: 8 }, (_, i) =>
        saveTemplate(h.api.ctx, c.userId, { name: `l${i}`, track: 'software', stages }),
      ),
    );
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(await rowsOf(c.userId)).toHaveLength(INTERVIEW_TEMPLATES_MAX);
  });
});

describe('access', () => {
  it('is the owner’s alone: anyone else gets 404 on every route', async () => {
    const owner = await account('TplOwner');
    const other = await account('TplOther');
    const t = await save(owner, 'Private');
    const path = `/api/interview-templates/${t.id}`;
    expect((await other.put(path, { name: 'Mine now' })).status).toBe(404);
    expect((await other.put(path, { stages: [game()] })).status).toBe(404);
    expect((await other.del(path)).status).toBe(404);
    expect(await list(other)).toEqual([]);
    const ids = ['not-an-id', '-'.repeat(36), '00000000-0000-0000-0000-000000000000'];
    for (const id of ids) {
      expect((await other.put(`/api/interview-templates/${id}`, { name: 'X' })).status).toBe(404);
      expect((await other.del(`/api/interview-templates/${id}`)).status).toBe(404);
    }
    expect(await list(owner)).toEqual([t]);
  });
});

describe('starting an interview from a saved plan', () => {
  it('starts through the interview route and is unaffected when the template goes', async () => {
    const c = await account('Starter', true);
    const t = await save(c, 'Two problems', {
      stages: [coding(), coding({ durationMin: 45 })],
    });
    const res = await c.post('/api/interviews', { track: t.track, stages: t.stages });
    expect(res.status).toBe(200);
    const { interview, padId } = InterviewStart.parse(res.json);
    expect(padId).not.toBeNull();
    expect(interview.stages.map((s) => s.stage)).toEqual(t.stages);

    expect(
      (await c.put(`/api/interview-templates/${t.id}`, { stages: [game()], name: 'Other' })).status,
    ).toBe(200);
    expect((await c.del(`/api/interview-templates/${t.id}`)).status).toBe(200);
    const after = await c.get(`/api/interviews/${interview.id}`);
    expect(after.status).toBe(200);
    const kept = Interview.parse(after.json);
    expect(kept.stages.map((s) => s.stage)).toEqual(t.stages);
    expect(kept.status).toBe('active');
    expect((await c.get(`/api/pads/${padId}`)).status).toBe(200);
  });
});
