import {
  gameBooks,
  gameReview,
  gameSolution,
  gameStats,
  gameView,
  type Pad,
  Playback,
  QUANT_PATHS,
  QuantGame,
  type QuantGameMove,
  type QuantRoundState,
  QuantRoundView,
  type QuantStep,
  QuizQuestion,
  Report,
  type ServerEvent,
} from '@ipp/contracts';
import {
  aiUsage,
  interviewerNotes,
  messages,
  pads,
  quantGames,
  quantRoundAnswers,
  quantRounds,
  quizQuestions,
  quizStandaloneAnswers,
  quizTopics,
  reports,
  timelineEvents,
} from '@ipp/db';
import { and, asc, eq, inArray, like } from '@ipp/db/orm';
import { QUANT_MESSAGES } from '@ipp/interviewer';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eligiblePathQuestions } from '../src/quant/assemble';
import { finishRound } from '../src/quant/round';
import { sweepQuantRounds } from '../src/quant/sweeper';
import {
  Client,
  EventSocket,
  FakeInterviewer,
  flushRedis,
  type Harness,
  sleep,
  startApi,
  until,
} from './helpers/harness';

const QUANT_TOPICS = [
  { slug: 'probability', title: 'Probability', description: 'quant round tests', track: 'quant' },
  { slug: 'brainteasers', title: 'Brainteasers', description: 'quant round tests', track: 'quant' },
] as const;
const topicTitle = (slug: string | undefined) => QUANT_TOPICS.find((t) => t.slug === slug)?.title;

const ANSWER_MARK = '0.000271828';
function quantQuestion(
  k: number,
  topic: string,
  difficulty: 'easy' | 'medium' | 'hard',
  type: 'short' | 'numeric',
  extras: { hints?: string[]; followUps?: string[]; active?: boolean } = {},
) {
  const base = {
    id: `qround-${k}`,
    topic,
    subtopic: `sub-${k}`,
    difficulty,
    tags: [],
    prompt: `What is the value of puzzle ${k}? [P${k}X]`,
    explanation: `EXPLAIN-${k}`,
    hints: extras.hints ?? [`HINT-${k}-A`, `HINT-${k}-B`],
    followUps: extras.followUps ?? [`FOLLOWUP-${k}`],
  };
  return type === 'short'
    ? { ...base, type, reference: `REFERENCE-${k}`, keyPoints: [`KEYPOINT-${k}`] }
    : {
        ...base,
        type,
        answer: `${ANSWER_MARK}${k}`,
        ...(k % 2 === 0 ? { answerText: `ANSWERTEXT-${k}` } : {}),
        ...(k % 3 === 0 ? { unit: 'dollars' } : {}),
      };
}

const LAYOUT = [
  ['easy', 'short'],
  ['easy', 'numeric'],
  ['medium', 'short'],
  ['medium', 'numeric'],
  ['medium', 'short'],
  ['hard', 'numeric'],
  ['hard', 'short'],
] as const;

const ELIGIBLE = QUANT_TOPICS.flatMap((t, ti) =>
  LAYOUT.map(([d, type], i) => quantQuestion(ti * 10 + i + 1, t.slug, d, type)),
);
const INELIGIBLE = [
  quantQuestion(90, 'probability', 'easy', 'numeric', { hints: [], followUps: [] }),
  {
    id: 'qround-91',
    topic: 'probability',
    subtopic: 'sub-91',
    difficulty: 'easy',
    tags: [],
    type: 'single',
    prompt: 'Pick one [P91X]',
    explanation: 'EXPLAIN-91',
    choices: [
      { id: 'a', text: 'A' },
      { id: 'b', text: 'B' },
    ],
    answer: 'a',
  },
];
const INACTIVE = quantQuestion(92, 'brainteasers', 'easy', 'short');
const ALL_FIXTURES = [...ELIGIBLE, ...INELIGIBLE, INACTIVE];
const promptMark = (prompt: string) => /\[P\d+X\]/.exec(prompt)?.[0] ?? prompt;

const ALWAYS_SECRET = [
  'qround',
  'EXPLAIN-',
  'REFERENCE-',
  'KEYPOINT-',
  'HINT-',
  'FOLLOWUP-',
  'ANSWERTEXT-',
  ANSWER_MARK,
  'VERDICT-SUMMARY',
  'LATE-VERDICT',
  'PRIVATE-NOTE',
  '"questionId"',
  '"verdict"',
  '"hintRungs"',
  '"subtopic"',
  '"nudgedAt"',
  '"hintsAvailable"',
  '"followUpAsked"',
  '"score"',
];

let h: Harness;
let fake: FakeInterviewer;
beforeAll(async () => {
  await flushRedis();
  fake = new FakeInterviewer();
  h = await startApi({ fake });
  const db = h.api.ctx.db;
  await db
    .insert(quizTopics)
    .values([...QUANT_TOPICS])
    .onConflictDoNothing();
  for (const raw of ALL_FIXTURES) {
    const q = QuizQuestion.parse(raw);
    await db
      .insert(quizQuestions)
      .values({
        id: q.id,
        topic: q.topic,
        subtopic: q.subtopic,
        difficulty: q.difficulty,
        type: q.type,
        data: q,
        active: q.id !== INACTIVE.id,
      })
      .onConflictDoNothing();
  }
});
afterAll(async () => {
  const db = h?.api.ctx.db;
  if (db) {
    const ids = ALL_FIXTURES.map((q) => q.id);
    await db.delete(quantRoundAnswers).where(inArray(quantRoundAnswers.questionId, ids));
    await db.delete(quizStandaloneAnswers).where(inArray(quizStandaloneAnswers.questionId, ids));
    await db.delete(quizQuestions).where(inArray(quizQuestions.id, ids));
    await db.delete(quizTopics).where(
      inArray(
        quizTopics.slug,
        QUANT_TOPICS.map((t) => t.slug),
      ),
    );
  }
  await h?.stop();
});

const db = () => h.api.ctx.db;
let ipSeq = 0;

async function account(name: string, withKey = true) {
  const c = new Client(h.base, `100.65.${Math.floor(ipSeq / 200)}.${(ipSeq++ % 200) + 1}`);
  const { id } = await c.signUp(name);
  if (withKey) await c.saveKey();
  return Object.assign(c, { userId: id });
}

async function createRound(
  c: Client,
  body: Record<string, unknown> = { path: 'trader', durationMin: 20 },
): Promise<Pad> {
  const res = await c.post('/api/pads/quant', body);
  if (res.status !== 200) throw new Error(`creating the round failed: ${res.status} ${res.text}`);
  return res.json as Pad;
}

async function roundRow(padId: string) {
  const [row] = await db().select().from(quantRounds).where(eq(quantRounds.padId, padId));
  if (!row) throw new Error('no round');
  return row;
}

async function setState(padId: string, edit: (s: QuantRoundState) => void) {
  const row = await roundRow(padId);
  const state = structuredClone(row.state);
  edit(state);
  await db().update(quantRounds).set({ state }).where(eq(quantRounds.padId, padId));
}

async function openEvents(c: Client, padId: string) {
  return EventSocket.open(`${h.wsBase}/ws/pads/${padId}?ticket=${await c.ticket(padId)}`);
}

async function manual<T>(fn: () => Promise<T>): Promise<T> {
  fake.quantAutoStart = false;
  try {
    return await fn();
  } finally {
    fake.quantAutoStart = true;
  }
}

const label = (e: ServerEvent) =>
  e.type === 'message.created'
    ? `${e.message.role}:${e.message.intent ?? 'chat'}`
    : e.type === 'round.updated'
      ? `round:${e.round.version}`
      : e.type;

async function stepEvents(s: EventSocket, mark: number, version: number) {
  await s.waitFor('round.updated', (e) => e.round.version === version);
  const events = s.events.slice(mark);
  const end = events.findIndex((e) => e.type === 'round.updated' && e.round.version === version);
  return events
    .slice(0, end + 1)
    .filter((e) => e.type === 'message.created' || e.type === 'round.updated');
}

async function expectNoLeak(padId: string, texts: string[]) {
  const row = await roundRow(padId);
  const posed = new Set(
    row.state.questions.filter((q) => q.posedAt !== null).map((q) => promptMark(q.prompt)),
  );
  const forbidden = [
    ...ALWAYS_SECRET,
    ...ALL_FIXTURES.map((q) => promptMark(q.prompt)).filter((m) => !posed.has(m)),
  ];
  for (const text of texts)
    for (const f of forbidden)
      expect(text.includes(f), `${f} leaked in ${text.slice(0, 300)}`).toBe(false);
}

async function httpTexts(c: Client, padId: string) {
  const [detail, list, playback, report] = await Promise.all([
    c.get(`/api/pads/${padId}`),
    c.get('/api/pads'),
    c.get(`/api/pads/${padId}/playback`),
    c.get(`/api/pads/${padId}/report`),
  ]);
  expect(detail.status).toBe(200);
  expect(report.status).toBe(409);
  expect(report.json.error.code).toBe('pad_active');
  return [detail.text, list.text, playback.text, report.text];
}

describe('creating a quant round', () => {
  it('makes a practice pad of format quant with its round, in one go', async () => {
    const c = await account('Quant');
    const res = await c.post('/api/pads/quant', {
      path: 'trader',
      durationMin: 30,
      interviewer: { style: 'tough', proactivity: 'high', voice: true, enabled: false },
    });
    expect(res.status).toBe(200);
    const pad = res.json as Pad;
    expect(pad).toMatchObject({
      ownerId: c.userId,
      kind: 'practice',
      format: 'quant',
      problemSlug: null,
      language: 'python',
      status: 'active',
      durationMin: 30,
      title: 'Trader quant round',
      interviewer: { enabled: true, style: 'tough', proactivity: 'high', voice: true },
    });
    expect(pad.shareToken).toEqual(expect.any(String));

    const row = await roundRow(pad.id);
    expect(row.version).toBe(0);
    expect(row.state).toMatchObject({ path: 'trader', durationMin: 30, current: -1 });
    expect(row.state.questions.map((q) => q.difficulty)).toEqual([
      'easy',
      'medium',
      'medium',
      'hard',
    ]);
    const eligible = new Map(ELIGIBLE.map((q) => [q.id, q]));
    for (const q of row.state.questions) {
      const bank = eligible.get(q.questionId);
      expect(bank, q.questionId).toBeDefined();
      expect(q.prompt).toBe(bank?.prompt);
      expect(q.hintsAvailable).toBe(2);
      expect(q.unit).toBe(bank && 'unit' in bank ? bank.unit : null);
      expect(q).toMatchObject({ posedAt: null, closedAt: null, verdict: null, hintRungs: [] });
    }
    expect(row.state.questions.some((q) => eligible.get(q.questionId)?.type === 'short')).toBe(
      true,
    );
    expect(row.state.questions.some((q) => eligible.get(q.questionId)?.type === 'numeric')).toBe(
      true,
    );

    const detail = await c.get(`/api/pads/${pad.id}`);
    expect(detail.json.problem).toBeNull();
    expect(detail.json.runs).toEqual([]);
    expect(detail.json.round).toEqual({
      mode: 'ai',
      pause: null,
      pausedMs: 0,
      path: 'trader',
      subject: 'quant',
      total: 4,
      phase: 'pending',
      questions: [],
      version: 0,
    });
    const list = await c.get('/api/pads');
    expect(list.json.find((p: { id: string }) => p.id === pad.id)).toMatchObject({
      format: 'quant',
      kind: 'practice',
      problemSlug: null,
      problemTitle: null,
      quantPath: 'trader',
    });
    await expectNoLeak(pad.id, [res.text, detail.text, list.text]);

    const short = await createRound(c, { path: 'researcher', durationMin: 20, title: ' Mine ' });
    expect(short.title).toBe('Mine');
    expect((await roundRow(short.id)).state.questions).toHaveLength(3);
    const long = await createRound(c, { path: 'trader', durationMin: 45 });
    expect((await roundRow(long.id)).state.questions.map((q) => q.difficulty)).toEqual([
      'easy',
      'medium',
      'medium',
      'medium',
      'hard',
      'hard',
    ]);
  });

  it('never draws from a fundamentals topic that also shows in the Quant track', async () => {
    const shared = LAYOUT.map(([d, type], i) => quantQuestion(70 + i, 'python', d, type));
    await db()
      .insert(quizTopics)
      .values({
        slug: 'python',
        title: 'Python',
        description: 'shown in both tracks',
        track: 'fundamentals',
        also: ['quant'],
      })
      .onConflictDoNothing();
    for (const raw of shared) {
      const q = QuizQuestion.parse(raw);
      await db().insert(quizQuestions).values({
        id: q.id,
        topic: q.topic,
        subtopic: q.subtopic,
        difficulty: q.difficulty,
        type: q.type,
        data: q,
      });
    }
    try {
      const ids = new Set(shared.map((q) => q.id));
      for (const path of QUANT_PATHS)
        expect((await eligiblePathQuestions(h.api.ctx, path)).filter((q) => ids.has(q.id))).toEqual(
          [],
        );
      const c = await account('Shared');
      for (let i = 0; i < 3; i++) {
        for (const path of QUANT_PATHS) {
          const pad = await createRound(c, { path, durationMin: 20 });
          for (const q of (await roundRow(pad.id)).state.questions)
            expect(ids.has(q.questionId), q.questionId).toBe(false);
        }
      }
    } finally {
      await db()
        .delete(quizQuestions)
        .where(
          inArray(
            quizQuestions.id,
            shared.map((q) => q.id),
          ),
        );
      await db().delete(quizTopics).where(eq(quizTopics.slug, 'python'));
    }
  });

  it('refuses without a usable key, a guest, a bad body, and when the pool is too small', async () => {
    const before = (await db().select({ id: pads.id }).from(pads).where(eq(pads.format, 'quant')))
      .length;
    const noKey = await account('NoKey', false);
    const res = await noKey.post('/api/pads/quant', { path: 'trader' });
    expect(res.status).toBe(409);
    expect(res.json.error.code).toBe('ai_key_missing');

    const anon = new Client(h.base);
    expect((await anon.post('/api/pads/quant', { path: 'trader' })).status).toBe(401);

    const host = await account('Host');
    const room = (await host.post('/api/pads', { kind: 'room', blank: true, language: 'python' }))
      .json;
    const guest = new Client(h.base, '100.66.0.1');
    expect(
      (await guest.post('/api/pads/join-guest', { shareToken: room.shareToken, name: 'Gus' }))
        .status,
    ).toBe(200);
    const g = await guest.post('/api/pads/quant', { path: 'trader' });
    expect(g.status).toBe(403);
    expect(g.json.error.code).toBe('account_required');

    const c = await account('Bad');
    for (const body of [
      { path: 'quant' },
      { path: 'trader', durationMin: 25 },
      { path: 'trader', title: 'x'.repeat(121) },
      {},
    ]) {
      const r = await c.post('/api/pads/quant', body);
      expect(r.status, JSON.stringify(body)).toBe(400);
    }

    const keep = ['qround-1', 'qround-2'];
    await db()
      .update(quizQuestions)
      .set({ active: false })
      .where(
        and(
          like(quizQuestions.id, 'qround-%'),
          inArray(
            quizQuestions.id,
            ELIGIBLE.map((q) => q.id).filter((id) => !keep.includes(id)),
          ),
        ),
      );
    try {
      const r = await c.post('/api/pads/quant', { path: 'trader', durationMin: 20 });
      expect(r.status).toBe(409);
      expect(r.json.error.code).toBe('quant_unavailable');
    } finally {
      await db()
        .update(quizQuestions)
        .set({ active: true })
        .where(
          inArray(
            quizQuestions.id,
            ELIGIBLE.map((q) => q.id),
          ),
        );
    }
    const after = (await db().select({ id: pads.id }).from(pads).where(eq(pads.format, 'quant')))
      .length;
    expect(after).toBe(before);
  });
});

describe('a round, step by step', () => {
  it('posts each step’s messages, then the round, to everyone; nothing server-only leaks', async () => {
    const owner = await account('Owner');
    const pad = await createRound(owner, { path: 'trader', durationMin: 20 });
    const collab = await account('Collab', false);
    expect((await collab.post('/api/pads/join', { shareToken: pad.shareToken })).status).toBe(200);
    const id = pad.id;

    await manual(async () => {
      const os = await openEvents(owner, id);
      const cs = await openEvents(collab, id);
      const sockets = [os, cs];
      const leakCheck = async () =>
        expectNoLeak(id, [
          ...os.raw,
          ...cs.raw,
          ...(await httpTexts(owner, id)),
          ...(await httpTexts(collab, id)),
        ]);

      for (const s of sockets) {
        const e = await s.waitFor('round.updated');
        expect(e.round).toEqual({
          mode: 'ai',
          pause: null,
          pausedMs: 0,
          path: 'trader',
          subject: 'quant',
          total: 3,
          phase: 'pending',
          questions: [],
          version: 0,
        });
      }
      await leakCheck();

      const marks = () => sockets.map((s) => s.events.length);
      const expectStep = async (m: number[], version: number, labels: string[]) => {
        for (const [i, s] of sockets.entries())
          expect((await stepEvents(s, m[i] ?? 0, version)).map(label)).toEqual(labels);
      };

      let m = marks();
      const started = await fake.quantStep(id, (ctx) => ({
        type: 'start',
        version: ctx.round.version,
        say: 'Welcome to the round.',
      }));
      expect(started).toMatchObject({ ok: true, version: 1, phase: 'asking', clock: { index: 0 } });
      await expectStep(m, 1, ['interviewer:greeting', 'interviewer:question', 'round:1']);
      let state = (await roundRow(id)).state;
      const q0 = state.questions[0];
      const posedMsg = os.events
        .slice(m[0])
        .find(
          (e): e is Extract<ServerEvent, { type: 'message.created' }> =>
            e.type === 'message.created' && e.message.intent === 'question',
        );
      expect(posedMsg?.message).toMatchObject({
        id: q0?.posedMessageId,
        text: q0?.prompt,
        kind: 'proactive',
        role: 'interviewer',
      });
      const view1 = (await os.waitFor('round.updated', (e) => e.round.version === 1)).round;
      expect(view1.phase).toBe('asking');
      expect(view1.questions).toEqual([
        {
          index: 0,
          topic: q0?.topic,
          topicTitle: topicTitle(q0?.topic),
          difficulty: 'easy',
          prompt: q0?.prompt,
          unit: q0?.unit,
          posedAt: q0?.posedAt,
          budgetSec: q0?.budgetSec,
          closedAt: null,
          closedBy: null,
          hintsGiven: 0,
          posedMessageId: posedMsg?.message.id,
          own: false,
          game: null,
          bankId: null,
        },
      ]);
      expect(q0?.topicTitle).toBe(topicTitle(q0?.topic));
      await leakCheck();

      m = marks();
      os.send({ type: 'chat.send', text: 'hint please' });
      await expectStep(m, 2, ['candidate:chat', 'interviewer:hint', 'round:2']);
      expect(
        (await os.waitFor('round.updated', (e) => e.round.version === 2)).round.questions[0]
          ?.hintsGiven,
      ).toBe(1);
      await leakCheck();
      m = marks();
      cs.send({ type: 'chat.send', text: 'follow up?' });
      await expectStep(m, 3, ['candidate:chat', 'interviewer:probe', 'round:3']);
      await leakCheck();

      m = marks();
      os.send({ type: 'chat.send', text: 'answer: it is 1/2' });
      await expectStep(m, 4, [
        'candidate:chat',
        'interviewer:feedback',
        'interviewer:question',
        'round:4',
      ]);
      const view4 = (await os.waitFor('round.updated', (e) => e.round.version === 4)).round;
      expect(view4.questions).toHaveLength(2);
      expect(view4.questions[0]?.closedAt).toEqual(expect.any(String));
      expect(view4.questions[0]?.closedBy).toBe('interviewer');
      expect(view4.questions[1]?.closedAt).toBeNull();
      expect(view4.questions[1]?.closedBy).toBeNull();
      await leakCheck();

      const ctx1 = await fake.quantContext(id);
      state = (await roundRow(id)).state;
      expect(ctx1?.questions.map((q) => q.index)).toEqual([1]);
      const entry1 = ctx1?.questions[0];
      if (entry1?.kind === 'game') throw new Error('a bank question, not a game');
      expect(entry1?.kind).toBe('question');
      expect(entry1?.question.id).toBe(state.questions[1]?.questionId);
      expect(entry1?.question.hints?.length).toBe(2);
      expect(ctx1?.transcript[0]).toMatchObject({
        id: state.questions[1]?.posedMessageId,
        intent: 'question',
      });
      expect(ctx1?.round).toMatchObject({ version: 4, total: 3, phase: 'asking' });
      expect(ctx1?.round.closed).toEqual([
        {
          index: 0,
          topic: q0?.topic,
          difficulty: 'easy',
          hints: 1,
          timeSec: expect.any(Number),
          verdict: { score: 0.8, summary: 'VERDICT-SUMMARY-0' },
          budgetSec: q0?.budgetSec,
          closedBy: 'interviewer',
        },
      ]);
      expect(ctx1?.round.path).toBe('trader');
      expect(ctx1?.privateNotes).toContain('PRIVATE-NOTE-0');
      const ctxText = JSON.stringify(ctx1);
      for (const [i, q] of state.questions.entries()) {
        if (i === 1) continue;
        const k = q.questionId.slice('qround-'.length);
        for (const secret of [
          `"${q.questionId}"`,
          promptMark(q.prompt),
          `"REFERENCE-${k}"`,
          `"HINT-${k}-A"`,
          `"EXPLAIN-${k}"`,
        ])
          expect(ctxText.includes(secret), `${secret} in the interviewer's context`).toBe(false);
      }

      m = marks();
      cs.send({ type: 'chat.send', text: 'skip this one' });
      await expectStep(m, 5, [
        'candidate:chat',
        'interviewer:feedback',
        'interviewer:question',
        'round:5',
      ]);
      await leakCheck();
      m = marks();
      os.send({ type: 'chat.send', text: 'answer: 42' });
      await expectStep(m, 6, ['candidate:chat', 'interviewer:wrap_up', 'round:6']);
      const view6 = (await os.waitFor('round.updated', (e) => e.round.version === 6)).round;
      expect(view6.phase).toBe('finished');
      expect(view6.questions.every((q) => q.closedAt !== null)).toBe(true);
      await leakCheck();

      expect((await owner.get(`/api/pads/${id}`)).json.pad.status).toBe('active');
      for (const s of sockets) s.close();
    });

    const rows = await db()
      .select()
      .from(messages)
      .where(eq(messages.padId, id))
      .orderBy(asc(messages.createdAt));
    expect(rows.map((r) => `${r.role}:${r.intent ?? 'chat'}`)).toEqual([
      'interviewer:greeting',
      'interviewer:question',
      'candidate:chat',
      'interviewer:hint',
      'candidate:chat',
      'interviewer:probe',
      'candidate:chat',
      'interviewer:feedback',
      'interviewer:question',
      'candidate:chat',
      'interviewer:feedback',
      'interviewer:question',
      'candidate:chat',
      'interviewer:wrap_up',
    ]);
    const detail = await owner.get(`/api/pads/${id}`);
    expect(detail.json.messages.map((m: { id: string }) => m.id)).toEqual(rows.map((r) => r.id));
    const events = await db()
      .select({ event: timelineEvents.event })
      .from(timelineEvents)
      .where(eq(timelineEvents.padId, id))
      .orderBy(asc(timelineEvents.at));
    expect(events.map((e) => e.event).filter((e) => e.type === 'question')).toEqual([
      { type: 'question', index: 0, total: 3 },
      { type: 'question', index: 1, total: 3 },
      { type: 'question', index: 2, total: 3 },
    ]);
    const notes = await db()
      .select({ note: interviewerNotes.note })
      .from(interviewerNotes)
      .where(eq(interviewerNotes.padId, id));
    expect(notes.map((n) => n.note).sort()).toEqual([
      'PRIVATE-NOTE-0',
      'PRIVATE-NOTE-1',
      'PRIVATE-NOTE-2',
    ]);
    const [usage] = await db().select().from(aiUsage).where(eq(aiUsage.userId, owner.userId));
    expect(usage?.messages).toBe(6);
    const cap = h.api.ctx.config.limits;
    const saved = { ...cap };
    cap.interviewerMessagesPerPad = 7;
    cap.quantInterviewerMessagesPerMinute = 0.3;
    try {
      expect(await fake.deps.checkBudget(id)).toEqual({ ok: true });
      cap.interviewerMessagesPerPad = 6;
      expect((await fake.deps.checkBudget(id)).ok).toBe(false);
      cap.quantInterviewerMessagesPerMinute = 0.35;
      expect(await fake.deps.checkBudget(id)).toEqual({ ok: true });
    } finally {
      Object.assign(cap, saved);
    }
  });

  it('refuses stale, duplicate and illegal steps, posting nothing', async () => {
    const owner = await account('Stale');
    const pad = await createRound(owner);
    const id = pad.id;
    await manual(async () => {
      const s = await openEvents(owner, id);
      await s.waitFor('round.updated');
      const apply = (step: QuantStep) => fake.deps.applyQuantStep?.(id, step);
      const count = async () =>
        (await db().select({ id: messages.id }).from(messages).where(eq(messages.padId, id)))
          .length;

      const both = await Promise.all([
        apply({ type: 'start', version: 0, say: 'Hello A' }),
        apply({ type: 'start', version: 0, say: 'Hello B' }),
      ]);
      expect(both.filter((r) => r?.ok)).toHaveLength(1);
      expect(both.find((r) => !r?.ok)).toEqual({
        ok: false,
        reason: expect.stringMatching(/^(stale|wrong_phase)$/),
      });
      expect(await count()).toBe(2);
      expect(await apply({ type: 'start', version: 1, say: 'Hi' })).toEqual({
        ok: false,
        reason: 'wrong_phase',
      });
      expect(await apply({ type: 'start', version: 0, say: 'Hi' })).toEqual({
        ok: false,
        reason: 'stale',
      });

      const mark = s.events.length;
      const turn = (over: Partial<Extract<QuantStep, { type: 'turn' }>>): QuantStep => ({
        type: 'turn',
        version: 1,
        index: 0,
        kind: 'chat',
        say: 'Hmm.',
        action: 'stay',
        ...over,
      });
      expect(await apply(turn({ version: 0 }))).toEqual({ ok: false, reason: 'stale' });
      expect(await apply(turn({ index: 1 }))).toEqual({ ok: false, reason: 'wrong_index' });
      expect(await apply(turn({ action: 'hint', hintRung: 2 }))).toEqual({
        ok: false,
        reason: 'hint_rung',
      });
      expect(await apply(turn({ action: 'hint' }))).toEqual({ ok: false, reason: 'hint_rung' });
      expect(
        await apply({ type: 'verdict', version: 1, index: 0, verdict: { score: 1, summary: 'x' } }),
      ).toEqual({ ok: false, reason: 'not_closed' });
      expect(
        await apply({
          type: 'close',
          version: 1,
          index: 0,
          kind: 'proactive',
          say: 'Time.',
          by: 'timeout',
          verdict: null,
        }),
      ).toEqual({ ok: false, reason: 'too_early' });
      expect(await count()).toBe(2);
      await sleep(200);
      expect(s.events.length).toBe(mark);
      expect((await roundRow(id)).version).toBe(1);

      const turns = await Promise.all([
        apply(turn({ say: 'Turn A' })),
        apply(turn({ say: 'Turn B' })),
      ]);
      expect(turns.filter((r) => r?.ok)).toHaveLength(1);
      expect(turns.find((r) => !r?.ok)).toEqual({ ok: false, reason: 'stale' });
      expect(await count()).toBe(3);

      expect(
        await apply(turn({ version: 2, nudge: true, kind: 'proactive', say: 'Budget is up.' })),
      ).toMatchObject({ ok: true, version: 3 });
      expect(await apply(turn({ version: 3, nudge: true, kind: 'proactive' }))).toEqual({
        ok: false,
        reason: 'nudged',
      });
      expect(await apply(turn({ version: 3, action: 'follow_up', say: null }))).toMatchObject({
        ok: true,
        version: 4,
      });
      expect(await apply(turn({ version: 4, action: 'follow_up' }))).toEqual({
        ok: false,
        reason: 'follow_up_used',
      });
      expect(await apply(turn({ version: 4, action: 'hint', hintRung: 1 }))).toMatchObject({
        ok: true,
      });
      expect(await apply(turn({ version: 5, action: 'hint', hintRung: 1 }))).toEqual({
        ok: false,
        reason: 'hint_rung',
      });
      expect(await apply(turn({ version: 5, action: 'hint', hintRung: 0 }))).toMatchObject({
        ok: true,
      });
      expect(await apply(turn({ version: 6, action: 'hint', hintRung: 2 }))).toMatchObject({
        ok: true,
      });
      expect(await apply(turn({ version: 7, action: 'hint', hintRung: 3 }))).toEqual({
        ok: false,
        reason: 'hint_rung',
      });
      const state = (await roundRow(id)).state;
      expect(state.questions[0]).toMatchObject({ hintRungs: [1, 0, 2], followUpAsked: true });
      expect(state.questions[0]?.nudgedAt).toEqual(expect.any(String));
      const intents = (
        await db()
          .select()
          .from(messages)
          .where(eq(messages.padId, id))
          .orderBy(asc(messages.createdAt))
      ).map((r) => r.intent);
      expect(intents).toEqual([
        'greeting',
        'question',
        'answer',
        'time_check',
        'hint',
        'hint',
        'hint',
      ]);
      const view = (await s.waitFor('round.updated', (e) => e.round.version === 7)).round;
      expect(view.questions[0]?.hintsGiven).toBe(3);
      await expectNoLeak(id, s.raw);
      s.close();
    });
  });

  it('closes a question for time only after its budget, and finishes on the round’s clock without ending the pad', async () => {
    const owner = await account('Clock');
    const pad = await createRound(owner, { path: 'trader', durationMin: 20 });
    const id = pad.id;
    await manual(async () => {
      const s = await openEvents(owner, id);
      await s.waitFor('round.updated');
      const apply = (step: QuantStep) => fake.deps.applyQuantStep?.(id, step);
      const r1 = await apply({ type: 'start', version: 0, say: 'Hi.' });
      expect(r1).toMatchObject({ ok: true, version: 1 });
      if (!r1?.ok || !r1.clock) throw new Error('no clock');
      expect(r1.clock.budgetMs).toBeGreaterThan(370_000);
      expect(r1.clock.budgetMs).toBeLessThanOrEqual(380_000);
      expect(r1.clock.graceMs).toBe(90_000);
      expect(r1.clock.roundEndsAt).toBe(Date.parse(pad.startedAt) + 20 * 60_000);
      const timeout: QuantStep = {
        type: 'close',
        version: 1,
        index: 0,
        kind: 'proactive',
        say: 'Let us move on.',
        by: 'timeout',
        verdict: null,
      };
      expect(await apply(timeout)).toEqual({ ok: false, reason: 'too_early' });
      await setState(id, (st) => {
        const q = st.questions[0];
        if (q?.posedAt) q.posedAt = new Date(Date.parse(q.posedAt) - 7 * 60_000).toISOString();
      });
      const mark = s.events.length;
      expect(await apply(timeout)).toMatchObject({
        ok: true,
        version: 2,
        phase: 'asking',
        clock: { index: 1 },
      });
      const step2 = await stepEvents(s, mark, 2);
      expect(step2.map(label)).toEqual(['interviewer:feedback', 'interviewer:question', 'round:2']);
      const view2 = step2.at(-1);
      expect(view2?.type === 'round.updated' && view2.round.questions[0]?.closedBy).toBe('timeout');
      expect((await roundRow(id)).state.questions[0]).toMatchObject({
        closedBy: 'timeout',
        verdict: null,
      });

      const roundTime: QuantStep = {
        ...timeout,
        version: 2,
        index: 1,
        by: 'round_time',
        say: 'Time is up.',
      };
      expect(await apply(roundTime)).toEqual({ ok: false, reason: 'too_early' });
      await db()
        .update(pads)
        .set({ startedAt: new Date(Date.now() - 21 * 60_000) })
        .where(eq(pads.id, id));
      const mark2 = s.events.length;
      expect(await apply(roundTime)).toEqual({
        ok: true,
        version: 3,
        phase: 'finished',
        clock: null,
      });
      expect((await stepEvents(s, mark2, 3)).map(label)).toEqual([
        'interviewer:wrap_up',
        'round:3',
      ]);
      const state = (await roundRow(id)).state;
      expect(state.questions.map((q) => q.closedBy)).toEqual(['timeout', 'round_time', null]);
      expect(state.questions[2]?.posedAt).toBeNull();
      expect(await apply({ ...timeout, version: 3, index: 2 })).toEqual({
        ok: false,
        reason: 'ended',
      });
      const detail = await owner.get(`/api/pads/${id}`);
      expect(detail.json.pad.status).toBe('active');
      expect(detail.json.round.phase).toBe('finished');
      expect((await owner.get(`/api/pads/${id}/report`)).status).toBe(409);
      await expectNoLeak(id, [...s.raw, detail.text]);
      s.close();
    });
  });
});

describe('a round nobody is on', () => {
  async function unattended(name: string, durationMin = 20) {
    const owner = await account(name);
    const pad = await createRound(owner, { path: 'trader', durationMin });
    await manual(async () => {
      const s = await openEvents(owner, pad.id);
      await s.waitFor('round.updated');
      await fake.deps.applyQuantStep?.(pad.id, { type: 'start', version: 0, say: 'Hi.' });
      s.close();
      await until(() => h.api.ctx.rooms.count(pad.id) === 0);
    });
    return { owner, pad, id: pad.id };
  }
  const overdue = (padId: string, index: number, sec = 1) =>
    setState(padId, (st) => {
      const q = st.questions[index];
      if (!q?.posedAt || !q.budgetSec) throw new Error('not posed');
      const grace = Math.min(90, Math.floor(q.budgetSec / 4));
      q.posedAt = new Date(Date.now() - (q.budgetSec + grace + sec) * 1000).toISOString();
    });
  const onlyThese =
    (...ids: string[]) =>
    (padId: string) =>
      !ids.includes(padId) ||
      h.api.ctx.rooms.count(padId) > 0 ||
      h.api.ctx.collab.connectionCount(padId) > 0;

  it('closes an overdue question with the canned line and no verdict, and nothing early', async () => {
    const { id } = await unattended('Alone');
    const keys = fake.keysUsed.length;
    const steps = fake.quantSteps.length;
    expect(await sweepQuantRounds(h.api.ctx, onlyThese(id))).toBe(0);
    await setState(id, (st) => {
      const q = st.questions[0];
      if (q?.posedAt && q.budgetSec)
        q.posedAt = new Date(Date.now() - (q.budgetSec + 10) * 1000).toISOString();
    });
    expect(await sweepQuantRounds(h.api.ctx, onlyThese(id))).toBe(0);
    expect((await roundRow(id)).version).toBe(1);

    await overdue(id, 0);
    expect(await sweepQuantRounds(h.api.ctx, onlyThese(id))).toBe(1);
    let row = await roundRow(id);
    expect(row.version).toBe(2);
    expect(row.state.questions[0]).toMatchObject({
      closedBy: 'timeout',
      verdict: null,
      nudgedAt: null,
    });
    expect(row.state.current).toBe(1);
    const said = await db()
      .select({ intent: messages.intent, text: messages.text, kind: messages.kind })
      .from(messages)
      .where(eq(messages.padId, id))
      .orderBy(asc(messages.createdAt));
    expect(said.slice(-2)).toEqual([
      { intent: 'feedback', text: QUANT_MESSAGES.timeout, kind: 'proactive' },
      { intent: 'question', text: row.state.questions[1]?.prompt, kind: 'proactive' },
    ]);
    expect(await sweepQuantRounds(h.api.ctx, onlyThese(id))).toBe(0);

    await overdue(id, 1);
    expect(await sweepQuantRounds(h.api.ctx, onlyThese(id))).toBe(1);
    await db()
      .update(pads)
      .set({ startedAt: new Date(Date.now() - 21 * 60_000) })
      .where(eq(pads.id, id));
    expect(await sweepQuantRounds(h.api.ctx, onlyThese(id))).toBe(1);
    row = await roundRow(id);
    expect(row.state.questions.map((q) => q.closedBy)).toEqual([
      'timeout',
      'timeout',
      'round_time',
    ]);
    expect(row.state.questions.every((q) => q.verdict === null)).toBe(true);
    expect(row.state.current).toBe(3);
    const last = await db()
      .select({ text: messages.text })
      .from(messages)
      .where(eq(messages.padId, id))
      .orderBy(asc(messages.createdAt));
    expect(last.at(-1)?.text).toBe(QUANT_MESSAGES.roundTime);
    expect(await sweepQuantRounds(h.api.ctx, onlyThese(id))).toBe(0);
    expect((await db().select().from(pads).where(eq(pads.id, id)))[0]?.status).toBe('active');
    expect(fake.keysUsed.length).toBe(keys);
    expect(fake.quantSteps.length).toBe(steps);
  });
});

describe('ending a quant pad', () => {
  it('finishes the round mid-question; the report has every question, its answer and verdict', async () => {
    const owner = await account('Ender');
    const pad = await createRound(owner, { path: 'trader', durationMin: 20 });
    const collab = await account('Watcher', false);
    expect((await collab.post('/api/pads/join', { shareToken: pad.shareToken })).status).toBe(200);
    const id = pad.id;
    const s = await openEvents(owner, id);
    await s.waitFor('round.updated', (e) => e.round.version === 1);
    s.send({ type: 'chat.send', text: 'hint' });
    await s.waitFor('round.updated', (e) => e.round.version === 2);
    s.send({ type: 'chat.send', text: 'skip' });
    await s.waitFor('round.updated', (e) => e.round.version === 3);
    await expectNoLeak(id, [...s.raw, ...(await httpTexts(collab, id))]);

    expect((await owner.del('/api/ai-key')).status).toBe(200);
    const mark = s.events.length;
    const ended = await owner.post(`/api/pads/${id}/end`);
    expect(ended.status).toBe(200);
    expect(ended.json.status).toBe('ended');
    const finished = await s.waitFor('round.updated', (e) => e.round.version === 4);
    expect(finished.round.phase).toBe('finished');
    const past = await owner.get(`/api/pads/${id}`);
    expect(past.json.round.questions.map((q: { bankId: string | null }) => q.bankId)).toEqual(
      (await roundRow(id)).state.questions.slice(0, 2).map((q) => q.questionId),
    );
    const order = s.events.slice(mark).map(label);
    expect(order.indexOf('pad.updated')).toBeLessThan(order.indexOf('round:4'));
    let state = (await roundRow(id)).state;
    expect(state.questions.map((q) => q.closedBy)).toEqual(['interviewer', 'ended', null]);
    expect(state.questions[2]?.posedAt).toBeNull();
    await until(async () => fake.of('session_ended', id).length === 1);

    expect((await owner.post(`/api/pads/${id}/end`)).status).toBe(200);
    await finishRound(h.api.ctx, id);
    expect(
      await fake.deps.applyQuantStep?.(id, {
        type: 'turn',
        version: 4,
        index: 1,
        kind: 'chat',
        say: 'Late.',
        action: 'stay',
      }),
    ).toEqual({ ok: false, reason: 'ended' });
    expect((await roundRow(id)).version).toBe(4);

    await until(async () => (await owner.get(`/api/pads/${id}/report`)).json?.status !== 'pending');
    let report = await owner.get(`/api/pads/${id}/report`);
    expect(report.status).toBe(200);
    expect(report.json.assessment).toBeNull();
    expect(report.json.assessmentUnavailable).toBe('no_key');
    expect(report.json.stats).toMatchObject({ runs: null, submissions: null, accepted: null });
    const bank = new Map(ALL_FIXTURES.map((q) => [q.id, QuizQuestion.parse(q)]));
    const review = (index: number) => {
      const q = state.questions[index];
      const b = q ? bank.get(q.questionId) : undefined;
      if (!q || !b || (b.type !== 'short' && b.type !== 'numeric')) throw new Error('fixture');
      return {
        index,
        questionId: q.questionId,
        topic: q.topic,
        topicTitle: topicTitle(q.topic),
        subtopic: b.subtopic,
        difficulty: q.difficulty,
        type: b.type,
        prompt: b.prompt,
        unit: q.unit,
        solution: b.type === 'short' ? b.reference : (b.answerText ?? b.answer),
        keyPoints: b.type === 'short' ? b.keyPoints : [],
        explanation: b.explanation,
        hintsAvailable: 2,
        own: false,
        posedAt: q.posedAt,
        closedAt: q.closedAt,
        game: null,
      };
    };
    expect(report.json.quant.path).toBe('trader');
    expect(report.json.quant.questions).toEqual([
      {
        ...review(0),
        status: 'answered',
        verdict: null,
        hintsGiven: 1,
        hintRungs: [1],
        followUpAsked: false,
        timeSec: expect.any(Number),
        budgetSec: expect.any(Number),
      },
      {
        ...review(1),
        status: 'unfinished',
        verdict: null,
        hintsGiven: 0,
        hintRungs: [],
        followUpAsked: false,
        timeSec: expect.any(Number),
        budgetSec: expect.any(Number),
      },
      {
        ...review(2),
        status: 'not_reached',
        verdict: null,
        hintsGiven: 0,
        hintRungs: [],
        followUpAsked: false,
        timeSec: null,
        budgetSec: null,
      },
    ]);
    expect(report.text).not.toContain('HINT-');
    expect(report.text).not.toContain('FOLLOWUP-');
    const theirs = await collab.get(`/api/pads/${id}/report`);
    expect(theirs.status).toBe(200);
    expect(theirs.json.quant).toEqual(report.json.quant);

    await setState(id, (st) => {
      for (const q of st.questions) delete q.topicTitle;
    });
    await db()
      .update(reports)
      .set({ stats: { ...report.json.stats, runs: 0, submissions: 0, accepted: false } })
      .where(eq(reports.padId, id));
    const old = await owner.get(`/api/pads/${id}/report`);
    expect(Report.parse(old.json).stats).toMatchObject({
      runs: null,
      submissions: null,
      accepted: null,
    });
    expect(old.json.quant.questions.map((q: { topicTitle: string }) => q.topicTitle)).toEqual(
      state.questions.map((q) => q.topic),
    );
    const oldDetail = await owner.get(`/api/pads/${id}`);
    expect(oldDetail.json.round.questions.map((q: { topicTitle: string }) => q.topicTitle)).toEqual(
      state.questions.filter((q) => q.posedAt !== null).map((q) => q.topic),
    );

    await owner.saveKey();
    const again = await owner.post(`/api/pads/${id}/report/assessment`);
    expect(again.status).toBe(200);
    await until(async () => (await owner.get(`/api/pads/${id}/report`)).json?.status === 'ready');
    report = await owner.get(`/api/pads/${id}/report`);
    expect(report.json.assessment).toEqual(fake.quantAssessment);
    expect(report.json.quant.questions.map((q: { verdict: unknown }) => q.verdict)).toEqual([
      { score: 0.25, summary: 'LATE-VERDICT-0' },
      { score: 0.25, summary: 'LATE-VERDICT-1' },
      null,
    ]);
    state = (await roundRow(id)).state;
    expect(state.questions[1]?.verdict?.summary).toBe('LATE-VERDICT-1');
    const all = fake.quantContexts.filter((c) => c.pad.id === id).at(-1);
    expect(all?.questions.map((q) => q.index)).toEqual([0, 1]);
    s.close();
  });
});

describe('a round’s answers in the quiz', () => {
  it('counts each judged question as the owner’s AI-graded answer once the pad has ended, once', async () => {
    const owner = await account('Counted');
    const pad = await createRound(owner, { path: 'trader', durationMin: 30 });
    const collab = await account('Onlooker', false);
    expect((await collab.post('/api/pads/join', { shareToken: pad.shareToken })).status).toBe(200);
    const id = pad.id;
    const ids = (await roundRow(id)).state.questions.map((q) => q.questionId);
    expect(ids).toHaveLength(4);
    const [q0, q1, q2, q3] = ids as [string, string, string, string];
    const topicOf = (qid: string) => ELIGIBLE.find((q) => q.id === qid)?.topic ?? '';
    const bankItem = async (c: Client, qid: string) =>
      (await c.get(`/api/quiz/topics/${topicOf(qid)}/questions`)).json.items.find(
        (i: { question: { id: string } }) => i.question.id === qid,
      );
    const answered = async (c: Client) =>
      Object.fromEntries(
        ((await c.get('/api/quiz/topics')).json as { slug: string; answered: number }[]).map(
          (t) => [t.slug, t.answered],
        ),
      );
    const before = await answered(owner);
    await db()
      .insert(quizStandaloneAnswers)
      .values({
        userId: owner.userId,
        questionId: q1,
        response: { type: 'short', text: 'long ago' },
        score: 0,
        correct: false,
        feedback: null,
        gradedBy: 'self',
        needsSelfGrade: false,
        answeredAt: new Date(Date.now() - 3600_000),
      });

    const s = await openEvents(owner, id);
    const theirs = await openEvents(collab, id);
    await s.waitFor('round.updated', (e) => e.round.version === 1);
    s.send({ type: 'chat.send', text: 'I think it is 42' });
    await s.waitFor('round.updated', (e) => e.round.version === 2);
    theirs.send({ type: 'chat.send', text: 'COLLABORATOR-WORDS' });
    await s.waitFor('round.updated', (e) => e.round.version === 3);
    s.send({ type: 'chat.send', text: 'answer: 42' });
    await s.waitFor('round.updated', (e) => e.round.version === 4);
    s.send({ type: 'chat.send', text: 'skip this one' });
    await s.waitFor('round.updated', (e) => e.round.version === 5);
    expect((await roundRow(id)).state.questions.map((q) => q.closedBy)).toEqual([
      'interviewer',
      'interviewer',
      null,
      null,
    ]);

    expect(
      await db().select().from(quantRoundAnswers).where(eq(quantRoundAnswers.padId, id)),
    ).toEqual([]);
    for (const c of [owner, collab]) {
      const one = await c.get(`/api/quiz/questions/${q0}`);
      expect(one.json).toMatchObject({ status: 'unanswered', response: null, feedback: null });
      expect((await bankItem(c, q0)).status).toBe('unanswered');
    }
    expect(await answered(owner)).toEqual({
      ...before,
      [topicOf(q1)]: (before[topicOf(q1)] ?? 0) + 1,
    });

    expect((await owner.del('/api/ai-key')).status).toBe(200);
    expect((await owner.post(`/api/pads/${id}/end`)).status).toBe(200);
    await s.waitFor('round.updated', (e) => e.round.phase === 'finished');
    const rows = () =>
      db()
        .select()
        .from(quantRoundAnswers)
        .where(eq(quantRoundAnswers.userId, owner.userId))
        .orderBy(asc(quantRoundAnswers.answeredAt));
    const state = (await roundRow(id)).state;
    expect(await rows()).toEqual([
      {
        id: expect.any(String),
        userId: owner.userId,
        padId: id,
        questionId: q0,
        response: { type: 'short', text: 'I think it is 42\n\nanswer: 42' },
        score: 0.8,
        correct: true,
        feedback: 'VERDICT-SUMMARY-0',
        gradedBy: 'ai',
        needsSelfGrade: false,
        answeredAt: new Date(state.questions[0]?.closedAt ?? ''),
      },
    ]);
    const one = await owner.get(`/api/quiz/questions/${q0}`);
    expect(one.json).toMatchObject({
      status: 'correct',
      score: 0.8,
      response: { type: 'short', text: 'I think it is 42\n\nanswer: 42' },
      feedback: { gradedBy: 'ai', feedback: 'VERDICT-SUMMARY-0', score: 0.8 },
    });
    expect((await collab.get(`/api/quiz/questions/${q0}`)).json.status).toBe('unanswered');
    await finishRound(h.api.ctx, id);
    expect(await rows()).toHaveLength(1);

    await owner.saveKey();
    expect((await owner.post(`/api/pads/${id}/report/assessment`)).status).toBe(200);
    await until(async () => (await owner.get(`/api/pads/${id}/report`)).json?.status === 'ready');
    const recorded = await rows();
    expect(recorded.map((r) => [r.questionId, r.score, r.feedback])).toEqual([
      [q0, 0.8, 'VERDICT-SUMMARY-0'],
      [q1, 0.25, 'LATE-VERDICT-1'],
      [q2, 0.25, 'LATE-VERDICT-2'],
    ]);
    expect(recorded.map((r) => r.response)).toEqual([
      { type: 'short', text: 'I think it is 42\n\nanswer: 42' },
      { type: 'short', text: 'skip this one' },
      { type: 'short', text: '' },
    ]);
    expect(recorded.some((r) => r.questionId === q3)).toBe(false);
    expect(await bankItem(owner, q1)).toMatchObject({ status: 'partial', score: 0.25 });

    expect((await owner.post(`/api/pads/${id}/report/assessment`)).status).toBe(200);
    await until(async () => (await owner.get(`/api/pads/${id}/report`)).json?.status === 'ready');
    expect(await rows()).toEqual(recorded);

    const later = await owner.post(`/api/quiz/questions/${q0}/answers`, {
      response:
        ELIGIBLE.find((q) => q.id === q0)?.type === 'numeric'
          ? { type: 'numeric', value: '1' }
          : { type: 'short', text: 'not sure', selfGrade: 0 },
    });
    expect(later.status).toBe(200);
    const after = await owner.get(`/api/quiz/questions/${q0}`);
    expect(after.json.feedback.feedback).not.toBe('VERDICT-SUMMARY-0');

    expect((await owner.del(`/api/pads/${id}`)).status).toBe(200);
    const kept = await rows();
    expect(kept.map((r) => [r.questionId, r.padId])).toEqual([
      [q0, null],
      [q1, null],
      [q2, null],
    ]);
    expect(await bankItem(owner, q2)).toMatchObject({ status: 'partial', score: 0.25 });
    s.close();
    theirs.close();
  });
});

describe('what a quant pad does not have', () => {
  it('refuses runs, a language, a problem and the room endpoints; keeps the interviewer on', async () => {
    const owner = await account('Refuse');
    const pad = await createRound(owner);
    const collab = await account('Refuse2', false);
    expect((await collab.post('/api/pads/join', { shareToken: pad.shareToken })).status).toBe(200);
    const id = pad.id;
    const run = { mode: 'file', language: 'python', source: 'print(1)' };
    for (const c of [owner, collab]) {
      const r = await c.post(`/api/pads/${id}/runs`, run);
      expect(r.status).toBe(409);
      expect(r.json.error.code).toBe('wrong_format');
    }
    for (const language of ['python', 'cpp']) {
      const r = await owner.patch(`/api/pads/${id}`, { language, title: 'Not changed' });
      expect(r.status).toBe(409);
      expect(r.json.error.code).toBe('wrong_format');
    }
    let detail = await owner.get(`/api/pads/${id}`);
    expect(detail.json.pad.title).toBe('Trader quant round');
    const off = await owner.patch(`/api/pads/${id}`, {
      title: 'Renamed',
      interviewer: { enabled: false, style: 'supportive' },
    });
    expect(off.status).toBe(200);
    expect(off.json.title).toBe('Renamed');
    expect(off.json.interviewer).toMatchObject({ enabled: true, style: 'supportive' });

    for (const [method, path, body] of [
      ['POST', `/api/pads/${id}/problem`, { problemSlug: 'two-sum' }],
      ['GET', `/api/pads/${id}/host`, undefined],
      ['PUT', `/api/pads/${id}/host/notes`, { notes: 'x' }],
      ['POST', `/api/pads/${id}/review`, {}],
    ] as const) {
      const r = await owner.req(method, path, body);
      expect(r.status, path).toBe(403);
    }
    const assess = await owner.post(`/api/pads/${id}/report/assessment`);
    expect(assess.status).toBe(409);
    expect(assess.json.error.code).toBe('pad_active');

    const s = await openEvents(collab, id);
    await s.waitFor('round.updated');
    s.send({ type: 'language', language: 'cpp' });
    const err = await s.waitFor('error');
    expect(err.code).toBe('wrong_format');
    s.send({ type: 'telemetry', kind: 'paste', chars: 500 });
    s.send({ type: 'telemetry', kind: 'blur', ms: 4000 });
    s.send({ type: 'ping' });
    await s.waitFor('pong');
    await until(async () => {
      const rows = await db()
        .select({ event: timelineEvents.event })
        .from(timelineEvents)
        .where(eq(timelineEvents.padId, id));
      return rows.some((r) => r.event.type === 'blur');
    });
    await sleep(200);
    const rows = await db()
      .select({ event: timelineEvents.event })
      .from(timelineEvents)
      .where(eq(timelineEvents.padId, id));
    expect(rows.map((r) => r.event.type)).not.toContain('paste');
    expect(rows.map((r) => r.event.type)).not.toContain('language');
    expect(fake.of('telemetry', id)).toEqual([]);
    expect(fake.of('language_changed', id)).toEqual([]);
    detail = await owner.get(`/api/pads/${id}`);
    expect(detail.json.pad.language).toBe('python');
    s.close();
  });
});

describe('market-making games', () => {
  const MM_TOPIC = {
    slug: 'betting-market-making',
    title: 'Betting & market making',
    description: 'quant round tests',
    track: 'quant',
  } as const;
  const FACES_A = [12345.678, 23456.789];
  const FACES_B = [34567.891, 45678.912];
  const VALUES = [23456.789, 34567.891];
  const TRUE_VALUE = 58024.68;
  const mmGame = (id: string, k: number) =>
    QuantGame.parse({
      id,
      topic: MM_TOPIC.slug,
      title: `Two hidden numbers ${k}`,
      difficulty: 'medium',
      prompt: `Make me a market on the sum of two hidden numbers. [P90${k}X]`,
      components: [
        { label: 'First', faces: FACES_A },
        { label: 'Second', faces: FACES_B },
      ],
      payoff: 'sum',
      reveal: [0],
      tick: 0.5,
      maxSize: 5,
      counterparty: `COUNTERPARTY-SECRET-${k}: trade on the books.`,
      hints: [`GAMEHINT-${k}-1`, `GAMEHINT-${k}-2`],
      explanation: `GAMEEXPLAIN-${k}`,
      expect: { fair: '58024.635', sd: 7856.71, min: '46913.569', max: '69135.701' },
    });
  const GAMES = [mmGame('mm-qround-a', 1), mmGame('mm-qround-b', 2)];
  const gameOf = (id: string | undefined) => GAMES.find((g) => g.id === id);

  beforeAll(async () => {
    await db().insert(quizTopics).values(MM_TOPIC).onConflictDoNothing();
    await db()
      .insert(quantGames)
      .values(GAMES.map((g) => ({ id: g.id, topic: g.topic, difficulty: g.difficulty, data: g })))
      .onConflictDoNothing();
    fake.quantReplies = false;
  });
  afterAll(async () => {
    fake.quantReplies = true;
    await db()
      .delete(quantGames)
      .where(
        inArray(
          quantGames.id,
          GAMES.map((g) => g.id),
        ),
      );
    await db().delete(quizTopics).where(eq(quizTopics.slug, MM_TOPIC.slug));
  });

  function gameSecrets(state: QuantRoundState): string[] {
    const out = [
      'COUNTERPARTY-',
      'GAMEHINT-',
      'GAMEEXPLAIN-',
      '"values"',
      '"counterparty"',
      '"spec"',
      '"books"',
      '"fair"',
      '"markToFair"',
    ];
    for (const q of state.questions) {
      const g = q.game;
      if (!g) continue;
      if (q.posedAt === null) out.push(promptMark(q.prompt));
      const b = gameBooks(g);
      const nums = [b.fair, b.sd, b.markToFair];
      if (!g.settlement) {
        nums.push(b.value, b.markToValue);
        for (const c of b.components) if (!c.shown) nums.push(c.value);
        if (b.quote)
          nums.push(
            b.quote.hitBid.vsFair,
            b.quote.hitBid.vsValue,
            b.quote.liftOffer.vsFair,
            b.quote.liftOffer.vsValue,
          );
      }
      for (const x of nums) {
        const s = String(Math.abs(x));
        if (s.includes('.') && s.length >= 6) out.push(s.slice(0, 7));
      }
    }
    return out;
  }

  async function expectNoGameLeak(padId: string, texts: string[]) {
    await expectNoLeak(padId, texts);
    const forbidden = gameSecrets((await roundRow(padId)).state);
    for (const text of texts)
      for (const f of forbidden)
        expect(text.includes(f), `${f} leaked in ${text.slice(0, 300)}`).toBe(false);
  }

  const quote = (c: Client, padId: string, body: Record<string, unknown>) =>
    c.post(`/api/pads/${padId}/round/quote`, body);

  async function turn(padId: string, game: QuantGameMove, say = 'Noted.') {
    const row = await roundRow(padId);
    return fake.deps.applyQuantStep?.(padId, {
      type: 'turn',
      version: row.version,
      index: row.state.current,
      kind: 'chat',
      say,
      action: 'stay',
      game,
    });
  }

  async function closeCurrent(padId: string, verdict: { score: number; summary: string } | null) {
    const row = await roundRow(padId);
    return fake.deps.applyQuantStep?.(padId, {
      type: 'close',
      version: row.version,
      index: row.state.current,
      kind: 'chat',
      say: 'Thanks, let us move on.',
      by: 'interviewer',
      verdict,
    });
  }

  async function gameRound(owner: Client, start = true) {
    const pad = await createRound(owner, { path: 'trader', durationMin: 20 });
    await setState(pad.id, (st) => {
      const g = st.questions[1]?.game;
      if (!g) throw new Error('no game in the second slot');
      g.values = [...VALUES];
    });
    if (start) {
      expect(
        await fake.deps.applyQuantStep?.(pad.id, { type: 'start', version: 0, say: 'Hi.' }),
      ).toMatchObject({ ok: true, version: 1 });
    }
    return pad;
  }

  async function atTheGame(owner: Client) {
    const pad = await gameRound(owner);
    expect(await closeCurrent(pad.id, { score: 0.9, summary: 'VERDICT-SUMMARY-Q0' })).toMatchObject(
      { ok: true, version: 2, clock: { index: 1 } },
    );
    return pad;
  }

  async function gameEvents(padId: string) {
    const rows = await db()
      .select()
      .from(timelineEvents)
      .where(eq(timelineEvents.padId, padId))
      .orderBy(asc(timelineEvents.at));
    return rows.flatMap((r) =>
      r.event.type === 'game'
        ? [`game:${r.event.index}:${r.event.entry.kind}`]
        : r.event.type === 'question'
          ? [`question:${r.event.index}`]
          : [],
    );
  }

  const padMessages = (padId: string) =>
    db().select().from(messages).where(eq(messages.padId, padId)).orderBy(asc(messages.createdAt));

  it('plays a game through the API; nothing hidden reaches a browser until the pad ends', async () => {
    const owner = await account('MarketMaker');
    const collab = await account('Partner', false);
    const pad = await gameRound(owner, false);
    expect((await collab.post('/api/pads/join', { shareToken: pad.shareToken })).status).toBe(200);
    const id = pad.id;

    await manual(async () => {
      const os = await openEvents(owner, id);
      const cs = await openEvents(collab, id);
      const sockets = [os, cs];
      await Promise.all(sockets.map((s) => s.waitFor('round.updated')));
      const responses: string[] = [];
      const leakCheck = async () =>
        expectNoGameLeak(id, [
          ...os.raw,
          ...cs.raw,
          ...responses,
          ...(await httpTexts(owner, id)),
          ...(await httpTexts(collab, id)),
        ]);
      const marks = () => sockets.map((s) => s.events.length);
      const expectStep = async (m: number[], version: number, labels: string[]) => {
        for (const [i, s] of sockets.entries())
          expect((await stepEvents(s, m[i] ?? 0, version)).map(label)).toEqual(labels);
      };
      const gameNow = async () => {
        const g = (await roundRow(id)).state.questions[1]?.game;
        if (!g) throw new Error('no game');
        return g;
      };

      await fake.deps.applyQuantStep?.(id, { type: 'start', version: 0, say: 'Hi.' });
      await leakCheck();
      let m = marks();
      expect(await closeCurrent(id, { score: 0.9, summary: 'VERDICT-SUMMARY-Q0' })).toMatchObject({
        ok: true,
        version: 2,
      });
      await expectStep(m, 2, ['interviewer:feedback', 'interviewer:question', 'round:2']);
      let row = await roundRow(id);
      const gameId = row.state.questions[1]?.questionId;
      const content = gameOf(gameId);
      if (!content) throw new Error('fixture');
      const view2 = (await os.waitFor('round.updated', (e) => e.round.version === 2)).round;
      expect(view2.questions[1]?.game).toEqual(gameView(await gameNow()));
      expect(view2.questions[1]?.game).toMatchObject({
        components: [
          { label: 'First', value: null },
          { label: 'Second', value: null },
        ],
        quote: null,
        log: [],
        quotesLeft: 100,
      });
      await leakCheck();

      const ctx = await fake.quantContext(id);
      const entry = ctx?.questions[0];
      if (entry?.kind !== 'game') throw new Error('the game’s entry');
      expect(entry).toEqual({
        kind: 'game',
        index: 1,
        game: {
          id: gameId,
          topic: MM_TOPIC.slug,
          title: content.title,
          difficulty: 'medium',
          prompt: content.prompt,
          counterparty: content.counterparty,
          hints: content.hints,
          explanation: content.explanation,
          mechanics: (await gameNow()).spec,
        },
        books: gameBooks(await gameNow()),
        state: await gameNow(),
        hintRungs: [],
        followUpAsked: false,
      });
      expect(entry.books).toMatchObject({ value: TRUE_VALUE, fair: 58024.635 });

      m = marks();
      let res = await quote(collab, id, { index: 1, bid: 50000, ask: 60000, size: 2 });
      expect(res.status).toBe(200);
      responses.push(res.text);
      const after1 = QuantRoundView.parse(res.json);
      expect(after1.version).toBe(3);
      await expectStep(m, 3, ['candidate:chat', 'round:3']);
      expect((await os.waitFor('round.updated', (e) => e.round.version === 3)).round).toEqual(
        after1,
      );
      expect(after1.questions[1]?.game?.quote).toMatchObject({ bid: 50000, ask: 60000, size: 2 });
      expect(after1.questions[1]?.game?.quotesLeft).toBe(99);
      const said = (await padMessages(id)).at(-1);
      expect(said).toMatchObject({
        role: 'candidate',
        kind: 'chat',
        intent: null,
        via: 'text',
        userId: collab.userId,
        text: '50000 bid, 60000 offered, 2 lots',
      });
      await until(() =>
        fake
          .of('candidate_message', id)
          .some(
            (t) =>
              t.trigger.type === 'candidate_message' &&
              t.trigger.text === '50000 bid, 60000 offered, 2 lots' &&
              t.trigger.userId === collab.userId &&
              t.trigger.via === 'text',
          ),
      );
      await leakCheck();

      m = marks();
      expect(
        await turn(
          id,
          { trade: { interviewerSide: 'buy', quantity: 1 }, reveal: true },
          'I buy one.',
        ),
      ).toMatchObject({ ok: true, version: 4 });
      await expectStep(m, 4, ['interviewer:answer', 'round:4']);
      let g = await gameNow();
      expect(g).toMatchObject({ position: -1, cash: 60000, revealed: 1, quote: null });
      const view4 = (await os.waitFor('round.updated', (e) => e.round.version === 4)).round;
      expect(view4.questions[1]?.game?.components).toEqual([
        { label: 'First', value: VALUES[0] },
        { label: 'Second', value: null },
      ]);
      await leakCheck();

      res = await quote(owner, id, { index: 1, bid: 63000, ask: 64500, size: 1 });
      expect(res.status).toBe(200);
      responses.push(res.text);
      expect(QuantRoundView.parse(res.json).version).toBe(5);
      expect((await padMessages(id)).at(-1)).toMatchObject({
        userId: owner.userId,
        text: '63000 bid, 64500 offered, 1 lot',
      });
      await leakCheck();
      expect(await turn(id, { trade: { interviewerSide: 'buy', quantity: 1 } })).toMatchObject({
        ok: true,
        version: 6,
      });
      g = await gameNow();
      expect(g).toMatchObject({ position: -2, cash: 124500, quote: null });
      await leakCheck();

      m = marks();
      expect(await closeCurrent(id, { score: 0.7, summary: 'VERDICT-SUMMARY-GAME' })).toMatchObject(
        { ok: true, version: 7, clock: { index: 2 } },
      );
      await expectStep(m, 7, ['interviewer:feedback', 'interviewer:question', 'round:7']);
      g = await gameNow();
      const pnl = 124500 - 2 * TRUE_VALUE;
      expect(g.settlement).toMatchObject({ value: TRUE_VALUE });
      expect(g.settlement?.pnl).toBeCloseTo(pnl, 6);
      const view7 = (await os.waitFor('round.updated', (e) => e.round.version === 7)).round;
      expect(view7.questions[1]?.game?.components.map((c) => c.value)).toEqual(VALUES);
      expect(view7.questions[1]?.game?.settlement).toEqual(g.settlement);
      await leakCheck();

      expect(await gameEvents(id)).toEqual([
        'question:0',
        'question:1',
        'game:1:quote',
        'game:1:trade',
        'game:1:reveal',
        'game:1:quote',
        'game:1:trade',
        'game:1:settle',
        'question:2',
      ]);
      const playback = Playback.parse((await owner.get(`/api/pads/${id}/playback`)).json);
      expect(
        playback.events.flatMap((e) => (e.event.type === 'game' ? [e.event.entry] : [])),
      ).toEqual(gameView(g).log);

      expect((await owner.post(`/api/pads/${id}/end`)).status).toBe(200);
      await until(
        async () => (await owner.get(`/api/pads/${id}/report`)).json?.status !== 'pending',
      );
      const report = await owner.get(`/api/pads/${id}/report`);
      expect(report.status).toBe(200);
      row = await roundRow(id);
      const game = row.state.questions[1]?.game;
      if (!game) throw new Error('no game');
      expect(Report.parse(report.json).quant?.questions[1]).toEqual({
        index: 1,
        questionId: gameId,
        topic: MM_TOPIC.slug,
        topicTitle: MM_TOPIC.title,
        subtopic: '',
        difficulty: 'medium',
        type: 'game',
        prompt: content.prompt,
        unit: null,
        solution: gameSolution(gameStats(game.spec)),
        keyPoints: [],
        explanation: content.explanation,
        status: 'answered',
        verdict: { score: 0.7, summary: 'VERDICT-SUMMARY-GAME' },
        hintsGiven: 0,
        hintsAvailable: 2,
        hintRungs: [],
        followUpAsked: false,
        own: false,
        posedAt: row.state.questions[1]?.posedAt,
        closedAt: row.state.questions[1]?.closedAt,
        timeSec: expect.any(Number),
        budgetSec: expect.any(Number),
        game: gameReview(game),
      });
      expect(report.text).not.toMatch(/COUNTERPARTY|GAMEHINT/);
      const recorded = await db()
        .select({ questionId: quantRoundAnswers.questionId })
        .from(quantRoundAnswers)
        .where(eq(quantRoundAnswers.padId, id));
      expect(row.state.questions.map((q) => q.verdict !== null)).toEqual([true, true, true]);
      expect(recorded.map((r) => r.questionId).sort()).toEqual(
        [row.state.questions[0]?.questionId, row.state.questions[2]?.questionId].sort(),
      );
      for (const s of sockets) s.close();
    });
  });

  it('a quote racing the interviewer’s step: the quote is decided again, the step goes stale', async () => {
    const owner = await account('Racer');
    const pad = await atTheGame(owner);
    const id = pad.id;
    let bid = 50000;
    for (let i = 0; i < 8; i++) {
      const row = await roundRow(id);
      bid += 1;
      const [res, step] = await Promise.all([
        quote(owner, id, { index: 1, bid, ask: bid + 10000, size: 1 }),
        fake.deps.applyQuantStep?.(id, {
          type: 'turn',
          version: row.version,
          index: 1,
          kind: 'chat',
          say: `Race ${i}.`,
          action: 'stay',
        }),
      ]);
      expect(res.status, res.text).toBe(200);
      const after = await roundRow(id);
      expect(after.version).toBe(row.version + (step?.ok ? 2 : 1));
      if (!step?.ok) expect(step).toEqual({ ok: false, reason: 'stale' });
      expect(after.state.questions[1]?.game?.quote).toMatchObject({ bid, size: 1 });
    }
    const before = (await roundRow(id)).version;
    const both = await Promise.all([
      quote(owner, id, { index: 1, bid: 40000, ask: 41000, size: 1 }),
      quote(owner, id, { index: 1, bid: 42000, ask: 43000, size: 1 }),
    ]);
    expect(both.map((r) => r.status)).toEqual([200, 200]);
    const row = await roundRow(id);
    expect(row.version).toBe(before + 2);
    const quotes = row.state.questions[1]?.game?.events.filter((e) => e.kind === 'quote') ?? [];
    expect(quotes).toHaveLength(10);
    const texts = (await padMessages(id)).filter((msg) => msg.role === 'candidate');
    expect(texts).toHaveLength(10);
    expect((await gameEvents(id)).filter((e) => e === 'game:1:quote')).toHaveLength(10);
  });

  it('ending the pad mid-game settles it; the report shows it unfinished', async () => {
    const owner = await account('EndsEarly');
    const pad = await atTheGame(owner);
    const id = pad.id;
    expect((await quote(owner, id, { index: 1, bid: 50000, ask: 60000, size: 1 })).status).toBe(
      200,
    );
    expect((await owner.post(`/api/pads/${id}/end`)).status).toBe(200);
    const { state } = await roundRow(id);
    const g = state.questions[1]?.game;
    expect(state.questions[1]?.closedBy).toBe('ended');
    expect(g?.settlement).toMatchObject({ value: TRUE_VALUE, pnl: 0 });
    expect(g?.quote).toBeNull();
    expect((await gameEvents(id)).slice(-2)).toEqual(['game:1:quote', 'game:1:settle']);
    await until(async () => (await owner.get(`/api/pads/${id}/report`)).json?.status !== 'pending');
    const report = Report.parse((await owner.get(`/api/pads/${id}/report`)).json);
    expect(report.quant?.questions[1]).toMatchObject({
      type: 'game',
      status: 'unfinished',
      game: { value: TRUE_VALUE, pnl: 0, finalPosition: 0 },
    });
    await until(async () =>
      (await roundRow(id)).state.questions.every((q) => q.posedAt === null || q.verdict),
    );
    const recorded = await db()
      .select({ questionId: quantRoundAnswers.questionId })
      .from(quantRoundAnswers)
      .where(eq(quantRoundAnswers.padId, id));
    expect(recorded.map((r) => r.questionId)).toEqual([state.questions[0]?.questionId]);
  });
});
