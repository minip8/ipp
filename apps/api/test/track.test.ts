import { SetTrackResponse } from '@ipp/contracts';
import { quizTopics, user } from '@ipp/db';
import { eq } from '@ipp/db/orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_LIMITS } from '../src/config';
import { Client, flushRedis, type Harness, startApi } from './helpers/harness';

let h: Harness;
let ipCounter = 0;
const SHARED = {
  slug: 'track-shared',
  title: 'Shared topic',
  description: 'A fundamentals topic also shown in the Quant track',
  track: 'fundamentals' as const,
  also: ['quant' as const],
  position: 99,
};
beforeAll(async () => {
  await flushRedis();
  h = await startApi();
  await h.api.ctx.db.insert(quizTopics).values(SHARED).onConflictDoNothing();
});
afterAll(async () => {
  await h?.api.ctx.db.delete(quizTopics).where(eq(quizTopics.slug, SHARED.slug));
  await h?.stop();
});
beforeEach(() => {
  h.api.ctx.config.limits = structuredClone(DEFAULT_LIMITS);
});

const client = () => new Client(h.base, `198.51.102.${++ipCounter}`);
async function account(name: string) {
  const c = client();
  const { email, id } = await c.signUp(name);
  return Object.assign(c, { email, id });
}

describe('the site track', () => {
  it('is null until chosen, then the chosen one, and it lasts beyond the session', async () => {
    const c = await account('Tracy');
    expect((await c.get('/api/me')).json.user).toMatchObject({ id: c.id, track: null });

    const set = await c.put('/api/me/track', { track: 'quant' });
    expect(set.status).toBe(200);
    expect(set.json).toEqual({ track: 'quant' });
    expect(SetTrackResponse.parse(set.json)).toEqual({ track: 'quant' });
    expect((await c.get('/api/me')).json.user.track).toBe('quant');
    const [row] = await h.api.ctx.db
      .select({ track: user.track })
      .from(user)
      .where(eq(user.id, c.id));
    expect(row?.track).toBe('quant');

    expect((await c.put('/api/me/track', { track: 'software' })).json).toEqual({
      track: 'software',
    });
    expect((await c.post('/api/auth/sign-out', {})).status).toBe(200);
    const again = await c.post('/api/auth/sign-in/email', {
      email: c.email,
      password: 'correct horse battery',
    });
    expect(again.status).toBe(200);
    expect((await c.get('/api/me')).json).toEqual({
      user: {
        id: c.id,
        name: 'Tracy',
        email: c.email,
        image: null,
        guest: false,
        track: 'software',
      },
    });
  });
});
