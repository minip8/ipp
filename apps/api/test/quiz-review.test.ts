import { QuizAttempt, QuizTopicStats } from '@ipp/contracts';
import { quizStandaloneAnswers } from '@ipp/db';
import { and, eq, sql } from '@ipp/db/orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, flushRedis, type Harness, startApi } from './helpers/harness';

let h: Harness;
beforeAll(async () => {
  await flushRedis();
  h = await startApi();
});
afterAll(async () => h?.stop());

const RIGHT = {
  'tq-single': { type: 'single', choice: 'b' },
  'tq-multiple': { type: 'multiple', choices: ['a', 'c'] },
  'tq-output': { type: 'output', answer: { kind: 'output', output: '1 2\n3' } },
} as const;
const WRONG = {
  'tq-single': { type: 'single', choice: 'a' },
  'tq-multiple': { type: 'multiple', choices: ['a'] },
  'tq-output': { type: 'output', answer: { kind: 'undefined' } },
} as const;
type Id = keyof typeof RIGHT;

async function user(name: string) {
  const c = new Client(h.base, `100.103.0.${Math.floor(Math.random() * 250)}`);
  const { id: userId } = await c.signUp(name);
  return {
    c,
    /** Answers in the bank, `days` ago. */
    answer: async (id: Id, right: boolean, days: number) => {
      const response = (right ? RIGHT : WRONG)[id];
      expect((await c.post(`/api/quiz/questions/${id}/answers`, { response })).status).toBe(200);
      await h.api.ctx.db
        .update(quizStandaloneAnswers)
        .set({ answeredAt: sql`now() - make_interval(hours => ${days * 24})` })
        .where(
          and(eq(quizStandaloneAnswers.userId, userId), eq(quizStandaloneAnswers.questionId, id)),
        );
    },
    due: async () =>
      QuizTopicStats.array()
        .parse((await c.get('/api/quiz/topics')).json)
        .find((t) => t.slug === 'test-topic')?.due,
    review: (track = 'software') => c.post('/api/quiz/attempts', { review: track }),
  };
}

describe('the review queue', () => {
  it('holds missed answers after a day and correct ones after three weeks, missed ones first', async () => {
    const { answer, due, review } = await user('Reviewer');
    await answer('tq-single', true, 20);
    await answer('tq-multiple', false, 0.5);
    expect(await due()).toBe(0);
    const nothing = await review();
    expect(nothing.status).toBe(409);
    expect(nothing.json.error.code).toBe('nothing_due');

    await answer('tq-single', true, 40);
    await answer('tq-multiple', false, 2);
    await answer('tq-output', false, 3);
    expect(await due()).toBe(3);
    expect((await review('quant')).status).toBe(409);
    const res = await review();
    const attempt = QuizAttempt.parse(res.json);
    expect(attempt).toMatchObject({ mode: 'practice', topics: ['test-topic'], feedback: [] });
    expect(attempt.questions.map((q) => q.id)).toEqual(['tq-output', 'tq-multiple', 'tq-single']);
    expect(res.text).not.toContain('EXPLAIN-');
  });

  it('lets go of a question once it is answered again', async () => {
    const { c, answer, due, review } = await user('Again');
    await answer('tq-single', false, 5);
    const { id } = QuizAttempt.parse((await review()).json);
    await c.post(`/api/quiz/attempts/${id}/answers`, {
      questionId: 'tq-single',
      response: RIGHT['tq-single'],
    });
    expect(await due()).toBe(0);
  });

  it('says nothing about the answers of an exam still going', async () => {
    const { c, answer, due } = await user('Examinee');
    await answer('tq-single', false, 5);
    const exam = QuizAttempt.parse(
      (await c.post('/api/quiz/attempts', { topics: ['test-topic'], mode: 'exam' })).json,
    );
    await c.post(`/api/quiz/attempts/${exam.id}/answers`, {
      questionId: 'tq-single',
      response: RIGHT['tq-single'],
    });
    expect(await due()).toBe(1);
  });
});
