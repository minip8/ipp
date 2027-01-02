import {
  AnswerFeedback,
  QuizAttempt,
  QuizBank,
  QuizBankQuestion,
  QuizQuestion,
  QuizSearchResults,
} from '@ipp/contracts';
import { quizAttempts, quizQuestions } from '@ipp/db';
import { eq } from '@ipp/db/orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, FakeInterviewer, flushRedis, type Harness, startApi } from './helpers/harness';

let h: Harness;
let fake: FakeInterviewer;

const INACTIVE = QuizQuestion.parse({
  id: 'tq-retired',
  topic: 'test-topic',
  subtopic: 'basics',
  difficulty: 'easy',
  type: 'single',
  prompt: 'Retired',
  explanation: 'EXPLAIN-RETIRED',
  choices: [
    { id: 'a', text: 'A' },
    { id: 'b', text: 'B' },
  ],
  answer: 'a',
});

beforeAll(async () => {
  await flushRedis();
  fake = new FakeInterviewer();
  h = await startApi({ fake });
  await h.api.ctx.db
    .insert(quizQuestions)
    .values({
      id: INACTIVE.id,
      topic: INACTIVE.topic,
      subtopic: INACTIVE.subtopic,
      difficulty: INACTIVE.difficulty,
      type: INACTIVE.type,
      data: INACTIVE,
      active: false,
    })
    .onConflictDoNothing();
});
afterAll(async () => {
  await h?.api.ctx.db.delete(quizQuestions).where(eq(quizQuestions.id, INACTIVE.id));
  await h?.stop();
});

const LEAKS = [
  'EXPLAIN-',
  'REFERENCE-SHORT',
  '"answer"',
  'correctAnswer',
  'keyPoints',
  'destructor releases',
];
const noLeak = (s: string) => {
  for (const l of LEAKS) expect(s).not.toContain(l);
};

const RIGHT = {
  'tq-single': { type: 'single', choice: 'b' },
  'tq-multiple': { type: 'multiple', choices: ['c', 'a'] },
  'tq-output': { type: 'output', answer: { kind: 'output', output: '  1   2\n3\n' } },
  'tq-short': { type: 'short', text: 'Resources are released in destructors.' },
} as const;
const WRONG_SINGLE = { type: 'single', choice: 'a' } as const;

async function user(name: string, withKey = true) {
  const c = new Client(h.base, `100.101.0.${Math.floor(Math.random() * 250)}`);
  await c.signUp(name);
  if (withKey) await c.saveKey();
  return c;
}

const answer = (c: Client, id: string, response: unknown) =>
  c.post(`/api/quiz/questions/${id}/answers`, { response });

async function bank(c: Client) {
  const res = await c.get('/api/quiz/topics/test-topic/questions');
  expect(res.status).toBe(200);
  const parsed = QuizBank.parse(res.json);
  return {
    text: res.text,
    status: Object.fromEntries(parsed.items.map((i) => [i.question.id, i.status])),
    items: parsed.items,
  };
}

async function topicStats(c: Client) {
  return (await c.get('/api/quiz/topics')).json[0] as { answered: number; accuracy: number | null };
}

describe('question bank', () => {
  it('grades like attempts do and lets the user answer again', async () => {
    const c = await user('Answerer');
    const wrong = await answer(c, 'tq-single', WRONG_SINGLE);
    expect(wrong.status).toBe(200);
    expect(AnswerFeedback.parse(wrong.json)).toMatchObject({
      questionId: 'tq-single',
      correct: false,
      score: 0,
      correctAnswer: 'b',
      explanation: 'EXPLAIN-SINGLE',
      gradedBy: 'auto',
      needsSelfGrade: false,
    });
    const partial = await answer(c, 'tq-multiple', { type: 'multiple', choices: ['a'] });
    expect(partial.json).toMatchObject({ correct: false, score: 0.5 });
    const out = await answer(c, 'tq-output', RIGHT['tq-output']);
    expect(out.json).toMatchObject({
      correct: true,
      score: 1,
      correctAnswer: { kind: 'output', output: '1 2\n3' },
    });
    const short = await answer(c, 'tq-short', RIGHT['tq-short']);
    expect(short.json).toMatchObject({
      gradedBy: 'ai',
      score: 0.9,
      correct: true,
      feedback: 'Covered the key point.',
      correctAnswer: 'REFERENCE-SHORT',
    });

    let b = await bank(c);
    expect(b.status).toEqual({
      'tq-single': 'incorrect',
      'tq-multiple': 'partial',
      'tq-output': 'correct',
      'tq-short': 'correct',
    });
    expect(b.items.find((i) => i.question.id === 'tq-multiple')?.score).toBe(0.5);
    noLeak(b.text);

    const detail = QuizBankQuestion.parse((await c.get('/api/quiz/questions/tq-single')).json);
    expect(detail.response).toEqual(WRONG_SINGLE);
    expect(detail.feedback).toMatchObject({ correctAnswer: 'b', explanation: 'EXPLAIN-SINGLE' });

    const again = await answer(c, 'tq-single', RIGHT['tq-single']);
    expect(again.json).toMatchObject({ correct: true, score: 1 });
    b = await bank(c);
    expect(b.status['tq-single']).toBe('correct');
    const redo = QuizBankQuestion.parse((await c.get('/api/quiz/questions/tq-single')).json);
    expect(redo.response).toEqual(RIGHT['tq-single']);

    const other = await user('Stranger', false);
    expect(Object.values((await bank(other)).status)).toEqual([
      'unanswered',
      'unanswered',
      'unanswered',
      'unanswered',
    ]);
  });

  it('status and stats combine attempt and question-bank answers', async () => {
    const c = await user('Mixer');
    const practice = QuizAttempt.parse(
      (await c.post('/api/quiz/attempts', { topics: ['test-topic'], count: 4 })).json,
    );
    await c.post(`/api/quiz/attempts/${practice.id}/answers`, {
      questionId: 'tq-single',
      response: RIGHT['tq-single'],
    });
    expect((await bank(c)).status['tq-single']).toBe('correct');
    const fromAttempt = QuizBankQuestion.parse((await c.get('/api/quiz/questions/tq-single')).json);
    expect(fromAttempt.response).toEqual(RIGHT['tq-single']);
    expect(fromAttempt.feedback?.explanation).toBe('EXPLAIN-SINGLE');

    await answer(c, 'tq-single', WRONG_SINGLE);
    expect((await bank(c)).status['tq-single']).toBe('incorrect');

    const exam = QuizAttempt.parse(
      (await c.post('/api/quiz/attempts', { topics: ['test-topic'], count: 4, mode: 'exam' })).json,
    );
    await c.post(`/api/quiz/attempts/${exam.id}/answers`, {
      questionId: 'tq-multiple',
      response: RIGHT['tq-multiple'],
    });
    expect((await bank(c)).status['tq-multiple']).toBe('unanswered');
    const hidden = await c.get('/api/quiz/questions/tq-multiple');
    expect(hidden.json).toMatchObject({ status: 'unanswered', response: null, feedback: null });
    noLeak(hidden.text);
    await c.post(`/api/quiz/attempts/${exam.id}/finish`);
    expect((await bank(c)).status['tq-multiple']).toBe('correct');

    await answer(c, 'tq-output', RIGHT['tq-output']);
    const stats = await topicStats(c);
    expect(stats.answered).toBe(3);
    expect(stats.accuracy).toBeCloseTo(2 / 3, 5);

    const me = (await c.get('/api/me')).json.user.id as string;
    const attempts = await h.api.ctx.db
      .select({ id: quizAttempts.id })
      .from(quizAttempts)
      .where(eq(quizAttempts.userId, me));
    expect(attempts).toHaveLength(2);
  });

  it('search reads what the browser may see, on the track asked for, and nothing else', async () => {
    const c = await user('Searcher', false);
    const search = async (q: string, track = 'software') => {
      const res = await c.get(`/api/quiz/search?${new URLSearchParams({ q, track })}`);
      expect(res.status, res.text).toBe(200);
      noLeak(res.text);
      return QuizSearchResults.parse(res.json).topics.flatMap((t) => t.questions.map((x) => x.id));
    };
    expect(await search('pick')).toEqual(['tq-multiple', 'tq-single']);
    expect(await search('  AND   pick ')).toEqual(['tq-multiple']);
    expect(await search('puts')).toEqual(['tq-output']);
    expect(await search('basics')).toHaveLength(4);
    expect(await search('optiver')).toEqual(['tq-short']);
    expect(await search('optiver pick')).toEqual([]);
    expect(await search('basics', 'quant')).toEqual([]);
    expect(await search('retired')).toEqual([]);
    for (const secret of ['EXPLAIN-', 'REFERENCE', 'destructor', '"answer"', 'keyPoints', '%', '_'])
      expect(await search(secret), secret).toEqual([]);
    expect((await c.get('/api/quiz/search?track=software&q=%20')).status).toBe(400);
  });
});
