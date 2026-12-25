import { QuizAttempt, QuizHistoryPage } from '@ipp/contracts';
import { quizAttempts } from '@ipp/db';
import { eq, sql } from '@ipp/db/orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, flushRedis, type Harness, startApi } from './helpers/harness';

let h: Harness;
beforeAll(async () => {
  await flushRedis();
  h = await startApi();
});
afterAll(async () => h?.stop());

const RIGHT = { questionId: 'tq-single', response: { type: 'single', choice: 'b' } };

async function exam(name: string, over: object = {}) {
  const c = new Client(h.base, `100.102.0.${Math.floor(Math.random() * 250)}`);
  await c.signUp(name);
  const res = await c.post('/api/quiz/attempts', {
    topics: ['test-topic'],
    mode: 'exam',
    minutesPerQuestion: 2,
    ...over,
  });
  expect(res.status, res.text).toBe(200);
  const attempt = QuizAttempt.parse(res.json);
  const path = `/api/quiz/attempts/${attempt.id}`;
  return {
    c,
    attempt,
    path,
    answer: (body: object = RIGHT) => c.post(`${path}/answers`, body),
    /** As if the exam had started `sec` seconds earlier than it did. */
    pass: (sec: number) =>
      h.api.ctx.db
        .update(quizAttempts)
        .set({ startedAt: sql`${quizAttempts.startedAt} - make_interval(secs => ${sec})` })
        .where(eq(quizAttempts.id, attempt.id)),
  };
}

describe('a timed exam', () => {
  it('allows its pace for each question it has, and only an exam has a limit', async () => {
    const { c, attempt } = await exam('Paced', { count: 30 });
    expect(attempt.timeLimitSec).toBe(attempt.questions.length * 120);
    expect(attempt.timeLeftMs).toBeGreaterThan(attempt.questions.length * 120_000 - 20_000);
    expect(attempt.timeLeftMs).toBeLessThanOrEqual(attempt.questions.length * 120_000);
    const practice = await c.post('/api/quiz/attempts', {
      topics: ['test-topic'],
      mode: 'practice',
      minutesPerQuestion: 2,
    });
    expect(practice.status).toBe(400);
  });

  it('takes answers until just after the deadline, then none, and ends at the deadline', async () => {
    const { c, attempt, path, answer, pass } = await exam('Late');
    const limit = attempt.timeLimitSec ?? 0;
    await pass(limit + 3);
    expect(QuizAttempt.parse((await c.get(path)).json)).toMatchObject({
      status: 'active',
      timeLeftMs: 0,
      feedback: [],
    });
    expect((await answer()).json).toEqual({ recorded: true });
    await pass(60);
    const late = await answer({
      questionId: 'tq-single',
      response: { type: 'single', choice: 'a' },
    });
    expect(late.status).toBe(409);
    expect(late.json.error.code).toBe('attempt_finished');

    const done = QuizAttempt.parse((await c.get(path)).json);
    expect(done).toMatchObject({ status: 'finished', timeLeftMs: null });
    expect(done.responses['tq-single']).toEqual(RIGHT.response);
    expect(done.score).toBeCloseTo(1 / attempt.questions.length);
    expect(Date.parse(done.finishedAt ?? '') - Date.parse(done.startedAt)).toBe(limit * 1000);
  });

  it('is finished in the history once its time is over', async () => {
    const { c, attempt, pass } = await exam('Closedlid');
    await pass((attempt.timeLimitSec ?? 0) + 3600);
    const active = await c.get('/api/quiz/history?track=software&status=active');
    expect(QuizHistoryPage.parse(active.json).items).toEqual([]);
    const all = QuizHistoryPage.parse((await c.get('/api/quiz/history?track=software')).json);
    expect(all.items).toEqual([
      expect.objectContaining({ id: attempt.id, status: 'finished', score: 0 }),
    ]);
  });

  it('has no limit when it asked for none', async () => {
    const { attempt, answer, pass } = await exam('Untimed', { minutesPerQuestion: undefined });
    expect(attempt).toMatchObject({ timeLimitSec: null, timeLeftMs: null });
    await pass(30 * 86_400);
    expect((await answer()).json).toEqual({ recorded: true });
  });

  it('opened by several requests at once, ends once', async () => {
    const { c, attempt, path, answer, pass } = await exam('Together');
    await answer();
    await pass((attempt.timeLimitSec ?? 0) + 60);
    const views = await Promise.all([
      c.get(path),
      c.get(path),
      c.post(`${path}/finish`),
      c.get(path),
    ]);
    const ends = views.map((v) => QuizAttempt.parse(v.json));
    expect(new Set(ends.map((e) => `${e.status} ${e.score} ${e.finishedAt}`)).size).toBe(1);
    expect(ends[0]).toMatchObject({ status: 'finished' });
  });

  it('counts every answer it accepted, also one sent while it is being finished', async () => {
    for (let i = 0; i < 8; i++) {
      const { c, attempt, path, answer } = await exam(`Racer${i}`);
      const [sent] = await Promise.all([answer(), c.post(`${path}/finish`)]);
      expect([200, 409]).toContain(sent.status);
      const done = QuizAttempt.parse((await c.get(path)).json);
      expect('tq-single' in done.responses).toBe(sent.status === 200);
      expect(done.score).toBeCloseTo(sent.status === 200 ? 1 / attempt.questions.length : 0);
    }
  });
});
