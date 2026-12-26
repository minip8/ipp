/**
 * Pure rules of the lists of interviews and pads. Which rows a track has, their filters and
 * counts are the server's (@ipp/contracts `interview-history.ts`). Solo pads (`isSolo`) are
 * practice, not interviews: Practice lists them, with the same rows (`soloRows`).
 */
import {
  HISTORY_SEARCH_MAX,
  type HistoryFilters,
  HistoryKind,
  HistoryOutcome,
  type HistoryRow,
  type InterviewHistoryPage,
  type InterviewOverview,
  type LocalRunDay,
  type PadSummary,
  type ReportDimension,
  type ReportScores,
} from '@ipp/contracts';
import type { InfiniteData } from '@tanstack/react-query';
import { isLeftOpen, reportsPending, timeSpent } from '@/features/interview/logic';

export const padName = (p: Pick<PadSummary, 'problemTitle' | 'title'>) => p.problemTitle ?? p.title;

export const canOpenReport = (p: Pick<PadSummary, 'kind' | 'role'>) =>
  p.kind !== 'room' || p.role === 'owner';

/** Where a finished pad's row leads. */
export const padHref = (p: Pick<PadSummary, 'id' | 'kind' | 'role' | 'solo'>) =>
  canOpenReport(p) && !p.solo ? `/pads/${p.id}/report` : `/pads/${p.id}`;

export const rowStartedAt = (r: HistoryRow) =>
  r.kind === 'pad' ? r.pad.startedAt : r.interview.startedAt;

/** How long a finished row took; `left_open` when the clock ran on long after anyone worked. */
export function rowLength(r: HistoryRow): number | 'left_open' | null {
  if (r.kind === 'interview') {
    if (!r.interview.endedAt) return null;
    const { sec, leftOpen } = timeSpent(r.interview);
    return leftOpen > 0 ? 'left_open' : sec;
  }
  const { startedAt, endedAt, durationMin } = r.pad;
  if (!endedAt) return null;
  const sec = (Date.parse(endedAt) - Date.parse(startedAt)) / 1000;
  return isLeftOpen(sec, durationMin) ? 'left_open' : sec;
}

export const rowPending = (r: HistoryRow) =>
  r.kind === 'pad' ? r.result?.report === 'pending' : reportsPending(r.interview);

export function soloRows(pads: readonly PadSummary[]): {
  active: HistoryRow[];
  ended: HistoryRow[];
} {
  const rows = (status: PadSummary['status']) =>
    pads
      .filter((p) => p.solo && p.status === status)
      .map((pad): HistoryRow => ({ kind: 'pad', pad, result: null }));
  return { active: rows('active'), ended: rows('ended') };
}

/** A problem's runs of one day in the user's own editor, listed among the solo pads. */
export type EditorRow = { kind: 'editor'; day: LocalRunDay };

/** The solo pads finished and the editor's days, latest first. */
export function soloHistory(
  ended: readonly HistoryRow[],
  days: readonly LocalRunDay[],
): (HistoryRow | EditorRow)[] {
  const at = (r: HistoryRow | EditorRow) =>
    Date.parse(r.kind === 'editor' ? r.day.lastRanAt : rowStartedAt(r));
  return [...ended, ...days.map((day): EditorRow => ({ kind: 'editor', day }))].sort(
    (a, b) => at(b) - at(a),
  );
}

const FILTER_PARAMS = ['q', 'kind', 'outcome'] as const;

export function filtersFromParams(params: URLSearchParams): HistoryFilters {
  const kind = HistoryKind.safeParse(params.get('kind'));
  const outcome = HistoryOutcome.safeParse(params.get('outcome'));
  return {
    q: (params.get('q') ?? '').trim().slice(0, HISTORY_SEARCH_MAX),
    ...(kind.success ? { kind: kind.data } : {}),
    ...(outcome.success ? { outcome: outcome.data } : {}),
  };
}

/** `search` with the filters in it, everything else in it kept. */
export function withFilters(search: string, filters: HistoryFilters): string {
  const q = new URLSearchParams(search);
  for (const p of FILTER_PARAMS) {
    if (filters[p]) q.set(p, filters[p]);
    else q.delete(p);
  }
  return q.toString();
}

export const hasFilters = (f: HistoryFilters) => FILTER_PARAMS.some((p) => Boolean(f[p]));

type Lists = InterviewOverview | InfiniteData<InterviewHistoryPage>;

/** Either cached list without the row that `gone` picks, for when it has just been deleted. */
export function withoutRow<T extends Lists>(
  lists: T | undefined,
  gone: (r: HistoryRow) => boolean,
): T | undefined {
  if (!lists) return lists;
  if ('active' in lists) {
    const active = lists.active.filter((r) => !gone(r));
    return { ...lists, active };
  }
  const had = lists.pages.some((p) => p.rows.some(gone));
  if (!had) return lists;
  return {
    ...lists,
    pages: lists.pages.map((p) => ({
      ...p,
      rows: p.rows.filter((r) => !gone(r)),
      total: p.total - 1,
    })),
  };
}

const RECENT_REPORTS = 3;

/**
 * The dimension with the lowest scores in the latest reports (given newest first); null when no
 * single one is lowest.
 */
export function lowestLately(
  reports: readonly Pick<ReportScores, 'scores'>[],
  dimensions: readonly ReportDimension[],
): ReportDimension | null {
  const recent = reports.slice(0, RECENT_REPORTS).flatMap((r) => r.scores);
  const means = dimensions.flatMap((dimension) => {
    const own = recent.filter((s) => s.dimension === dimension).map((s) => s.score);
    return own.length ? [{ dimension, mean: own.reduce((a, b) => a + b, 0) / own.length }] : [];
  });
  const min = Math.min(...means.map((m) => m.mean));
  const lowest = means.filter((m) => m.mean === min);
  return lowest.length === 1 && means.length > 1 ? (lowest[0]?.dimension ?? null) : null;
}
