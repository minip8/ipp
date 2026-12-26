/** How an attempt ends: by its user, or by the clock of a timed exam. */
import { type Db, quizAnswers, quizAttempts } from '@ipp/db';
import { and, eq, isNotNull } from '@ipp/db/orm';
import { notFound } from '../http/errors';
import type { AnswerRow } from './answers';

export type AttemptRow = typeof quizAttempts.$inferSelect;
type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

/**
 * How long after its deadline an exam still takes answers: the browser sends what is chosen when
 * its own countdown reaches zero, and those requests need time to arrive.
 */
const GRACE_MS = 10_000;

const deadlineOf = (a: AttemptRow): number | null =>
  a.timeLimitSec === null ? null : a.startedAt.getTime() + a.timeLimitSec * 1000;

export function timeLeftMs(a: AttemptRow): number | null {
  const deadline = deadlineOf(a);
  return deadline === null || a.status === 'finished' ? null : Math.max(0, deadline - Date.now());
}

function isOverdue(a: AttemptRow): boolean {
  const deadline = deadlineOf(a);
  return a.status === 'active' && deadline !== null && Date.now() > deadline + GRACE_MS;
}

export async function answersOf(db: Db | Tx, attemptId: string): Promise<Map<string, AnswerRow>> {
  const rows = await db.select().from(quizAnswers).where(eq(quizAnswers.attemptId, attemptId));
  return new Map(rows.map((a) => [a.questionId, a]));
}

export async function attemptScore(db: Db | Tx, attempt: AttemptRow): Promise<number> {
  const answers = await answersOf(db, attempt.id);
  const total = attempt.questionIds.reduce((s, id) => s + (answers.get(id)?.score ?? 0), 0);
  return attempt.questionIds.length ? total / attempt.questionIds.length : 0;
}

/**
 * Finishing and recording an answer both take this lock first. Without it an answer could land
 * just after the score was added up, and be shown but not counted.
 */
export async function lockAttempt(tx: Tx, id: string): Promise<AttemptRow> {
  const [row] = await tx
    .select()
    .from(quizAttempts)
    .where(eq(quizAttempts.id, id))
    .for('no key update');
  if (!row) throw notFound('Attempt');
  return row;
}

/** Ends an attempt once, whoever else is ending it, and returns it as it is then. */
export async function finishAttempt(db: Db, id: string): Promise<AttemptRow> {
  return db.transaction(async (tx) => {
    const attempt = await lockAttempt(tx, id);
    if (attempt.status === 'finished') return attempt;
    const finishedAt = new Date(Math.min(Date.now(), deadlineOf(attempt) ?? Infinity));
    const [done] = await tx
      .update(quizAttempts)
      .set({ status: 'finished', score: await attemptScore(tx, attempt), finishedAt })
      .where(eq(quizAttempts.id, id))
      .returning();
    return done ?? attempt;
  });
}

/** The attempt as its clock leaves it: an exam whose time ran out unwatched is finished now. */
export async function settleAttempt(db: Db, attempt: AttemptRow): Promise<AttemptRow> {
  return isOverdue(attempt) ? finishAttempt(db, attempt.id) : attempt;
}

export async function settleAttemptsOf(db: Db, userId: string): Promise<void> {
  const timed = await db
    .select()
    .from(quizAttempts)
    .where(
      and(
        eq(quizAttempts.userId, userId),
        eq(quizAttempts.status, 'active'),
        isNotNull(quizAttempts.timeLimitSec),
      ),
    );
  for (const attempt of timed) await settleAttempt(db, attempt);
}
