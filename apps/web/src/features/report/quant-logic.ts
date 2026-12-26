import type {
  Message,
  QuantQuestionReview,
  QuantQuestionStatus,
  QuantReport,
} from '@ipp/contracts';
import { formatClock, plural } from '@/lib/format';
import type { Tone } from '@/lib/verdict';

export const STATUS_LABEL: Record<QuantQuestionStatus, string> = {
  answered: 'Answered',
  timed_out: 'Timed out',
  unfinished: 'Unfinished',
  not_reached: 'Not reached',
};

export const STATUS_TONE: Record<QuantQuestionStatus, 'accent' | 'warn' | 'neutral' | 'outline'> = {
  answered: 'accent',
  timed_out: 'warn',
  unfinished: 'neutral',
  not_reached: 'outline',
};

type RoundFigures = {
  total: number;
  posed: number;
  answered: number;
  timedOut: number;
  meanScore: number | null;
  judged: number;
  hintsGiven: number;
  hintsAvailable: number;
};

export function roundFigures(report: QuantReport): RoundFigures {
  const qs = report.questions;
  const scores = qs.flatMap((q) => (q.verdict ? [q.verdict.score] : []));
  const posed = qs.filter((q) => q.status !== 'not_reached');
  return {
    total: qs.length,
    posed: posed.length,
    answered: qs.filter((q) => q.status === 'answered').length,
    timedOut: qs.filter((q) => q.status === 'timed_out').length,
    meanScore: scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null,
    judged: scores.length,
    hintsGiven: qs.reduce((n, q) => n + q.hintsGiven, 0),
    hintsAvailable: posed.reduce((n, q) => n + q.hintsAvailable, 0),
  };
}

export const HOSTED_STATUS_LABEL: Record<QuantQuestionStatus, string> = {
  answered: 'Closed',
  timed_out: 'Timed out',
  unfinished: 'Open at the end',
  not_reached: 'Not asked',
};

export function hostedAskedDetail(f: RoundFigures): string {
  if (f.posed === 0) return 'no question was asked';
  const open = f.posed - f.answered - f.timedOut;
  const parts = [`${f.answered} closed`];
  if (open) parts.push(`${open} open at the end`);
  return parts.join(' · ');
}

export function answeredDetail(f: RoundFigures): string {
  const parts = [`${f.posed} asked`];
  if (f.timedOut) parts.push(`${f.timedOut} timed out`);
  if (f.posed < f.total) parts.push(`${f.total - f.posed} not reached`);
  return parts.join(' · ');
}

export function scoreView(score: number): { label: string; tone: Tone } {
  const pct = Math.round(score * 100);
  return { label: `${pct}%`, tone: score >= 0.7 ? 'ok' : score >= 0.4 ? 'warn' : 'bad' };
}

export function hintsLabel(q: Pick<QuantQuestionReview, 'hintsGiven' | 'hintsAvailable'>): string {
  if (q.hintsAvailable === 0 || q.hintsGiven > q.hintsAvailable)
    return plural(q.hintsGiven, 'hint');
  return `${q.hintsGiven} of ${plural(q.hintsAvailable, 'hint')}`;
}

/**
 * "5:12 of 7:00", with how far over when it ran past its time; null for one never posed. A
 * quant room's questions have no budget: "5:12 open".
 */
export function timeLabel(
  q: Pick<QuantQuestionReview, 'timeSec' | 'budgetSec'>,
): { label: string; over: boolean } | null {
  if (q.budgetSec === null)
    return q.timeSec === null ? null : { label: `${formatClock(q.timeSec)} open`, over: false };
  if (q.timeSec === null) return { label: `${formatClock(q.budgetSec)} given`, over: false };
  return {
    label: `${formatClock(q.timeSec)} of ${formatClock(q.budgetSec)}`,
    over: q.timeSec > q.budgetSec,
  };
}

type GameReview = NonNullable<QuantQuestionReview['game']>;
type ReviewQuote = GameReview['quotes'][number];

type FairSide = 'inside' | 'above' | 'below';

export const FAIR_SIDE_LABEL: Record<FairSide, string> = {
  inside: 'Inside',
  above: 'Above your offer',
  below: 'Below your bid',
};

function fairSide(q: Pick<ReviewQuote, 'bid' | 'ask' | 'fair'>): FairSide {
  if (q.fair > q.ask) return 'above';
  if (q.fair < q.bid) return 'below';
  return 'inside';
}

type QuoteRow = ReviewQuote & {
  n: number;
  side: FairSide;
  widthSd: number | null;
};

export const quoteRows = (g: Pick<GameReview, 'quotes'>): QuoteRow[] =>
  g.quotes.map((q, i) => ({
    ...q,
    n: i + 1,
    side: fairSide(q),
    widthSd: q.sd > 0 ? q.width / q.sd : null,
  }));

export function quoteSummary(g: Pick<GameReview, 'quotes'>): {
  count: number;
  inside: number;
  traded: number;
  meanWidth: number;
  meanWidthSd: number | null;
} | null {
  const rows = quoteRows(g);
  if (rows.length === 0) return null;
  const sds = rows.flatMap((r) => (r.widthSd === null ? [] : [r.widthSd]));
  return {
    count: rows.length,
    inside: rows.filter((r) => r.side === 'inside').length,
    traded: rows.filter((r) => r.traded).length,
    meanWidth: rows.reduce((s, r) => s + r.width, 0) / rows.length,
    meanWidthSd: sds.length ? sds.reduce((s, x) => s + x, 0) / sds.length : null,
  };
}

type RevealVerdict =
  | 'followed'
  | 'partly'
  | 'overshot'
  | 'barely'
  | 'wrong_way'
  | 'no_change'
  | 'no_quote';

export const REVEAL_TONE: Record<RevealVerdict, Tone> = {
  followed: 'ok',
  partly: 'warn',
  overshot: 'warn',
  barely: 'bad',
  wrong_way: 'bad',
  no_change: 'neutral',
  no_quote: 'neutral',
};

type RevealRow = GameReview['reveals'][number] & {
  fairMove: number;
  midMove: number | null;
  share: number | null;
  verdict: RevealVerdict;
  verdictLabel: string;
};

const EPS = 1e-9;

export function revealRows(g: Pick<GameReview, 'reveals'>): RevealRow[] {
  return g.reveals.map((r) => {
    const fairMove = r.fairAfter - r.fairBefore;
    const midMove = r.midBefore !== null && r.midAfter !== null ? r.midAfter - r.midBefore : null;
    let verdict: RevealVerdict;
    let share: number | null = null;
    if (midMove === null) verdict = 'no_quote';
    else if (Math.abs(fairMove) < EPS) verdict = 'no_change';
    else {
      share = midMove / fairMove;
      verdict =
        share < 0
          ? 'wrong_way'
          : share < 0.25
            ? 'barely'
            : share < 0.75
              ? 'partly'
              : share <= 1.25
                ? 'followed'
                : 'overshot';
    }
    const pct = share === null ? '' : `${Math.round(share * 100)}%`;
    const verdictLabel = {
      followed: 'Moved with it',
      partly: `Moved ${pct} of the way`,
      overshot: `Moved too far (${pct})`,
      barely: 'Barely moved',
      wrong_way: 'Moved the wrong way',
      no_change: 'Fair value did not move',
      no_quote: r.midBefore === null ? 'No market before it' : 'No market after it',
    }[verdict];
    return { ...r, fairMove, midMove, share, verdict, verdictLabel };
  });
}

export function pnlParts(g: Pick<GameReview, 'expectedEdge' | 'pnl'>): {
  expectedEdge: number;
  pnl: number;
  luck: number;
} {
  return {
    expectedEdge: g.expectedEdge,
    pnl: g.pnl,
    luck: Number((g.pnl - g.expectedEdge).toPrecision(12)) + 0,
  };
}

export const signTone = (x: number): Tone => (x > EPS ? 'ok' : x < -EPS ? 'bad' : 'neutral');

/** The messages of `messages` written while the question was open. */
export function saidDuring<M extends Pick<Message, 'createdAt'>>(
  q: Pick<QuantQuestionReview, 'posedAt' | 'closedAt'>,
  messages: readonly M[],
): M[] {
  if (q.posedAt === null) return [];
  const from = Date.parse(q.posedAt);
  const to = q.closedAt === null ? Number.POSITIVE_INFINITY : Date.parse(q.closedAt);
  return messages.filter((m) => {
    const at = Date.parse(m.createdAt);
    return at >= from && at <= to;
  });
}
