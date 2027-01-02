import {
  type AnswerFeedback,
  COMPANY_SLUGS,
  companyHasWord,
  type QuizBank,
  type QuizBankItem,
  type QuizBankQuestion,
  type QuizQuestion,
  QuizSearchQuery,
  type QuizSearchResults,
  Slug,
  SubmitStandaloneAnswerRequest,
  searchWords,
  topicInTrack,
} from '@ipp/contracts';
import { quizQuestions, quizStandaloneAnswers, quizTopics } from '@ipp/db';
import { and, eq, inArray, lte, or, type SQL, sql } from '@ipp/db/orm';
import { Hono } from 'hono';
import type { Ctx } from '../context';
import { type Env, parseBody, requireAccount } from '../http/app';
import { badRequest, notFound, rateLimited, validationError } from '../http/errors';
import { refuseDuringQuantInterview } from '../quant/guard';
import {
  applySelfGrade,
  feedbackOf,
  gradeResponse,
  latestAnswerMap,
  type RecordedAnswer,
  statusOf,
} from '../quiz/answers';
import { publicQuestion } from '../quiz/grade';

const SEARCH_SHOWN = 5;

/** What `publicQuestion` shows of a question, and nothing else: see `searchWords`. */
const PUBLIC_TEXT = sql`lower(concat_ws(E'\\n',
  ${quizQuestions.subtopic},
  ${quizQuestions.data} ->> 'prompt',
  case when ${quizQuestions.type} = 'output' then ${quizQuestions.data} ->> 'code' end,
  case when ${quizQuestions.type} in ('single', 'multiple') then (
    select string_agg(choice ->> 'text', E'\\n')
    from jsonb_array_elements(${quizQuestions.data} -> 'choices') as choice
  ) end
))`;

const hasWord = (word: string): SQL | undefined =>
  or(
    sql`strpos(${PUBLIC_TEXT}, ${word}) > 0`,
    ...COMPANY_SLUGS.filter((c) => companyHasWord(c, word)).map(
      (company) =>
        sql`${quizQuestions.data} -> 'companies' @> ${JSON.stringify([{ company }])}::jsonb`,
    ),
  );

const DIFFICULTY_RANK = { easy: 0, medium: 1, hard: 2 } as const;

function bankOrder(a: QuizQuestion, b: QuizQuestion): number {
  return (
    a.subtopic.localeCompare(b.subtopic) ||
    DIFFICULTY_RANK[a.difficulty] - DIFFICULTY_RANK[b.difficulty] ||
    a.id.localeCompare(b.id)
  );
}

function itemOf(q: QuizQuestion, a: RecordedAnswer | undefined): QuizBankItem {
  return {
    question: publicQuestion(q),
    status: statusOf(a),
    score: a && !a.needsSelfGrade ? a.score : null,
    answeredAt: a?.answeredAt.toISOString() ?? null,
  };
}

export function quizBankRoutes(ctx: Ctx) {
  const r = new Hono<Env>();
  const { db } = ctx;

  async function activeQuestion(id: string): Promise<QuizQuestion> {
    if (!Slug.safeParse(id).success) throw notFound('Question');
    const [row] = await db
      .select({ data: quizQuestions.data })
      .from(quizQuestions)
      .where(and(eq(quizQuestions.id, id), eq(quizQuestions.active, true)));
    if (!row) throw notFound('Question');
    return row.data;
  }

  r.get('/quiz/topics/:slug/questions', async (c) => {
    const user = requireAccount(c);
    const slug = c.req.param('slug');
    if (!Slug.safeParse(slug).success) throw notFound('Topic');
    const [topic] = await db.select().from(quizTopics).where(eq(quizTopics.slug, slug));
    if (!topic) throw notFound('Topic');
    const rows = await db
      .select({ data: quizQuestions.data })
      .from(quizQuestions)
      .where(and(eq(quizQuestions.topic, slug), eq(quizQuestions.active, true)));
    const questions = rows.map((q) => q.data).sort(bankOrder);
    const latest = await latestAnswerMap(db, user.id, { questionIds: questions.map((q) => q.id) });
    const out: QuizBank = {
      topic: {
        slug: topic.slug,
        title: topic.title,
        description: topic.description,
        track: topic.track,
        also: topic.also,
      },
      items: questions.map((q) => itemOf(q, latest.get(q.id))),
    };
    return c.json(out);
  });

  r.get('/quiz/search', async (c) => {
    requireAccount(c);
    const parsed = QuizSearchQuery.safeParse(c.req.query());
    if (!parsed.success) throw validationError(parsed.error);
    const { track, q } = parsed.data;
    const topics = (await db.select().from(quizTopics))
      .filter((t) => topicInTrack(t, track))
      .sort((a, b) => a.position - b.position || a.title.localeCompare(b.title));
    const found = db.$with('found').as(
      db
        .select({
          topic: quizQuestions.topic,
          data: quizQuestions.data,
          count: sql<number>`count(*) over (partition by ${quizQuestions.topic})`
            .mapWith(Number)
            .as('count'),
          place:
            sql<number>`row_number() over (partition by ${quizQuestions.topic} order by ${quizQuestions.subtopic}, ${quizQuestions.id})`
              .mapWith(Number)
              .as('place'),
        })
        .from(quizQuestions)
        .where(
          and(
            eq(quizQuestions.active, true),
            inArray(
              quizQuestions.topic,
              topics.map((t) => t.slug),
            ),
            ...searchWords(q).map(hasWord),
          ),
        ),
    );
    const rows = await db
      .with(found)
      .select()
      .from(found)
      .where(lte(found.place, SEARCH_SHOWN))
      .orderBy(found.place);
    const out: QuizSearchResults = {
      topics: topics.flatMap((t) => {
        const of = rows.filter((row) => row.topic === t.slug);
        const count = of[0]?.count;
        return count === undefined
          ? []
          : [
              {
                slug: t.slug,
                title: t.title,
                count,
                questions: of.map((row) => publicQuestion(row.data)),
              },
            ];
      }),
    };
    return c.json(out);
  });

  r.get('/quiz/questions/:id', async (c) => {
    const user = requireAccount(c);
    await refuseDuringQuantInterview(ctx, user.id);
    const q = await activeQuestion(c.req.param('id'));
    const a = (await latestAnswerMap(db, user.id, { questionIds: [q.id] })).get(q.id);
    const out: QuizBankQuestion = {
      ...itemOf(q, a),
      response: a?.response ?? null,
      feedback: a ? feedbackOf(q, a) : null,
    };
    return c.json(out);
  });

  r.post('/quiz/questions/:id/answers', async (c) => {
    const user = requireAccount(c);
    await refuseDuringQuantInterview(ctx, user.id);
    const body = await parseBody(c, SubmitStandaloneAnswerRequest);
    const wait = await ctx.limiter.hit([
      { key: `quiz:u:${user.id}`, ...ctx.config.limits.quizAnswers.userBurst },
    ]);
    if (wait > 0) throw rateLimited(wait);
    const q = await activeQuestion(c.req.param('id'));
    if (q.type !== body.response.type)
      throw badRequest('Response type does not match the question');
    const [existing] = await db
      .select()
      .from(quizStandaloneAnswers)
      .where(
        and(eq(quizStandaloneAnswers.userId, user.id), eq(quizStandaloneAnswers.questionId, q.id)),
      );
    const selfGrade = applySelfGrade(existing, body.response);
    const response = selfGrade?.response ?? body.response;
    const graded = selfGrade?.graded ?? (await gradeResponse(ctx, user.id, q, body.response));
    const values = {
      userId: user.id,
      questionId: q.id,
      response,
      ...graded,
      answeredAt: new Date(),
    };
    const [saved] = await db
      .insert(quizStandaloneAnswers)
      .values(values)
      .onConflictDoUpdate({
        target: [quizStandaloneAnswers.userId, quizStandaloneAnswers.questionId],
        set: values,
      })
      .returning();
    const out: AnswerFeedback = feedbackOf(q, saved);
    return c.json(out);
  });

  return r;
}
