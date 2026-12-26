import {
  PROGRESS_RECENT,
  PROGRESS_WEEKS,
  type Progress,
  type ProgressDay,
  type ProgressItem,
  type ProgressWeek,
} from '@ipp/contracts';
import {
  drillRuns,
  interviews,
  localRuns,
  minigameRuns,
  pads,
  problems,
  quizAttempts,
  quizQuestions,
  quizStandaloneAnswers,
  quizTopics,
} from '@ipp/db';
import { and, count, desc, eq, isNotNull, isNull, max, min, type SQL, sql } from '@ipp/db/orm';
import type { Ctx } from '../context';
import { padSummaries, soloPad } from '../pads/list';
import { settleAttemptsOf } from '../quiz/attempts';

const DAY_MS = 86_400_000;

/** The calendar of someone `offsetMin` east of UTC: weeks begin on Monday, as `date_trunc` has it. */
export function progressCalendar(now: Date, offsetMin: number) {
  const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  const today = Math.floor((now.getTime() + offsetMin * 60_000) / DAY_MS) * DAY_MS;
  const monday = today - ((new Date(today).getUTCDay() + 6) % 7) * DAY_MS;
  const from = monday - (PROGRESS_WEEKS - 1) * 7 * DAY_MS;
  return {
    today: day(today),
    week: day(monday),
    lastWeek: day(monday - 7 * DAY_MS),
    from: day(from),
    since: new Date(from - offsetMin * 60_000),
  };
}

const localDay = (at: SQL | typeof localRuns.ranAt, offsetMin: number) =>
  sql<string>`(${at} at time zone 'UTC' + make_interval(mins => ${offsetMin}::int))::date`;

/** A day, or a whole week when `day` is null. */
type Counted = Omit<ProgressDay, 'day'> & {
  day: string | null;
  week: string | null;
  solved: number;
};

async function counts(ctx: Ctx, userId: string, offsetMin: number, since: Date) {
  const from = sql`${since.toISOString()}::timestamptz`;
  const rows = await ctx.db.execute<Counted & Record<string, unknown>>(sql`
    with done(kind, item, solved, at) as (
      select 'problem', problem_slug, coalesce(mode = 'submit' and verdict = 'accepted', false), created_at
        from runs where user_id = ${userId} and problem_slug is not null and created_at >= ${from}
      union all
      select 'problem', problem_slug, mode = 'submit' and verdict = 'accepted', ran_at
        from local_runs where user_id = ${userId} and ran_at >= ${from}
      union all
      select 'question', null, false, a.answered_at
        from quiz_answers a join quiz_attempts t on t.id = a.attempt_id
        where t.user_id = ${userId} and a.answered_at >= ${from}
      union all
      select 'question', null, false, answered_at
        from quiz_standalone_answers where user_id = ${userId} and answered_at >= ${from}
      union all
      select 'question', null, false, answered_at
        from quant_round_answers where user_id = ${userId} and answered_at >= ${from}
      union all
      select 'interview', null, false, started_at
        from interviews where owner_id = ${userId} and started_at >= ${from}
      union all
      select 'interview', null, false, pads.started_at
        from pads join pad_members m on m.pad_id = pads.id and m.user_id = ${userId} and m.role <> 'observer'
        where pads.started_at >= ${from} and pads.interview_id is null and not pads.clock_waiting
          and not ${soloPad(ctx)}
      union all
      select 'game', null, false, finished_at
        from drill_runs where user_id = ${userId} and finished_at >= ${from}
      union all
      select 'game', null, false, finished_at
        from minigame_runs where user_id = ${userId} and finished_at >= ${from}
    ), dated as (select *, ${localDay(sql`at`, offsetMin)} as day from done),
    weekly as (select *, date_trunc('week', day)::date as week from dated)
    select day::text as day, week::text as week,
      count(distinct item)::int as problems,
      (count(distinct item) filter (where solved))::int as solved,
      (count(*) filter (where kind = 'question'))::int as questions,
      (count(*) filter (where kind = 'interview'))::int as interviews,
      (count(*) filter (where kind = 'game'))::int as games
    from weekly
    group by grouping sets ((day), (week))
    order by day`);
  return [...rows];
}

async function recent(ctx: Ctx, userId: string, offsetMin: number): Promise<ProgressItem[]> {
  const { db } = ctx;
  const N = PROGRESS_RECENT;
  // The second column. The expression again would be another one: its parameter has another number.
  const byDay = sql.raw('2');
  const [solo, staged, tests, quizzes, topics, bank, editor, drills, games] = await Promise.all([
    padSummaries(ctx, userId, {
      where: and(isNull(pads.interviewId), isNull(pads.assessmentId), eq(pads.clockWaiting, false)),
      limit: N,
    }),
    db
      .select()
      .from(interviews)
      .where(eq(interviews.ownerId, userId))
      .orderBy(desc(interviews.startedAt))
      .limit(N),
    db
      .select({ id: pads.assessmentId, at: min(pads.startedAt), problems: count() })
      .from(pads)
      .where(and(eq(pads.ownerId, userId), isNotNull(pads.assessmentId)))
      .groupBy(pads.assessmentId)
      .orderBy(desc(min(pads.startedAt)))
      .limit(N),
    db
      .select()
      .from(quizAttempts)
      .where(eq(quizAttempts.userId, userId))
      .orderBy(desc(quizAttempts.startedAt))
      .limit(N),
    db.select({ slug: quizTopics.slug, title: quizTopics.title }).from(quizTopics),
    db
      .select({
        topic: quizQuestions.topic,
        day: localDay(sql`${quizStandaloneAnswers.answeredAt}`, offsetMin),
        at: max(quizStandaloneAnswers.answeredAt),
        answered: count(),
      })
      .from(quizStandaloneAnswers)
      .innerJoin(quizQuestions, eq(quizQuestions.id, quizStandaloneAnswers.questionId))
      .where(eq(quizStandaloneAnswers.userId, userId))
      .groupBy(quizQuestions.topic, byDay)
      .orderBy(desc(max(quizStandaloneAnswers.answeredAt)))
      .limit(N),
    db
      .select({
        slug: localRuns.problemSlug,
        day: localDay(localRuns.ranAt, offsetMin),
        at: max(localRuns.ranAt),
        solved: sql<boolean>`bool_or(${localRuns.mode} = 'submit' and ${localRuns.verdict} = 'accepted')`,
        title: max(problems.title),
      })
      .from(localRuns)
      .leftJoin(problems, eq(problems.slug, localRuns.problemSlug))
      .where(eq(localRuns.userId, userId))
      .groupBy(localRuns.problemSlug, byDay)
      .orderBy(desc(max(localRuns.ranAt)))
      .limit(N),
    db
      .select({ at: drillRuns.finishedAt, score: drillRuns.score })
      .from(drillRuns)
      .where(eq(drillRuns.userId, userId))
      .orderBy(desc(drillRuns.finishedAt))
      .limit(N),
    db
      .select({
        at: minigameRuns.finishedAt,
        game: minigameRuns.game,
        score: minigameRuns.score,
      })
      .from(minigameRuns)
      .where(eq(minigameRuns.userId, userId))
      .orderBy(desc(minigameRuns.finishedAt))
      .limit(N),
  ]);
  const titleOf = new Map(topics.map((t) => [t.slug, t.title]));
  const items: ProgressItem[] = [
    ...solo.map((pad) => ({ type: 'pad' as const, at: pad.startedAt, pad })),
    ...staged.map((i) => ({
      type: 'interview' as const,
      at: i.startedAt.toISOString(),
      id: i.id,
      title: i.title,
      active: i.status === 'active',
    })),
    ...tests.flatMap((t) =>
      t.id && t.at
        ? [{ type: 'assessment' as const, at: t.at.toISOString(), id: t.id, problems: t.problems }]
        : [],
    ),
    ...quizzes.map((a) => ({
      type: 'quiz' as const,
      at: a.startedAt.toISOString(),
      id: a.id,
      mode: a.mode,
      topics: a.topics.map((slug) => titleOf.get(slug) ?? slug),
      questions: a.questionIds.length,
      active: a.status === 'active',
      score: a.status === 'finished' ? a.score : null,
    })),
    ...bank.flatMap((b) =>
      b.at
        ? [
            {
              type: 'bank' as const,
              at: b.at.toISOString(),
              topic: b.topic,
              title: titleOf.get(b.topic) ?? b.topic,
              answered: b.answered,
            },
          ]
        : [],
    ),
    ...editor.flatMap((e) =>
      e.at
        ? [
            {
              type: 'editor' as const,
              at: e.at.toISOString(),
              slug: e.slug,
              title: e.title ?? e.slug,
              solved: e.solved,
            },
          ]
        : [],
    ),
    ...drills.map((d) => ({ type: 'drill' as const, at: d.at.toISOString(), score: d.score })),
    ...games.map((g) => ({
      type: 'game' as const,
      at: g.at.toISOString(),
      game: g.game,
      score: g.score,
    })),
  ];
  return items.sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, N);
}

/** What the user did, everywhere on the site and in their editor. Only their own rows are read. */
export async function progressOf(ctx: Ctx, userId: string, offsetMin: number): Promise<Progress> {
  await settleAttemptsOf(ctx.db, userId);
  const calendar = progressCalendar(new Date(), offsetMin);
  const [counted, items] = await Promise.all([
    counts(ctx, userId, offsetMin, calendar.since),
    recent(ctx, userId, offsetMin),
  ]);
  const weekOf = (monday: string): ProgressWeek => {
    const row = counted.find((r) => r.day === null && r.week === monday);
    return {
      solved: row?.solved ?? 0,
      questions: row?.questions ?? 0,
      interviews: row?.interviews ?? 0,
      games: row?.games ?? 0,
    };
  };
  return {
    from: calendar.from,
    today: calendar.today,
    days: counted.flatMap(({ day, problems, questions, interviews, games }) =>
      day === null ? [] : [{ day, problems, questions, interviews, games }],
    ),
    week: weekOf(calendar.week),
    lastWeek: weekOf(calendar.lastWeek),
    recent: items,
  };
}
