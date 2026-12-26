import {
  MINIGAME_SPECS,
  PROGRESS_WEEKS,
  type Progress,
  type ProgressDay,
  type ProgressItem,
} from '@ipp/contracts';
import { padHref, padName } from '@/features/interviews/logic';
import { attemptLabel } from '@/features/problem/logic';
import { bankHref } from '@/features/quiz/bank-logic';
import { MODE_LABEL } from '@/features/quiz/logic';
import { formatPercent, LOCALE, plural } from '@/lib/format';
import { assessmentHref, DRILL_HREF, gameHref, problemHref } from '@/lib/track';

const DAY_MS = 86_400_000;

export const LEVELS = 4;

export interface Cell extends ProgressDay {
  /** 0 for none, then 1 to `LEVELS` by the busiest day. */
  level: number;
  /** After today. */
  ahead: boolean;
}

/** The calendar by weeks, each from Monday to Sunday. */
export function calendarWeeks({ from, today, days }: Pick<Progress, 'from' | 'today' | 'days'>) {
  const byDay = new Map(days.map((d) => [d.day, d]));
  const totals = days.map(totalOf);
  const most = Math.max(1, ...totals);
  return Array.from({ length: PROGRESS_WEEKS }, (_, w) =>
    Array.from({ length: 7 }, (_, d): Cell => {
      const day = new Date(Date.parse(from) + (w * 7 + d) * DAY_MS).toISOString().slice(0, 10);
      const done = byDay.get(day) ?? { day, problems: 0, questions: 0, interviews: 0, games: 0 };
      return {
        ...done,
        level: Math.ceil((totalOf(done) / most) * LEVELS),
        ahead: day > today,
      };
    }),
  );
}

export const totalOf = (d: Omit<ProgressDay, 'day'>) =>
  d.problems + d.questions + d.interviews + d.games;

/** A calendar day, which has no time zone. */
export const formatDay = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Date(day).toLocaleDateString(LOCALE, { ...options, timeZone: 'UTC' });

export function dayText(d: Omit<ProgressDay, 'day'>): string {
  const parts = [
    d.problems && plural(d.problems, 'problem'),
    d.questions && plural(d.questions, 'question'),
    d.interviews && plural(d.interviews, 'interview'),
    d.games && plural(d.games, 'game'),
  ].filter(Boolean);
  return parts.join(', ') || 'nothing';
}

const UNDER_WAY = 'In progress';

export function describeItem(item: ProgressItem): { title: string; detail: string; href: string } {
  const text = (title: string, href: string, ...details: (string | false | null)[]) => ({
    title,
    href,
    detail: details.filter(Boolean).join(' · '),
  });
  switch (item.type) {
    case 'pad': {
      const { pad } = item;
      const active = pad.status === 'active';
      return text(
        padName(pad),
        active ? `/pads/${pad.id}` : padHref(pad),
        attemptLabel(pad),
        active ? UNDER_WAY : pad.accepted && 'Solved',
      );
    }
    case 'interview':
      return text(
        item.title,
        `/interviews/${item.id}`,
        'Staged interview',
        item.active && UNDER_WAY,
      );
    case 'assessment':
      return text('Mock assessment', assessmentHref(item.id), plural(item.problems, 'problem'));
    case 'quiz':
      return text(
        item.topics.length === 1 ? `${item.topics[0]} quiz` : `Quiz: ${item.topics.join(', ')}`,
        `/quiz/${item.id}`,
        MODE_LABEL[item.mode],
        plural(item.questions, 'question'),
        item.active ? UNDER_WAY : item.score !== null && formatPercent(item.score),
      );
    case 'bank':
      return text(
        item.title,
        bankHref(item.topic),
        'Question bank',
        `${plural(item.answered, 'question')} answered`,
      );
    case 'editor':
      return text(item.title, problemHref(item.slug), 'In your editor', item.solved && 'Solved');
    case 'game':
      return text(MINIGAME_SPECS[item.game].title, gameHref(item.game), `Score ${item.score}`);
    case 'drill':
      return text('Mental math drill', DRILL_HREF, `Score ${item.score}`);
  }
}
