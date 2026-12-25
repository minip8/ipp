import { AnswerFeedback, QuizAttempt, QuizBankQuestion, QuizQuestion } from '@ipp/contracts';
import { quizAttempts, quizQuestions, quizStandaloneAnswers, quizTopics } from '@ipp/db';
import { arrayOverlaps, eq, inArray } from '@ipp/db/orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, FakeInterviewer, flushRedis, type Harness, startApi } from './helpers/harness';

let h: Harness;
let fake: FakeInterviewer;

const TOPIC = 'nq-topic';
const base = { topic: TOPIC, subtopic: 'odds', difficulty: 'easy', tags: [] } as const;
const SECRET = ['HINT-SECRET', 'FOLLOWUP-SECRET'];
const extras = (id: string) => ({
  hints: [`HINT-SECRET ${id} gentle`, `HINT-SECRET ${id} stronger`],
  followUps: [`FOLLOWUP-SECRET ${id}`],
});

const QUESTIONS = [
  QuizQuestion.parse({
    ...base,
    id: 'nq-frac',
    type: 'numeric',
    prompt: 'Two dice: the chance of a sum of 6?',
    explanation: 'EXPLAIN-FRAC',
    answer: '5/36',
    ...extras('nq-frac'),
  }),
  QuizQuestion.parse({
    ...base,
    id: 'nq-count',
    type: 'numeric',
    prompt: 'How many handshakes?',
    explanation: 'EXPLAIN-COUNT',
    answer: 45,
    unit: 'handshakes',
  }),
  QuizQuestion.parse({
    ...base,
    id: 'nq-tol',
    type: 'numeric',
    prompt: 'The chance nobody gets their own hat back?',
    explanation: 'EXPLAIN-TOL',
    answer: '0.367879',
    answerText: '$1/e \\approx 0.368$',
    tolerance: { abs: 0.01 },
  }),
  QuizQuestion.parse({
    ...base,
    id: 'nq-short',
    type: 'short',
    prompt: 'Why is the expected number of fixed points 1?',
    explanation: 'EXPLAIN-NQ-SHORT',
    reference: 'REFERENCE-NQ',
    keyPoints: ['KEYPOINT-NQ linearity'],
    ...extras('nq-short'),
  }),
];
const OLD_SHORT = {
  ...base,
  id: 'nq-old-short',
  type: 'short',
  prompt: 'Old short',
  explanation: 'EXPLAIN-OLD',
  reference: 'REFERENCE-OLD',
  keyPoints: ['k'],
} as unknown as QuizQuestion;
const IDS = [...QUESTIONS.map((q) => q.id), OLD_SHORT.id];

beforeAll(async () => {
  await flushRedis();
  fake = new FakeInterviewer();
  h = await startApi({ fake });
  const { db } = h.api.ctx;
  await db.insert(quizTopics).values({
    slug: TOPIC,
    title: 'Numeric topic',
    description: 'For the numeric tests',
    track: 'quant',
    position: 5,
  });
  await db.insert(quizQuestions).values(
    [...QUESTIONS, OLD_SHORT].map((x) => ({
      id: x.id,
      topic: x.topic,
      subtopic: x.subtopic,
      difficulty: x.difficulty,
      type: x.type,
      data: x,
    })),
  );
});
afterAll(async () => {
  const db = h?.api.ctx.db;
  if (db) {
    await db.delete(quizAttempts).where(arrayOverlaps(quizAttempts.topics, [TOPIC]));
    await db.delete(quizStandaloneAnswers).where(inArray(quizStandaloneAnswers.questionId, IDS));
    await db.delete(quizQuestions).where(inArray(quizQuestions.id, IDS));
    await db.delete(quizTopics).where(eq(quizTopics.slug, TOPIC));
  }
  await h?.stop();
});

async function user(name: string, withKey = false) {
  const c = new Client(h.base, `100.100.2.${Math.floor(Math.random() * 250)}`);
  await c.signUp(name);
  if (withKey) await c.saveKey();
  return c;
}

const noSecret = (text: string) => {
  for (const s of SECRET) expect(text).not.toContain(s);
};
const numeric = (value: string) => ({ type: 'numeric', value });

const CASES: [string, string, boolean][] = [
  ['nq-frac', '5/36', true],
  ['nq-frac', '10 / 72', true],
  ['nq-frac', '0.139', true],
  ['nq-frac', '13.9%', true],
  ['nq-frac', '0.14', false],
  ['nq-frac', '14/100', false],
  ['nq-count', '45', true],
  ['nq-count', '45.0', true],
  ['nq-count', '45.1', false],
  ['nq-count', '44.99', false],
  ['nq-tol', '0.37', true],
  ['nq-tol', '0.36', true],
  ['nq-tol', '3/8', true],
  ['nq-tol', '0.35', false],
];

describe('numeric questions in the question bank', () => {
  it('grades each typed value, right or wrong, and reveals the answer only after', async () => {
    const c = await user('Bank');
    const before = await c.get('/api/quiz/questions/nq-count');
    const q = QuizBankQuestion.parse(before.json);
    expect(q.question).toMatchObject({ type: 'numeric', unit: 'handshakes', choices: null });
    expect(q.feedback).toBeNull();
    expect(before.text).not.toContain('EXPLAIN-COUNT');
    expect(before.text).not.toContain('"answer"');

    for (const [id, value, right] of CASES) {
      const res = await c.post(`/api/quiz/questions/${id}/answers`, { response: numeric(value) });
      expect(res.status, `${id} ${value}`).toBe(200);
      const fb = AnswerFeedback.parse(res.json);
      expect([id, value, fb.correct, fb.score], `${id} ${value}`).toEqual([
        id,
        value,
        right,
        right ? 1 : 0,
      ]);
      expect(fb).toMatchObject({ gradedBy: 'auto', needsSelfGrade: false });
      // Only the value that three figures would have made right is said to be close.
      expect(fb.feedback !== null, `${id} ${value}`).toBe(id === 'nq-frac' && value === '0.14');
    }

    const tol = QuizBankQuestion.parse((await c.get('/api/quiz/questions/nq-tol')).json);
    expect(tol.feedback?.correctAnswer).toBe('$1/e \\approx 0.368$');
    expect(tol.response).toEqual(numeric('0.35'));
    expect(tol.status).toBe('incorrect');
    const frac = QuizBankQuestion.parse((await c.get('/api/quiz/questions/nq-frac')).json);
    expect(frac.feedback).toMatchObject({ correctAnswer: '5/36', explanation: 'EXPLAIN-FRAC' });
    const count = QuizBankQuestion.parse((await c.get('/api/quiz/questions/nq-count')).json);
    expect(count.feedback?.correctAnswer).toBe('45');
  });
});

describe('an over-rounded number in an exam', () => {
  it('is said to be close only once the exam is finished', async () => {
    const c = await user('Rounded');
    const { id } = QuizAttempt.parse(
      (await c.post('/api/quiz/attempts', { topics: [TOPIC], mode: 'exam', count: 10 })).json,
    );
    const answer = { questionId: 'nq-frac', response: numeric('0.14') };
    expect((await c.post(`/api/quiz/attempts/${id}/answers`, answer)).json).toEqual({
      recorded: true,
    });
    expect((await c.get(`/api/quiz/attempts/${id}`)).text).not.toContain('Close');
    const done = QuizAttempt.parse((await c.post(`/api/quiz/attempts/${id}/finish`)).json);
    const fb = done.feedback.find((f) => f.questionId === 'nq-frac');
    expect(fb).toMatchObject({ correct: false, feedback: expect.stringContaining('Close') });
  });
});

describe('interviewer material never reaches the browser', () => {
  it('for a short and a numeric question, before and after answering', async () => {
    const c = await user('Snoop', true);
    fake.gradeCalls = [];
    const seen: string[] = [];
    const fetch = async (path: string) => {
      const res = await c.get(path);
      expect(res.status, path).toBe(200);
      seen.push(res.text);
      return res;
    };
    const reads = async () => {
      await fetch(`/api/quiz/topics/${TOPIC}/questions`);
      await fetch('/api/quiz/questions/nq-short');
      await fetch('/api/quiz/questions/nq-frac');
      await fetch('/api/quiz/topics');
      await fetch('/api/quiz/roadmap');
    };
    await reads();
    for (const [id, response] of [
      ['nq-short', { type: 'short', text: 'Linearity of expectation.' }],
      ['nq-frac', numeric('5/36')],
    ] as const) {
      const res = await c.post(`/api/quiz/questions/${id}/answers`, { response });
      expect(res.status).toBe(200);
      seen.push(res.text);
    }
    await reads();
    const answered = QuizBankQuestion.parse(JSON.parse(seen.at(-4) ?? 'null'));
    expect(answered.feedback).toMatchObject({ correctAnswer: 'REFERENCE-NQ', gradedBy: 'ai' });
    for (const text of seen) noSecret(text);
    expect(fake.gradeCalls[0]).toMatchObject(extras('nq-short'));
  });
});
