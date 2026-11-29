/**
 * Interval estimation, in the browser: the run's fifteen questions (from the seed, `deckFor`),
 * the run as a pure reducer driven by the clock and the two fields, the parsing of a typed bound,
 * and what the review shows. Points are the contract's (`intervalsPoints`), so what the screen
 * shows is what the API scores.
 */
import {
  INTERVALS_KINDS,
  INTERVALS_MARK_MS,
  INTERVALS_MAX_RUN,
  INTERVALS_MIN_PER_KIND,
  INTERVALS_QUESTION_MS,
  INTERVALS_QUESTIONS,
  INTERVALS_VALUE_MAX,
  type IntervalsEntry,
  type IntervalsKind,
  type IntervalsResult,
  intervalsEntryPoints,
  intervalsKindsFor,
  intervalsRelativeWidth,
  intervalsScore,
} from '@ipp/contracts';
import { COUNTDOWN_MS, countdownDigit } from '../shell/logic';
import { Rng, shuffled } from '../shell/rng';
import { type IntervalsQuestion, type IntervalsUnit, questionFrom, TEMPLATES } from './questions';

export type { IntervalsQuestion } from './questions';

// ---------------------------------------------------------------- the deck

/**
 * The order of kinds in a run: in the mixed mode each kind three to six times, in the
 * probability mode six to nine probabilities; never a kind more than twice running.
 */
export function kindsFor(mode: string, rng: Rng): IntervalsKind[] {
  const kinds = intervalsKindsFor(mode);
  const counts = new Map<IntervalsKind, number>();
  if (kinds.length === INTERVALS_KINDS.length) {
    for (const k of kinds) counts.set(k, INTERVALS_MIN_PER_KIND);
    for (let i = kinds.length * INTERVALS_MIN_PER_KIND; i < INTERVALS_QUESTIONS; i++) {
      const k = rng.pick(kinds);
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
  } else {
    const p = rng.int(6, 9);
    counts.set('probability', p);
    counts.set('expectation', INTERVALS_QUESTIONS - p);
  }
  for (let attempt = 0; attempt < 200; attempt++) {
    const left = new Map(counts);
    const out: IntervalsKind[] = [];
    while (out.length < INTERVALS_QUESTIONS) {
      const blocked =
        out.length >= INTERVALS_MAX_RUN &&
        out.slice(-INTERVALS_MAX_RUN).every((k) => k === out.at(-1))
          ? out.at(-1)
          : undefined;
      const options = kinds
        .filter((k) => k !== blocked && (left.get(k) ?? 0) > 0)
        .map((k) => [k, left.get(k) ?? 0] as const);
      if (options.length === 0) break;
      const k = rng.weighted(options);
      out.push(k);
      left.set(k, (left.get(k) ?? 0) - 1);
    }
    if (out.length === INTERVALS_QUESTIONS) return out;
  }
  // Never reached in practice (the tests prove it over many seeds): a plain rotation.
  return Array.from(
    { length: INTERVALS_QUESTIONS },
    (_, i) => kinds[i % kinds.length] as IntervalsKind,
  );
}

const questionRng = (seed: number, index: number) =>
  new Rng((seed ^ Math.imul(index + 1, 0x9e3779b1)) >>> 0);

/**
 * The run's questions, from the seed: the kinds in order, and each kind's templates in a
 * shuffled order, cycled, so a kind repeats a template only when it has used them all.
 */
export function deckFor(mode: string, seed: number): IntervalsQuestion[] {
  const rng = new Rng(seed >>> 0);
  const kinds = kindsFor(mode, rng);
  const order = new Map(INTERVALS_KINDS.map((k) => [k, shuffled(TEMPLATES[k], rng)] as const));
  const used = new Map<IntervalsKind, number>();
  return kinds.map((kind, i) => {
    const n = used.get(kind) ?? 0;
    used.set(kind, n + 1);
    const templates = order.get(kind) ?? [];
    const t = templates[n % templates.length];
    if (!t) throw new Error(`no ${kind} templates`);
    return questionFrom(t, questionRng(seed, i));
  });
}

// ---------------------------------------------------------------- typed numbers

export type Parsed =
  | { ok: true; value: number }
  | { ok: false; reason: 'empty' | 'negative' | 'junk' };

const GROUPED = /^\d{1,3}([, \u00a0\u202f])\d{3}(?:\1\d{3})*(?:\.\d*)?$/;
const PLAIN = /^(?:\d+\.?\d*|\.\d+)$/;

/**
 * A typed bound: a plain number, decimals allowed, thousands separated by commas or spaces (or
 * not at all), a trailing % ignored. Negative numbers are refused: nothing asked is below zero.
 */
export function parseBound(text: string): Parsed {
  let t = text.trim().replace(/%$/, '').trim();
  if (!t) return { ok: false, reason: 'empty' };
  let negative = false;
  if (/^[-−]/.test(t)) {
    negative = true;
    t = t.slice(1).trim();
  }
  if (GROUPED.test(t)) t = t.replace(/[, \u00a0\u202f]/g, '');
  else if (!PLAIN.test(t)) return { ok: false, reason: 'junk' };
  const value = Number(t);
  if (!Number.isFinite(value) || value > INTERVALS_VALUE_MAX) return { ok: false, reason: 'junk' };
  if (negative && value !== 0) return { ok: false, reason: 'negative' };
  return { ok: true, value };
}

// ---------------------------------------------------------------- display

/** 3,901 · 13.89% · 0.5 */
export function formatValue(v: number, unit: IntervalsUnit, decimals: number): string {
  const s = v.toLocaleString('en-US', { maximumFractionDigits: decimals });
  return unit === 'percent' ? `${s}%` : s;
}

/** A bound as typed, shown back: up to four places past the truth's. */
const formatBound = (v: number, unit: IntervalsUnit, decimals: number) =>
  formatValue(v, unit, Math.min(6, decimals + 2));

export const formatInterval = (lo: number, hi: number, unit: IntervalsUnit, decimals: number) =>
  `${formatBound(lo, unit, decimals)} to ${formatBound(hi, unit, decimals)}`;

export const KIND_LABEL: Record<IntervalsKind, string> = {
  probability: 'Probability',
  expectation: 'Expected value',
  numeric: 'Arithmetic',
  dots: 'Count',
};
const KIND_PLURAL: Record<IntervalsKind, string> = {
  probability: 'probabilities',
  expectation: 'expected values',
  numeric: 'arithmetic',
  dots: 'counting dots',
};

// ---------------------------------------------------------------- the run

export type Phase = 'countdown' | 'asking' | 'mark' | 'over';
export type BoundField = 'lo' | 'hi';
/** The longest text a field takes. */
export const FIELD_MAX = 24;

export interface RunState {
  mode: string;
  seed: number;
  deck: IntervalsQuestion[];
  phase: Phase;
  /** When the phase began (`performance.now()`). */
  phaseAt: number;
  /** The countdown's digit, or the whole seconds left on the question (as answered, in a mark). */
  frame: number;
  /** The question being asked, or marked. */
  index: number;
  lo: string;
  hi: string;
  /** Why the last submit was not taken; `notes` counts them, so a repeat is said again. */
  note: string | null;
  notes: number;
  entries: IntervalsEntry[];
}

export type RunAction =
  | { type: 'tick'; now: number }
  | { type: 'edit'; field: BoundField; text: string }
  | { type: 'submit'; now: number }
  | { type: 'skip'; now: number }
  | { type: 'stop' };

export const initRun = (mode: string, seed: number, now: number): RunState => ({
  mode,
  seed,
  deck: deckFor(mode, seed),
  phase: 'countdown',
  phaseAt: now,
  frame: 3,
  index: 0,
  lo: '',
  hi: '',
  note: null,
  notes: 0,
  entries: [],
});

export const currentQuestion = (s: RunState): IntervalsQuestion | null =>
  s.phase === 'asking' || s.phase === 'mark' ? (s.deck[s.index] ?? null) : null;

const secondsLeft = (elapsed: number) =>
  Math.max(0, Math.ceil((INTERVALS_QUESTION_MS - elapsed) / 1000));

export const remainingMs = (s: RunState, now: number) =>
  s.phase === 'asking' ? Math.max(0, INTERVALS_QUESTION_MS - (now - s.phaseAt)) : 0;

function ask(s: RunState, index: number, at: number): RunState {
  return {
    ...s,
    phase: 'asking',
    phaseAt: at,
    frame: secondsLeft(0),
    index,
    lo: '',
    hi: '',
    note: null,
  };
}

function record(s: RunState, answer: IntervalsEntry['answer'], at: number): RunState {
  const q = s.deck[s.index];
  if (!q) return s;
  const entry: IntervalsEntry = {
    kind: q.kind,
    text: q.text,
    truth: q.truth,
    unit: q.unit,
    decimals: q.decimals,
    answer,
  };
  return { ...s, phase: 'mark', phaseAt: at, note: null, entries: [...s.entries, entry] };
}

function tick(s: RunState, now: number): RunState {
  const t = now - s.phaseAt;
  if (s.phase === 'countdown') {
    const digit = countdownDigit(t);
    if (digit === null) return tick(ask(s, 0, s.phaseAt + COUNTDOWN_MS), now);
    return digit === s.frame ? s : { ...s, frame: digit };
  }
  if (s.phase === 'asking') {
    if (t >= INTERVALS_QUESTION_MS)
      return tick(
        record({ ...s, frame: 0 }, { outcome: 'timeout' }, s.phaseAt + INTERVALS_QUESTION_MS),
        now,
      );
    const frame = secondsLeft(t);
    return frame === s.frame ? s : { ...s, frame };
  }
  if (s.phase === 'mark' && t >= INTERVALS_MARK_MS) {
    const at = s.phaseAt + INTERVALS_MARK_MS;
    if (s.index + 1 >= s.deck.length) return { ...s, phase: 'over', phaseAt: at };
    return tick(ask(s, s.index + 1, at), now);
  }
  return s;
}

const NOTES = {
  empty: 'Type a low and a high bound.',
  negative: 'Bounds cannot be negative here.',
  junk: 'Type plain numbers, like 1,250 or 0.35.',
  order: 'Low must not be above High.',
} as const;

const refuse = (s: RunState, note: string): RunState => ({ ...s, note, notes: s.notes + 1 });

export function runReducer(s: RunState, a: RunAction): RunState {
  if (s.phase === 'over') return s;
  switch (a.type) {
    case 'tick':
      return tick(s, a.now);
    case 'edit': {
      if (s.phase !== 'asking') return s;
      const text = a.text.slice(0, FIELD_MAX);
      if (text === s[a.field]) return s;
      return { ...s, [a.field]: text, note: null };
    }
    case 'submit': {
      if (s.phase !== 'asking') return s;
      const lo = parseBound(s.lo);
      const hi = parseBound(s.hi);
      if (!lo.ok || !hi.ok) {
        const reasons = [lo, hi].map((p) => (p.ok ? null : p.reason));
        const reason = reasons.includes('junk')
          ? 'junk'
          : reasons.includes('negative')
            ? 'negative'
            : 'empty';
        return refuse(s, NOTES[reason]);
      }
      if (lo.value > hi.value) return refuse(s, NOTES.order);
      return record(s, { outcome: 'answered', lo: lo.value, hi: hi.value }, a.now);
    }
    case 'skip':
      return s.phase === 'asking' ? record(s, { outcome: 'skipped' }, a.now) : s;
    case 'stop':
      return { ...s, phase: 'over' };
  }
}

/** What the run reports: null when it was stopped before a question was answered or passed. */
export const resultOf = (s: RunState): IntervalsResult | null =>
  s.entries.length > 0 ? { questions: s.entries } : null;

export const runScore = (s: RunState) => intervalsScore({ questions: s.entries });

/** The mark of an answer: the true value and what it scored. */
export function markOf(e: IntervalsEntry): {
  outcome: 'right' | 'wrong' | 'skipped';
  text: string;
} {
  const truth = `True value ${formatValue(e.truth, e.unit, e.decimals)}`;
  const points = intervalsEntryPoints(e);
  const pts = `${points} ${points === 1 ? 'point' : 'points'}`;
  if (e.answer.outcome === 'skipped')
    return { outcome: 'skipped', text: `${truth}. Skipped: 0 points` };
  if (e.answer.outcome === 'timeout')
    return { outcome: 'skipped', text: `${truth}. Out of time: 0 points` };
  return points > 0
    ? { outcome: 'right', text: `${truth}. Inside your interval: ${pts}` }
    : { outcome: 'wrong', text: `${truth}. Outside your interval: 0 points` };
}

// ---------------------------------------------------------------- the review

export type RowOutcome = 'hit' | 'miss' | 'skipped' | 'timeout';

export interface ReviewRow {
  kind: IntervalsKind;
  text: string;
  truth: string;
  interval: string | null;
  points: number;
  outcome: RowOutcome;
  /** The interval's width as a share of the truth, when one was given. */
  width: number | null;
}

export interface KindStats {
  kind: IntervalsKind;
  answered: number;
  hits: number;
}

export interface IntervalsReview {
  score: number;
  max: number;
  rows: ReviewRow[];
  answered: number;
  hits: number;
  /** Hits among the intervals given, 0 to 1 (null when none was). */
  hitRate: number | null;
  medianWidth: number | null;
  passed: number;
  byKind: KindStats[];
}

export function median(xs: readonly number[]): number | null {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? (s[mid] as number) : ((s[mid - 1] as number) + (s[mid] as number)) / 2;
}

export function reviewOf(r: IntervalsResult): IntervalsReview {
  const rows: ReviewRow[] = r.questions.map((e) => {
    const points = intervalsEntryPoints(e);
    const a = e.answer;
    return {
      kind: e.kind,
      text: e.text,
      truth: formatValue(e.truth, e.unit, e.decimals),
      interval: a.outcome === 'answered' ? formatInterval(a.lo, a.hi, e.unit, e.decimals) : null,
      points,
      outcome: a.outcome === 'answered' ? (points > 0 ? 'hit' : 'miss') : a.outcome,
      width: a.outcome === 'answered' ? intervalsRelativeWidth(e.truth, a.lo, a.hi) : null,
    };
  });
  const given = rows.filter((x) => x.width !== null);
  const hits = rows.filter((x) => x.outcome === 'hit').length;
  const byKind = INTERVALS_KINDS.map((kind) => ({
    kind,
    answered: given.filter((x) => x.kind === kind).length,
    hits: given.filter((x) => x.kind === kind && x.outcome === 'hit').length,
  })).filter((k) => rows.some((x) => x.kind === k.kind));
  return {
    score: intervalsScore(r),
    max: r.questions.length * 10,
    rows,
    answered: given.length,
    hits,
    hitRate: given.length > 0 ? hits / given.length : null,
    medianWidth: median(given.map((x) => x.width as number)),
    passed: rows.length - given.length,
    byKind,
  };
}

export const formatPercent = (x: number) => `${Math.round(x * 100).toLocaleString('en-US')}%`;

/** What to learn from the run, a paragraph each: the target, the verdict, where it went wrong. */
export function lessonOf(r: IntervalsResult): string[] {
  const v = reviewOf(r);
  const out = [
    'A miss costs the whole question and width costs a little at a time, so the best interval is one you are about 80 to 90% sure holds the true value. Most people are overconfident: ranges they call 90% sure hold the truth far less often than that.',
  ];
  if (v.hitRate === null || v.answered < 3) {
    out.push(
      'Give an interval for every question: even a wide one scores a point when it holds the truth, and a skip scores nothing.',
    );
    return out;
  }
  const rate = formatPercent(v.hitRate);
  const width = formatPercent(v.medianWidth ?? 0);
  if (v.hitRate < 0.6)
    out.push(
      `${v.hits} of your ${v.answered} intervals held the truth (${rate}): they are too tight for what you know. Widen them. Doubling a width costs two points at most; a miss costs them all.`,
    );
  else if (v.hitRate >= 0.93 && (v.medianWidth ?? 0) > 0.5)
    out.push(
      `${v.hits} of ${v.answered} intervals held the truth, with a median width of ${width} of the value: you can afford to tighten. Missing one question in seven or eight is about right.`,
    );
  else if (v.hitRate >= 0.93)
    out.push(
      `${v.hits} of ${v.answered} held the truth with a median width of ${width}: tight and right. Keep the widths and try to work faster.`,
    );
  else
    out.push(
      `${v.hits} of ${v.answered} intervals held the truth (${rate}), close to the 80 to 90% that scores best. A median width of ${width} is where to gain now: narrow where you can work the answer out.`,
    );
  const kinds = v.byKind.filter((k) => k.answered >= 2);
  const worst = kinds.reduce<KindStats | null>(
    (w, k) => (!w || k.hits / k.answered < w.hits / w.answered ? k : w),
    null,
  );
  if (worst && kinds.length > 1) {
    const rest = kinds.filter((k) => k !== worst);
    const restRate =
      rest.reduce((a, k) => a + k.hits, 0) / rest.reduce((a, k) => a + k.answered, 0);
    const worstRate = worst.hits / worst.answered;
    if (worstRate < 0.75 && restRate - worstRate >= 0.2)
      out.push(
        `You were most overconfident on ${KIND_PLURAL[worst.kind]}: ${worst.hits} of ${worst.answered} held the truth, against ${formatPercent(restRate)} on the rest. Widen those first.`,
      );
  }
  if (v.passed >= 3)
    out.push(
      `${v.passed} questions were skipped or ran out of time. A wide interval still scores a point when it holds the truth: give one before the clock ends.`,
    );
  return out;
}

export { KIND_PLURAL };
