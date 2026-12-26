/**
 * The Interviews tab's lists, per track:
 *
 *   GET /api/interviews/overview?track=   every interview under way, and the page's figures
 *                                                                          -> InterviewOverview
 *   GET /api/interviews/history?track=    the finished ones, newest first, a page at a time
 *       [&q=&kind=&outcome=&cursor=]                                       -> InterviewHistoryPage
 *
 * A pad started on its own belongs to its format's track (`padTrack`). A staged interview belongs
 * to the track it was built in, whatever its stages are, and is one row: its stages' pads are
 * never rows of their own. A one-stage interview reads as its pad. Solo pads (`isSolo`) are
 * practice, not interviews, and are in neither list.
 *
 * `GET /api/interviews` and `GET /api/pads` still answer with plain arrays, cut to the newest,
 * for browser tabs that run an earlier build.
 */
import { z } from 'zod';
import { Id, IsoDate } from './common';
import {
  Interview,
  InterviewStageView,
  overallRecommendation,
  RECOMMENDATIONS,
  type Recommendation,
} from './interview';
import { PadFormat, PadSummary, ReportAssessment } from './pad';
import { padTrack, Track } from './track';

/** Finished pads `GET /api/pads` lists at most: this many solo ones, and this many others. */
export const PADS_LIST_MAX = 200;
export const HISTORY_PAGE_SIZE = 25;
export const HISTORY_SEARCH_MAX = 100;
/** Reports in the score trend, per format. */
export const SCORE_TREND_MAX = 10;

export const HistoryRow = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('interview'), interview: Interview }),
  z.object({ kind: z.literal('single'), interview: Interview, pad: PadSummary }),
  z.object({
    kind: z.literal('pad'),
    pad: PadSummary,
    /** The viewer's own practice pads only. A room's report is its host's, and never here. */
    result: InterviewStageView.shape.result,
  }),
]);
export type HistoryRow = z.infer<typeof HistoryRow>;

export const InterviewOverview = z.object({
  active: z.array(HistoryRow),
  /** Finished interviews. */
  finished: z.int().min(0),
  /** Coding problems solved in them. */
  solved: z.int().min(0),
});
export type InterviewOverview = z.infer<typeof InterviewOverview>;

/** `staged` has several stages; the others are one pad each. */
export const HistoryKind = z.enum(['staged', 'coding', 'questions', 'room']);
export type HistoryKind = z.infer<typeof HistoryKind>;

/** `hire` is lean hire or better, `no_hire` lean no hire or worse. */
export const HistoryOutcome = z.enum(['hire', 'no_hire', 'solved', 'unsolved']);
export type HistoryOutcome = z.infer<typeof HistoryOutcome>;

export const HistoryFilters = z.object({
  q: z.string().trim().max(HISTORY_SEARCH_MAX).default(''),
  kind: HistoryKind.optional(),
  outcome: HistoryOutcome.optional(),
});
export type HistoryFilters = z.infer<typeof HistoryFilters>;

export const InterviewHistoryQuery = HistoryFilters.extend({
  track: Track,
  cursor: z
    .string()
    .regex(/^\d{1,16}\.(pad|iv):[0-9a-f-]{36}$/)
    .optional(),
});
export type InterviewHistoryQuery = z.infer<typeof InterviewHistoryQuery>;

export const ReportScores = z.object({
  padId: Id,
  title: z.string(),
  startedAt: IsoDate,
  format: PadFormat,
  scores: z.array(ReportAssessment.shape.scores.element.omit({ evidence: true })),
});
export type ReportScores = z.infer<typeof ReportScores>;

export const InterviewHistoryPage = z.object({
  rows: z.array(HistoryRow),
  /** Rows matching the filters, on every page together. */
  total: z.int().min(0),
  next: z.string().nullable(),
  /**
   * The scores of the user's latest assessed practice pads, newest first, whatever the filters;
   * null on every page but the first.
   */
  scores: z.array(ReportScores).nullable(),
});
export type InterviewHistoryPage = z.infer<typeof InterviewHistoryPage>;

export const historyRowKey = (r: HistoryRow) =>
  r.kind === 'pad' ? `pad:${r.pad.id}` : `iv:${r.interview.id}`;

const startedMs = (r: HistoryRow) =>
  Date.parse(r.kind === 'pad' ? r.pad.startedAt : r.interview.startedAt);

type Position = { at: number; key: string };
const position = (r: HistoryRow): Position => ({ at: startedMs(r), key: historyRowKey(r) });
/** Newest first; the key settles interviews started in the same millisecond. */
const compare = (a: Position, b: Position) =>
  b.at - a.at || (a.key < b.key ? 1 : a.key > b.key ? -1 : 0);

/** A track's rows, newest first, from all of a user's interviews and pads. */
export function historyRows(
  track: Track,
  interviews: readonly Interview[],
  pads: readonly PadSummary[],
  resultOf: (padId: string) => InterviewStageView['result'],
): { active: HistoryRow[]; ended: HistoryRow[] } {
  const padById = new Map(pads.map((p) => [p.id, p]));
  const rows = [
    ...interviews
      .filter((i) => i.track === track)
      .map((interview): HistoryRow => {
        const only = interview.stages.length === 1 ? interview.stages[0]?.pad : null;
        const pad = only && padById.get(only.id);
        return pad ? { kind: 'single', interview, pad } : { kind: 'interview', interview };
      }),
    ...pads
      .filter((p) => p.interviewId === null && !p.solo && padTrack(p) === track)
      .map(
        (pad): HistoryRow => ({
          kind: 'pad',
          pad,
          result: pad.kind === 'practice' && pad.role === 'owner' ? resultOf(pad.id) : null,
        }),
      ),
  ]
    .map((r) => ({ r, p: position(r) }))
    .sort((a, b) => compare(a.p, b.p))
    .map((x) => x.r);
  const status = (r: HistoryRow) => (r.kind === 'pad' ? r.pad.status : r.interview.status);
  return {
    active: rows.filter((r) => status(r) === 'active'),
    ended: rows.filter((r) => status(r) === 'ended'),
  };
}

/**
 * Coding problems the user solved across the rows, the stages of staged interviews included. In a
 * room they hosted or watched, the candidate did.
 */
export function solvedCount(rows: readonly HistoryRow[], pads: readonly PadSummary[]): number {
  const accepted = new Set(
    pads
      .filter((p) => p.accepted && !p.observer && !(p.kind === 'room' && p.role === 'owner'))
      .map((p) => p.id),
  );
  return rows
    .flatMap((r) => (r.kind === 'pad' ? [r.pad.id] : r.interview.stages.map((s) => s.pad?.id)))
    .filter((id) => id !== undefined && accepted.has(id)).length;
}

export function historyKind(r: HistoryRow): HistoryKind {
  if (r.kind === 'interview')
    return r.interview.stages.length > 1
      ? 'staged'
      : r.interview.stages[0]?.stage.kind === 'coding'
        ? 'coding'
        : 'questions';
  if (r.pad.kind === 'room') return 'room';
  return r.pad.format === 'coding' ? 'coding' : 'questions';
}

export function historyRecommendation(r: HistoryRow): Recommendation | null {
  return r.kind === 'pad'
    ? (r.result?.recommendation ?? null)
    : overallRecommendation(r.interview.stages);
}

function hasOutcome(r: HistoryRow, outcome: HistoryOutcome): boolean {
  if (outcome === 'solved' || outcome === 'unsolved')
    return (
      r.kind !== 'interview' &&
      r.pad.format === 'coding' &&
      r.pad.accepted === (outcome === 'solved')
    );
  const recommendation = historyRecommendation(r);
  if (recommendation === null) return false;
  const positive = RECOMMENDATIONS.indexOf(recommendation) >= RECOMMENDATIONS.indexOf('lean_hire');
  return positive === (outcome === 'hire');
}

function searchText(r: HistoryRow): string {
  const names =
    r.kind === 'pad'
      ? []
      : [
          r.interview.title,
          ...r.interview.stages.flatMap((s) => [s.pad?.title, s.pad?.problemTitle]),
        ];
  const pad =
    r.kind === 'interview' ? [] : [r.pad.title, r.pad.problemTitle, ...(r.pad.people ?? [])];
  return [...names, ...pad].filter(Boolean).join('\n').toLowerCase();
}

export function filterHistory(rows: readonly HistoryRow[], f: HistoryFilters): HistoryRow[] {
  const words = f.q.toLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter((r) => {
    if (f.kind && historyKind(r) !== f.kind) return false;
    if (f.outcome && !hasOutcome(r, f.outcome)) return false;
    if (words.length === 0) return true;
    const text = searchText(r);
    return words.every((w) => text.includes(w));
  });
}

/**
 * The page of sorted `rows` after `cursor`. The cursor is a place in the order, not a row, so
 * deleting the row it was made from loses nothing. Only finished rows are paged: `startedAt` may
 * still move while a pad is open, and a row that moved between two pages would be lost or repeated.
 */
export function historyPage(
  rows: readonly HistoryRow[],
  cursor?: string,
): { rows: HistoryRow[]; next: string | null } {
  const dot = cursor?.indexOf('.') ?? -1;
  const after = cursor && { at: Number(cursor.slice(0, dot)), key: cursor.slice(dot + 1) };
  const rest = after ? rows.filter((r) => compare(after, position(r)) < 0) : rows;
  const page = rest.slice(0, HISTORY_PAGE_SIZE);
  const last = page.at(-1);
  if (!last || rest.length <= page.length) return { rows: page, next: null };
  const p = position(last);
  return { rows: page, next: `${p.at}.${p.key}` };
}

/** The pads whose scores make up the trend: each format's latest assessed, newest first. */
export function scoredPads(rows: readonly HistoryRow[]): Omit<ReportScores, 'scores'>[] {
  const assessed = rows
    .flatMap((r) => {
      if (r.kind === 'pad')
        return r.result?.recommendation
          ? [
              {
                padId: r.pad.id,
                title: r.pad.problemTitle ?? r.pad.title,
                startedAt: r.pad.startedAt,
                format: r.pad.format,
              },
            ]
          : [];
      return r.interview.stages.flatMap((s) =>
        s.pad && s.result?.recommendation
          ? [
              {
                padId: s.pad.id,
                title: s.pad.problemTitle ?? s.pad.title,
                startedAt: s.pad.startedAt,
                format: s.stage.kind === 'coding' ? ('coding' as const) : ('quant' as const),
              },
            ]
          : [],
      );
    })
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
  return (['coding', 'quant'] as const).flatMap((format) =>
    assessed.filter((x) => x.format === format).slice(0, SCORE_TREND_MAX),
  );
}
