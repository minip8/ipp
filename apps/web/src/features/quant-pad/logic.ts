/**
 * Pure rules for a quant pad: which question is current, its clock, what the panel heads it
 * with, and the phone layout's panes. The view (`QuantRoundView`) is all the browser knows about
 * the round: how each question closed, but never a verdict.
 */
import { isPaused, type QuantQuestionView, type QuantRoundView } from '@ipp/contracts';
import { formatClock, plural } from '@/lib/format';

export function currentQuestion(round: QuantRoundView): QuantQuestionView | null {
  if (round.phase !== 'asking') return null;
  const last = round.questions.at(-1);
  return last && last.closedAt === null ? last : null;
}

export function earlierQuestions(round: QuantRoundView): QuantQuestionView[] {
  const current = currentQuestion(round);
  return round.questions.filter((q) => q !== current);
}

export function closedLabel(q: Pick<QuantQuestionView, 'closedBy'>): string | null {
  switch (q.closedBy) {
    case 'timeout':
      return 'Timed out';
    case 'round_time':
      return 'Out of time';
    default:
      return null;
  }
}

export const isHosted = (round: Pick<QuantRoundView, 'mode' | 'total'>) =>
  round.mode === 'hosted' || round.total === null;

/**
 * "Question 2 of 4" for the current question; otherwise what the round is doing. A quant room's
 * round has no total: "Question 3", and between questions how many were asked.
 */
export function roundHeading(round: QuantRoundView): string {
  const q = currentQuestion(round);
  if (isHosted(round)) {
    if (q) return `Question ${q.index + 1}`;
    return round.questions.length
      ? `${plural(round.questions.length, 'question')} asked`
      : 'No question yet';
  }
  if (q) return `Question ${q.index + 1} of ${round.total}`;
  if (round.phase === 'finished') return 'Round finished';
  return plural(round.total ?? round.questions.length, 'question');
}

type QuestionClock = {
  elapsedSec: number;
  leftSec: number;
  over: boolean;
  fraction: number;
  label: string;
};

export function questionClock(q: QuantQuestionView, now: number): QuestionClock {
  const end = q.closedAt ? Date.parse(q.closedAt) : now;
  const elapsedSec = Math.max(0, Math.floor((end - Date.parse(q.posedAt)) / 1000));
  const budgetSec = q.budgetSec ?? 0;
  const leftSec = budgetSec - elapsedSec;
  const over = leftSec < 0;
  return {
    elapsedSec,
    leftSec,
    over,
    fraction: budgetSec > 0 ? Math.min(1, elapsedSec / budgetSec) : 1,
    label: over ? `${formatClock(-leftSec)} over` : `${formatClock(leftSec)} left`,
  };
}

/** What the round does, and what becomes of messages, while the interviewer has no working key. */
export function keyNote(round: Pick<QuantRoundView, 'phase' | 'pause'>, now: number): string {
  if (round.phase === 'pending')
    return 'The round starts once the interviewer has one, with all its time.';
  if (round.phase === 'finished')
    return 'The questions are done, but the report needs a working key to score your answers.';
  const until = round.pause?.until;
  if (isPaused(round.pause, now) && until) {
    const left = Math.max(1, Math.ceil((Date.parse(until) - now) / 60_000));
    return `The clock has stopped. It goes on by itself in ${plural(left, 'minute')}, or once a working key is saved. What you write now is answered then.`;
  }
  return 'The clock keeps running, and questions still close on time. What you write about this question is answered once a working key is saved.';
}

export function roundProgress(round: QuantRoundView): {
  posed: number;
  closed: number;
  hints: number;
  total: number;
} {
  return {
    posed: round.questions.length,
    closed: round.questions.filter((q) => q.closedAt !== null).length,
    hints: round.questions.reduce((n, q) => n + q.hintsGiven, 0),
    total: round.total ?? round.questions.length,
  };
}

export const minutesPerQuestion = (durationMin: number, total: number) =>
  Math.max(1, Math.round(durationMin / Math.max(1, total)));

export type QuantPane = 'question' | 'scratch' | 'chat';
export const QUANT_PANES: readonly QuantPane[] = ['question', 'scratch', 'chat'];

export type QuantUnread = { chat: number; question: boolean };
export const NO_QUANT_UNREAD: QuantUnread = { chat: 0, question: false };

export function noteQuantActivity(
  unread: QuantUnread,
  showing: QuantPane,
  activity: { messages: number; newQuestion: boolean },
): QuantUnread {
  const chat = showing === 'chat' ? 0 : unread.chat + activity.messages;
  const question = showing === 'question' ? false : unread.question || activity.newQuestion;
  return chat === unread.chat && question === unread.question ? unread : { chat, question };
}

export function clearQuantUnread(unread: QuantUnread, pane: QuantPane): QuantUnread {
  if (pane === 'chat' && unread.chat) return { ...unread, chat: 0 };
  if (pane === 'question' && unread.question) return { ...unread, question: false };
  return unread;
}

export function lastSettledGame(round: QuantRoundView): QuantQuestionView | null {
  const last = earlierQuestions(round).at(-1);
  return last?.game?.settlement ? last : null;
}

export function gameMoves(round: QuantRoundView | null): number {
  const game = round?.questions.at(-1)?.game;
  return game ? game.log.filter((e) => e.kind !== 'quote').length : 0;
}
