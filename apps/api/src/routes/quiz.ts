import {
  type AnswerFeedback,
  type ClearQuizHistoryResponse,
  CreateAttemptRequest,
  type DeleteAttemptResponse,
  DISCUSSION_MAX_TURNS,
  DiscussionReplyRequest,
  type DiscussionReplyResponse,
  type DiscussionTurn,
  type QuizAttempt,
  type QuizAttemptSummary,
  type QuizDifficulty,
  type QuizHistoryPage,
  QuizHistoryQuery,
  type QuizQuestion,
  type QuizResponse,
  type QuizTopicStats,
  REVIEW_MAX,
  SubmitAnswerRequest,
  type Track,
  topicInTrack,
} from '@ipp/contracts';
import {
  quizAnswers,
  quizAttempts,
  quizQuestions,
  quizStandaloneAnswers,
  quizTopics,
} from '@ipp/db';
import { and, arrayOverlaps, asc, count, desc, eq, inArray, ne, sql } from '@ipp/db/orm';
import { Hono } from 'hono';
import { z } from 'zod';
import type { Ctx } from '../context';
import { type Env, parseBody, requireAccount } from '../http/app';
import {
  badRequest,
  conflict,
  HttpError,
  notFound,
  rateLimited,
  validationError,
} from '../http/errors';
import { isForeignKeyViolation } from '../pg';
import { refuseDuringQuantInterview } from '../quant/guard';
import {
  applySelfGrade,
  feedbackOf,
  gradeResponse,
  isDue,
  latestAnswerMap,
  latestAnswers,
  weakFirst,
} from '../quiz/answers';
import {
  type AttemptRow,
  answersOf,
  attemptScore,
  finishAttempt,
  lockAttempt,
  settleAttempt,
  settleAttemptsOf,
  timeLeftMs,
} from '../quiz/attempts';
import { CORRECT_THRESHOLD, publicQuestion } from '../quiz/grade';
import { loadRoadmapTopics, nodeFilter, roadmapTopics, subtopicCounts } from '../quiz/roadmap';
import { shuffle } from '../random';
import { quizBankRoutes } from './quiz-bank';

const HISTORY_PAGE = 30;

/** With its microseconds, which a `Date` drops: a cursor without them would skip or repeat rows. */
const STARTED_AT_EXACT = sql<string>`to_char(${quizAttempts.startedAt} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;

function parseCursor(cursor: string): { at: string; id: string } {
  const [at = '', id = ''] = cursor.split('_');
  if (!z.iso.datetime().safeParse(at).success || !z.uuid().safeParse(id).success)
    throw badRequest('Unknown cursor', 'bad_cursor');
  return { at, id };
}

export function quizRoutes(ctx: Ctx) {
  const r = new Hono<Env>();
  const { db } = ctx;
  r.route('/', quizBankRoutes(ctx));

  async function loadAttempt(id: string, userId: string): Promise<AttemptRow> {
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound('Attempt');
    const [row] = await db
      .select()
      .from(quizAttempts)
      .where(and(eq(quizAttempts.id, id), eq(quizAttempts.userId, userId)));
    if (!row) throw notFound('Attempt');
    return settleAttempt(db, row);
  }

  async function deleteLimit(userId: string) {
    const wait = await ctx.limiter.hit([
      { key: `histdel:u:${userId}`, ...ctx.config.limits.historyDeletes.userBurst },
    ]);
    if (wait > 0) throw rateLimited(wait);
  }

  async function unlessDeleted<T>(write: Promise<T>): Promise<T> {
    try {
      return await write;
    } catch (err) {
      if (isForeignKeyViolation(err)) throw notFound('Attempt');
      throw err;
    }
  }

  async function questionsOf(ids: string[]): Promise<Map<string, QuizQuestion>> {
    if (ids.length === 0) return new Map();
    const rows = await db.select().from(quizQuestions).where(inArray(quizQuestions.id, ids));
    return new Map(rows.map((q) => [q.id, q.data]));
  }

  async function topicsOn(track: Track): Promise<string[]> {
    const topics = await db
      .select({ slug: quizTopics.slug, track: quizTopics.track, also: quizTopics.also })
      .from(quizTopics);
    return topics.filter((t) => topicInTrack(t, track)).map((t) => t.slug);
  }

  /**
   * Open questions are left out (they are talked through in an interview now), and so is what the
   * bank has dropped since.
   */
  async function retryAttempt(id: string, userId: string): Promise<AttemptRow> {
    const from = await loadAttempt(id, userId);
    if (from.status !== 'finished')
      throw conflict('attempt_active', 'Finish this quiz before practising what it missed');
    const answers = await answersOf(db, from.id);
    const missed = from.questionIds.filter((q) => !answers.get(q)?.correct);
    const rows = missed.length
      ? await db
          .select({ id: quizQuestions.id, topic: quizQuestions.topic })
          .from(quizQuestions)
          .where(
            and(
              inArray(quizQuestions.id, missed),
              eq(quizQuestions.active, true),
              ne(quizQuestions.type, 'short'),
            ),
          )
      : [];
    if (rows.length === 0)
      throw conflict('nothing_to_retry', 'None of the missed questions can be practised again');
    const topicOf = new Map(rows.map((q) => [q.id, q.topic]));
    const [attempt] = await db
      .insert(quizAttempts)
      .values({
        userId,
        mode: 'practice',
        topics: [...new Set(topicOf.values())],
        questionIds: missed.filter((q) => topicOf.has(q)),
      })
      .returning();
    if (!attempt) throw new Error('attempt insert failed');
    return attempt;
  }

  async function reviewAttempt(track: Track, userId: string): Promise<AttemptRow> {
    const latest = db.$with('latest').as(latestAnswers(db, userId, { graded: true }));
    const due = await db
      .with(latest)
      .select({ id: quizQuestions.id, topic: quizQuestions.topic })
      .from(quizQuestions)
      .innerJoin(latest, eq(latest.questionId, quizQuestions.id))
      .where(
        and(
          inArray(quizQuestions.topic, await topicsOn(track)),
          eq(quizQuestions.active, true),
          ne(quizQuestions.type, 'short'),
          isDue(latest),
        ),
      )
      .orderBy(asc(latest.correct), asc(latest.answeredAt), asc(quizQuestions.id))
      .limit(REVIEW_MAX);
    if (due.length === 0) throw conflict('nothing_due', 'Nothing is due for review');
    const [attempt] = await db
      .insert(quizAttempts)
      .values({
        userId,
        mode: 'practice',
        topics: [...new Set(due.map((q) => q.topic))],
        questionIds: due.map((q) => q.id),
      })
      .returning();
    if (!attempt) throw new Error('attempt insert failed');
    return attempt;
  }

  async function view(attempt: AttemptRow): Promise<QuizAttempt> {
    const [qs, answers] = await Promise.all([
      questionsOf(attempt.questionIds),
      answersOf(db, attempt.id),
    ]);
    const ordered = attempt.questionIds
      .map((id) => qs.get(id))
      .filter((q): q is QuizQuestion => q !== undefined);
    const responses: Record<string, QuizResponse> = {};
    for (const [id, a] of answers) responses[id] = a.response;
    let feedback: AnswerFeedback[] = [];
    if (attempt.status === 'finished')
      feedback = ordered.map((q) => feedbackOf(q, answers.get(q.id)));
    else if (attempt.mode !== 'exam') {
      feedback = ordered
        .filter((q) => answers.has(q.id))
        .map((q) => feedbackOf(q, answers.get(q.id)));
    }
    return {
      id: attempt.id,
      mode: attempt.mode,
      topics: attempt.topics,
      status: attempt.status,
      questions: ordered.map(publicQuestion),
      responses,
      feedback,
      discussion: attempt.transcript,
      score: attempt.score,
      startedAt: attempt.startedAt.toISOString(),
      finishedAt: attempt.finishedAt?.toISOString() ?? null,
      timeLimitSec: attempt.timeLimitSec,
      timeLeftMs: timeLeftMs(attempt),
    };
  }

  r.get('/quiz/topics', async (c) => {
    const user = requireAccount(c);
    const latest = db.$with('latest').as(latestAnswers(db, user.id, { graded: true }));
    const practice = sql`${quizQuestions.active} and ${quizQuestions.type} <> 'short'`;
    const ofDifficulty = (d: QuizDifficulty) =>
      sql<number>`count(${quizQuestions.id}) filter (where ${practice} and ${quizQuestions.difficulty} = ${d})`.mapWith(
        Number,
      );
    const rows = await db
      .with(latest)
      .select({
        slug: quizTopics.slug,
        title: quizTopics.title,
        description: quizTopics.description,
        track: quizTopics.track,
        also: quizTopics.also,
        questionCount:
          sql<number>`count(${quizQuestions.id}) filter (where ${quizQuestions.active})`.mapWith(
            Number,
          ),
        shortCount:
          sql<number>`count(${quizQuestions.id}) filter (where ${quizQuestions.active} and ${quizQuestions.type} = 'short')`.mapWith(
            Number,
          ),
        answered: sql<number>`count(${latest.questionId})`.mapWith(Number),
        accuracy: sql<number | null>`avg(${latest.score})`.mapWith((v) =>
          v === null ? null : Number(v),
        ),
        practiceCount: sql<number>`count(${quizQuestions.id}) filter (where ${practice})`.mapWith(
          Number,
        ),
        practiceAnswered:
          sql<number>`count(${latest.questionId}) filter (where ${practice})`.mapWith(Number),
        practiceCorrect:
          sql<number>`count(*) filter (where ${practice} and ${latest.correct})`.mapWith(Number),
        practiceAccuracy: sql<
          number | null
        >`avg(${latest.score}) filter (where ${practice})`.mapWith((v) =>
          v === null ? null : Number(v),
        ),
        easy: ofDifficulty('easy'),
        medium: ofDifficulty('medium'),
        hard: ofDifficulty('hard'),
        due: sql<number>`count(*) filter (where ${practice} and ${isDue(latest)})`.mapWith(Number),
      })
      .from(quizTopics)
      .leftJoin(quizQuestions, eq(quizQuestions.topic, quizTopics.slug))
      .leftJoin(latest, eq(latest.questionId, quizQuestions.id))
      .groupBy(quizTopics.slug)
      .orderBy(quizTopics.title);
    const out: QuizTopicStats[] = rows.map(
      ({
        practiceCount,
        practiceAnswered,
        practiceCorrect,
        practiceAccuracy,
        easy,
        medium,
        hard,
        ...t
      }) => ({
        ...t,
        accuracy: t.answered > 0 ? t.accuracy : null,
        practice: {
          questionCount: practiceCount,
          answered: practiceAnswered,
          correct: practiceCorrect,
          accuracy: practiceAccuracy,
        },
        practiceByDifficulty: { easy, medium, hard },
      }),
    );
    return c.json(out);
  });

  r.get('/quiz/roadmap', async (c) => {
    const user = requireAccount(c);
    const [topics, counts] = await Promise.all([
      loadRoadmapTopics(db),
      subtopicCounts(db, user.id),
    ]);
    return c.json(roadmapTopics(topics, counts));
  });

  r.post('/quiz/attempts', async (c) => {
    const user = requireAccount(c);
    const body = await parseBody(c, CreateAttemptRequest);
    if ('retryOf' in body) {
      await refuseDuringQuantInterview(ctx, user.id);
      return c.json(await view(await retryAttempt(body.retryOf, user.id)));
    }
    if ('review' in body) {
      await refuseDuringQuantInterview(ctx, user.id);
      return c.json(await view(await reviewAttempt(body.review, user.id)));
    }
    const topics = [...new Set(body.topics)];
    const known = await db
      .select({ slug: quizTopics.slug })
      .from(quizTopics)
      .where(inArray(quizTopics.slug, topics));
    if (known.length !== topics.length) throw badRequest('Unknown topic', 'unknown_topic');
    const scope = body.nodes
      ? await nodeFilter(db, topics, body.nodes)
      : inArray(quizQuestions.topic, topics);
    const pool = await db
      .select({ id: quizQuestions.id })
      .from(quizQuestions)
      .where(
        and(
          scope,
          eq(quizQuestions.active, true),
          body.mode === 'discussion'
            ? eq(quizQuestions.type, 'short')
            : ne(quizQuestions.type, 'short'),
          body.difficulty ? eq(quizQuestions.difficulty, body.difficulty) : undefined,
          body.type ? eq(quizQuestions.type, body.type) : undefined,
        ),
      );
    if (pool.length === 0)
      throw new HttpError(
        404,
        'not_found',
        `There are no ${body.difficulty ? `${body.difficulty} ` : ''}questions to ask on these topics`,
      );

    let chosen: string[];
    if (!body.focusWeak) chosen = shuffle(pool.map((p) => p.id)).slice(0, body.count);
    else {
      const seen = await latestAnswerMap(db, user.id, { questionIds: pool.map((p) => p.id) });
      chosen = weakFirst(
        pool.map((p) => p.id),
        seen,
      ).slice(0, body.count);
      chosen = shuffle(chosen);
    }
    const [attempt] = await db
      .insert(quizAttempts)
      .values({
        userId: user.id,
        mode: body.mode,
        topics,
        questionIds: chosen,
        timeLimitSec: body.minutesPerQuestion ? body.minutesPerQuestion * 60 * chosen.length : null,
      })
      .returning();
    if (!attempt) throw new Error('attempt insert failed');
    return c.json(await view(attempt));
  });

  async function summaries(attempts: AttemptRow[]): Promise<QuizAttemptSummary[]> {
    const ids = attempts.map((a) => a.id);
    const answered = ids.length
      ? await db
          .select({ attemptId: quizAnswers.attemptId, n: count() })
          .from(quizAnswers)
          .where(inArray(quizAnswers.attemptId, ids))
          .groupBy(quizAnswers.attemptId)
      : [];
    const countOf = new Map(answered.map((a) => [a.attemptId, a.n]));
    return attempts.map((a) => ({
      id: a.id,
      mode: a.mode,
      topics: a.topics,
      status: a.status,
      score: a.score,
      startedAt: a.startedAt.toISOString(),
      finishedAt: a.finishedAt?.toISOString() ?? null,
      timeLimitSec: a.timeLimitSec,
      questionCount: a.questionIds.length,
      answeredCount: countOf.get(a.id) ?? 0,
    }));
  }

  /** For browser tabs older than `GET /quiz/history`: the newest 200, with no sign of the rest. */
  r.get('/quiz/attempts', async (c) => {
    const user = requireAccount(c);
    await settleAttemptsOf(db, user.id);
    const rows = await db
      .select()
      .from(quizAttempts)
      .where(eq(quizAttempts.userId, user.id))
      .orderBy(desc(quizAttempts.startedAt))
      .limit(200);
    return c.json(await summaries(rows));
  });

  r.get('/quiz/history', async (c) => {
    const user = requireAccount(c);
    const parsed = QuizHistoryQuery.safeParse(c.req.query());
    if (!parsed.success) throw validationError(parsed.error);
    const { track, topic, status, cursor } = parsed.data;
    const after = cursor === undefined ? null : parseCursor(cursor);
    await settleAttemptsOf(db, user.id);
    const slugs = await topicsOn(track);
    const onTrack = slugs.length ? arrayOverlaps(quizAttempts.topics, slugs) : sql`false`;
    const matching = and(
      onTrack,
      topic ? arrayOverlaps(quizAttempts.topics, [topic]) : undefined,
      status ? eq(quizAttempts.status, status) : undefined,
    );
    const mine = eq(quizAttempts.userId, user.id);
    const [[counts], rows] = await Promise.all([
      db
        .select({
          matching: sql<number>`count(*) filter (where ${matching})`.mapWith(Number),
          inTrack: sql<number>`count(*) filter (where ${onTrack})`.mapWith(Number),
          all: count(),
        })
        .from(quizAttempts)
        .where(mine),
      db
        .select({ attempt: quizAttempts, at: STARTED_AT_EXACT })
        .from(quizAttempts)
        .where(
          and(
            mine,
            matching,
            after
              ? sql`(${quizAttempts.startedAt}, ${quizAttempts.id}) < (${after.at}::timestamptz, ${after.id}::uuid)`
              : undefined,
          ),
        )
        .orderBy(desc(quizAttempts.startedAt), desc(quizAttempts.id))
        .limit(HISTORY_PAGE + 1),
    ]);
    const page = rows.slice(0, HISTORY_PAGE);
    const last = page.at(-1);
    const out: QuizHistoryPage = {
      items: await summaries(page.map((r) => r.attempt)),
      nextCursor: last && rows.length > HISTORY_PAGE ? `${last.at}_${last.attempt.id}` : null,
      matching: counts?.matching ?? 0,
      inTrack: counts?.inTrack ?? 0,
      all: counts?.all ?? 0,
    };
    return c.json(out);
  });

  r.delete('/quiz/attempts/:id', async (c) => {
    const user = requireAccount(c);
    await deleteLimit(user.id);
    const id = c.req.param('id');
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound('Attempt');
    const [row] = await db
      .delete(quizAttempts)
      .where(and(eq(quizAttempts.id, id), eq(quizAttempts.userId, user.id)))
      .returning({ id: quizAttempts.id });
    if (!row) throw notFound('Attempt');
    const out: DeleteAttemptResponse = { attemptId: row.id };
    return c.json(out);
  });

  r.delete('/quiz/history', async (c) => {
    const user = requireAccount(c);
    await deleteLimit(user.id);
    const out: ClearQuizHistoryResponse = await db.transaction(async (tx) => {
      const attempts = await tx
        .delete(quizAttempts)
        .where(eq(quizAttempts.userId, user.id))
        .returning({ id: quizAttempts.id });
      const bank = await tx
        .delete(quizStandaloneAnswers)
        .where(eq(quizStandaloneAnswers.userId, user.id))
        .returning({ id: quizStandaloneAnswers.questionId });
      return { attempts: attempts.length, bankAnswers: bank.length };
    });
    return c.json(out);
  });

  r.get('/quiz/attempts/:id', async (c) => {
    const user = requireAccount(c);
    await refuseDuringQuantInterview(ctx, user.id);
    return c.json(await view(await loadAttempt(c.req.param('id'), user.id)));
  });

  r.post('/quiz/attempts/:id/answers', async (c) => {
    const user = requireAccount(c);
    await refuseDuringQuantInterview(ctx, user.id);
    const attempt = await loadAttempt(c.req.param('id'), user.id);
    const body = await parseBody(c, SubmitAnswerRequest);
    if (!attempt.questionIds.includes(body.questionId))
      throw badRequest('Question is not part of this attempt');
    if (attempt.mode === 'discussion')
      throw badRequest('A discussion is answered in conversation', 'discussion_attempt');
    const wait = await ctx.limiter.hit([
      { key: `quiz:u:${user.id}`, ...ctx.config.limits.quizAnswers.userBurst },
    ]);
    if (wait > 0) throw rateLimited(wait);
    const q = (await questionsOf([body.questionId])).get(body.questionId);
    if (!q) throw notFound('Question');
    if (q.type !== body.response.type)
      throw badRequest('Response type does not match the question');
    const [existing] = await db
      .select()
      .from(quizAnswers)
      .where(and(eq(quizAnswers.attemptId, attempt.id), eq(quizAnswers.questionId, q.id)));

    const selfGrade = applySelfGrade(existing, body.response);
    if (attempt.status === 'finished' && !selfGrade)
      throw conflict('attempt_finished', 'This attempt is finished');
    if (existing && attempt.mode === 'practice' && !selfGrade) {
      throw conflict('already_answered', 'This question has already been answered');
    }

    const response = selfGrade?.response ?? body.response;
    const graded = selfGrade?.graded ?? (await gradeResponse(ctx, user.id, q, body.response));
    const values = {
      attemptId: attempt.id,
      questionId: q.id,
      response,
      ...graded,
      answeredAt: new Date(),
    };
    const saved = await db.transaction(async (tx) => {
      const now = await lockAttempt(tx, attempt.id);
      if (now.status === 'finished' && !selfGrade)
        throw conflict('attempt_finished', 'This attempt is finished');
      const [row] = await tx
        .insert(quizAnswers)
        .values(values)
        .onConflictDoUpdate({
          target: [quizAnswers.attemptId, quizAnswers.questionId],
          set: values,
        })
        .returning();
      if (now.status === 'finished')
        await tx
          .update(quizAttempts)
          .set({ score: await attemptScore(tx, now) })
          .where(eq(quizAttempts.id, now.id));
      return row;
    });
    if (attempt.mode === 'exam' && attempt.status === 'active')
      return c.json({ recorded: true as const });
    return c.json(feedbackOf(q, saved));
  });

  /**
   * Discussion mode: the candidate's next turn on one question. The interviewer (on the user's
   * own key) either asks a follow-up or closes the question, which records the graded answer.
   * Nothing is stored when the model cannot answer, so the same turn can be sent again.
   */
  r.post('/quiz/attempts/:id/discussion', async (c) => {
    const user = requireAccount(c);
    await refuseDuringQuantInterview(ctx, user.id);
    const attempt = await loadAttempt(c.req.param('id'), user.id);
    const body = await parseBody(c, DiscussionReplyRequest);
    if (attempt.mode !== 'discussion')
      throw badRequest('This attempt is not a discussion', 'not_a_discussion');
    if (attempt.status === 'finished')
      throw conflict('attempt_finished', 'This attempt is finished');
    if (!attempt.questionIds.includes(body.questionId))
      throw badRequest('Question is not part of this attempt');
    const wait = await ctx.limiter.hit([
      { key: `quiz:u:${user.id}`, ...ctx.config.limits.quizAnswers.userBurst },
    ]);
    if (wait > 0) throw rateLimited(wait);
    const q = (await questionsOf([body.questionId])).get(body.questionId);
    if (q?.type !== 'short') throw notFound('Question');
    if ((await answersOf(db, attempt.id)).has(q.id))
      throw conflict('already_answered', 'This question has already been answered');

    const turns: DiscussionTurn[] = [
      ...(attempt.transcript[q.id] ?? []),
      { role: 'candidate', text: body.text },
    ];
    const said = turns.filter((t) => t.role === 'candidate');
    const final = said.length >= DISCUSSION_MAX_TURNS;
    const step = await ctx.ai.discussShortAnswer(user.id, q, turns, final);
    if (!step) {
      if ((await ctx.ai.keyState(user.id)) !== 'active')
        throw conflict('ai_key_missing', 'Add your AI API key first');
      throw new HttpError(
        503,
        'interviewer_unavailable',
        'The interviewer could not reply. Try again.',
      );
    }
    const closed = final || !step.followUp;
    if (!closed) turns.push({ role: 'interviewer', text: step.followUp });
    await db
      .update(quizAttempts)
      .set({ transcript: { ...attempt.transcript, [q.id]: turns } })
      .where(eq(quizAttempts.id, attempt.id));
    const out: DiscussionReplyResponse = { turns, feedback: null };
    if (closed) {
      const score = Math.max(0, Math.min(1, step.score));
      const [saved] = await unlessDeleted(
        db
          .insert(quizAnswers)
          .values({
            attemptId: attempt.id,
            questionId: q.id,
            response: { type: 'short', text: said.map((t) => t.text).join('\n\n') },
            score,
            correct: score >= CORRECT_THRESHOLD,
            feedback: step.feedback,
            gradedBy: 'ai',
            needsSelfGrade: false,
          })
          .returning(),
      );
      out.feedback = feedbackOf(q, saved);
    }
    return c.json(out);
  });

  r.post('/quiz/attempts/:id/finish', async (c) => {
    const user = requireAccount(c);
    await refuseDuringQuantInterview(ctx, user.id);
    const attempt = await loadAttempt(c.req.param('id'), user.id);
    return c.json(await view(await finishAttempt(db, attempt.id)));
  });

  return r;
}
