import { z } from 'zod';
import { Id, IsoDate, Slug } from './common';
import { LocalRunDaysQuery } from './editor';
import { Minigame } from './minigame';
import { PadSummary } from './pad';
import { QuizMode } from './quiz';

export const PROGRESS_WEEKS = 12;
export const PROGRESS_RECENT = 20;

export const ProgressQuery = LocalRunDaysQuery;

const Count = z.int().min(0);

export const ProgressDay = z.object({
  /** By the caller's own days. */
  day: z.iso.date(),
  /** Different problems the user ran code on. */
  problems: Count,
  questions: Count,
  /** With the AI or a person, on either side; a staged one counts once. */
  interviews: Count,
  /** Assessment games and mental arithmetic drills. */
  games: Count,
});
export type ProgressDay = z.infer<typeof ProgressDay>;

export const ProgressWeek = z.object({
  /** Different problems with an accepted submission in the week. */
  solved: Count,
  questions: Count,
  interviews: Count,
  games: Count,
});
export type ProgressWeek = z.infer<typeof ProgressWeek>;

export const ProgressItem = z.discriminatedUnion('type', [
  z.object({ type: z.literal('pad'), at: IsoDate, pad: PadSummary }),
  z.object({
    type: z.literal('interview'),
    at: IsoDate,
    id: Id,
    title: z.string(),
    active: z.boolean(),
  }),
  z.object({ type: z.literal('assessment'), at: IsoDate, id: Id, problems: Count }),
  z.object({
    type: z.literal('quiz'),
    at: IsoDate,
    id: Id,
    mode: QuizMode,
    topics: z.array(z.string()),
    questions: Count,
    active: z.boolean(),
    score: z.number().nullable(),
  }),
  /** Questions answered in a topic's bank on one day. */
  z.object({
    type: z.literal('bank'),
    at: IsoDate,
    topic: Slug,
    title: z.string(),
    answered: Count,
  }),
  /** One problem's runs in the user's editor on one day. */
  z.object({
    type: z.literal('editor'),
    at: IsoDate,
    slug: Slug,
    title: z.string(),
    solved: z.boolean(),
  }),
  z.object({ type: z.literal('game'), at: IsoDate, game: Minigame, score: z.int() }),
  z.object({ type: z.literal('drill'), at: IsoDate, score: z.int() }),
]);
export type ProgressItem = z.infer<typeof ProgressItem>;

export const Progress = z.object({
  /** A Monday; the weeks run to the one that holds `today`. */
  from: z.iso.date(),
  today: z.iso.date(),
  /** Oldest first, and only days with something on them. */
  days: z.array(ProgressDay),
  week: ProgressWeek,
  lastWeek: ProgressWeek,
  /** The newest `PROGRESS_RECENT`, newest first. */
  recent: z.array(ProgressItem),
});
export type Progress = z.infer<typeof Progress>;
