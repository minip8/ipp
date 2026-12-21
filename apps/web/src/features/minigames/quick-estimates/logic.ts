import {
  QUICK_ESTIMATES_ANSWER_MAX,
  QUICK_ESTIMATES_FAMILY_IDS,
  QUICK_ESTIMATES_ITEM_MS,
  QUICK_ESTIMATES_KINDS,
  QUICK_ESTIMATES_MARK_MS,
  QUICK_ESTIMATES_MAX_POINTS,
  type QuickEstimatesFamily,
  type QuickEstimatesItem,
  type QuickEstimatesKind,
  type QuickEstimatesResult,
  type QuickEstimatesRule,
  quickEstimatesItemPoints,
  quickEstimatesKindOf,
  quickEstimatesMode,
  quickEstimatesRuleOf,
  quickEstimatesScore,
} from '@ipp/contracts';
import { COUNTDOWN_MS, countdownDigit } from '../shell/logic';
import { Rng, shuffled } from '../shell/rng';
import { grouped, itemFrom, type QuickItem, scientific } from './items';

export type { QuickItem } from './items';

const FAMILIES_OF = new Map<QuickEstimatesKind, QuickEstimatesFamily[]>(
  QUICK_ESTIMATES_KINDS.map((k) => [
    k,
    QUICK_ESTIMATES_FAMILY_IDS.filter((f) => quickEstimatesKindOf(f) === k),
  ]),
);

function kindCounts(mode: string, rng: Rng): Map<QuickEstimatesKind, number> {
  const m = quickEstimatesMode(mode);
  const counts = new Map<QuickEstimatesKind, number>(
    QUICK_ESTIMATES_KINDS.map((k) => [k, m.minPerKind]),
  );
  const room = (k: QuickEstimatesKind) =>
    Math.min(m.maxPerKind, FAMILIES_OF.get(k)?.length ?? 0) - (counts.get(k) ?? 0);
  for (let i = QUICK_ESTIMATES_KINDS.length * m.minPerKind; i < m.items; i++) {
    const k = rng.pick(QUICK_ESTIMATES_KINDS.filter((x) => room(x) > 0));
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return counts;
}

/** The order of kinds: never one kind twice running (drawn by what is left, retried if stuck). */
function kindsFor(mode: string, rng: Rng): QuickEstimatesKind[] {
  const counts = kindCounts(mode, rng);
  const total = quickEstimatesMode(mode).items;
  for (let attempt = 0; attempt < 200; attempt++) {
    const left = new Map(counts);
    const out: QuickEstimatesKind[] = [];
    while (out.length < total) {
      const options = QUICK_ESTIMATES_KINDS.filter(
        (k) => k !== out.at(-1) && (left.get(k) ?? 0) > 0,
      ).map((k) => [k, left.get(k) ?? 0] as const);
      if (options.length === 0) break;
      const k = rng.weighted(options);
      out.push(k);
      left.set(k, (left.get(k) ?? 0) - 1);
    }
    if (out.length === total) return out;
  }
  // Never reached in practice (the tests prove it over many seeds): a plain rotation.
  return Array.from(
    { length: total },
    (_, i) => QUICK_ESTIMATES_KINDS[i % QUICK_ESTIMATES_KINDS.length] as QuickEstimatesKind,
  );
}

const itemRng = (seed: number, index: number) =>
  new Rng((seed ^ Math.imul(index + 1, 0x9e3779b1)) >>> 0);

export function deckFor(mode: string, seed: number): QuickItem[] {
  const rng = new Rng(seed >>> 0);
  const kinds = kindsFor(mode, rng);
  const order = new Map(
    QUICK_ESTIMATES_KINDS.map((k) => [k, shuffled(FAMILIES_OF.get(k) ?? [], rng)] as const),
  );
  const used = new Map<QuickEstimatesKind, number>();
  return kinds.map((kind, i) => {
    const n = used.get(kind) ?? 0;
    used.set(kind, n + 1);
    const family = order.get(kind)?.[n];
    if (!family) throw new Error(`no ${kind} family left`);
    return itemFrom(family, itemRng(seed, i));
  });
}

type Parsed =
  | { ok: true; value: number }
  | { ok: false; reason: 'empty' | 'negative' | 'junk' | 'large' };

const GROUPED = /^\d{1,3}([,   ])\d{3}(?:\1\d{3})*(?:\.\d*)?$/;
const PLAIN = /^(?:\d+\.?\d*|\.\d+)$/;
const POWER_OF_TEN = /^(.*?)\s*([x×*·]\s*)?10\s*\^\s*([+\-−]?\d{1,3})$/i;
const E_NOTATION = /^(.+?)\s*e\s*([+\-−]?\d{1,3})$/i;
const SUFFIX = /^(.+?)\s*(k|mn|m|bn|b)$/i;
const SUFFIX_SCALE: Record<string, number> = { k: 1e3, m: 1e6, mn: 1e6, b: 1e9, bn: 1e9 };

function plainNumber(text: string): number | null {
  const t = text.trim();
  if (GROUPED.test(t)) return Number(t.replace(/[,   ]/g, ''));
  return PLAIN.test(t) ? Number(t) : null;
}

const exponent = (text: string) => Number(text.replace('−', '-'));

function parseAnswer(text: string): Parsed {
  let t = text.trim().replace(/^[~≈]\s*/, '');
  if (!t) return { ok: false, reason: 'empty' };
  let negative = false;
  if (/^[-−]/.test(t)) {
    negative = true;
    t = t.slice(1).trim();
  }
  let value: number | null = null;
  const pow = POWER_OF_TEN.exec(t);
  const e = pow ? null : E_NOTATION.exec(t);
  const suffix = pow || e ? null : SUFFIX.exec(t);
  if (pow) {
    const [, mantissa = '', times, power = '0'] = pow;
    // "10^6" alone, or a number, a times sign, then the power: never "310^6".
    const m = mantissa.trim() === '' ? (times ? null : 1) : times ? plainNumber(mantissa) : null;
    value = m === null ? null : m * 10 ** exponent(power);
  } else if (e) {
    const m = plainNumber(e[1] ?? '');
    value = m === null ? null : m * 10 ** exponent(e[2] ?? '0');
  } else if (suffix) {
    const m = plainNumber(suffix[1] ?? '');
    const scale = SUFFIX_SCALE[(suffix[2] ?? '').toLowerCase()];
    value = m === null || scale === undefined ? null : m * scale;
  } else value = plainNumber(t);
  if (value === null || !Number.isFinite(value)) return { ok: false, reason: 'junk' };
  if (value > QUICK_ESTIMATES_ANSWER_MAX) return { ok: false, reason: 'large' };
  if (negative && value !== 0) return { ok: false, reason: 'negative' };
  return { ok: true, value: Number(value.toPrecision(12)) };
}

function formatTruth(v: number): string {
  if (v >= 1e12) return scientific(v, 4);
  if (Number.isInteger(v) || v >= 1000) return grouped(Math.round(v));
  return v.toLocaleString('en-US', { maximumSignificantDigits: 4 });
}

function formatAnswer(v: number): string {
  if (v >= 1e12) return scientific(v, 6);
  return grouped(v, v < 1 ? 6 : 4);
}

function offText(rule: QuickEstimatesRule, truth: number, answer: number): string {
  if (rule === 'exact') {
    const d = answer - truth;
    if (d === 0) return 'exact';
    return `${formatAnswer(Math.abs(d))} too ${d > 0 ? 'high' : 'low'}`;
  }
  if (answer <= 0) return 'zero';
  const r = answer / truth;
  const side = r > 1 ? 'high' : 'low';
  if (Math.abs(r - 1) < 0.0005) return 'spot on';
  if (r >= 0.5 && r <= 2) {
    const pct = Math.abs(r - 1) * 100;
    return `${pct < 10 ? pct.toFixed(1) : Math.round(pct)}% ${side}`;
  }
  const f = Math.max(r, 1 / r);
  const factor = f < 10 ? f.toFixed(1) : f < 1e6 ? grouped(Math.round(f)) : scientific(f, 2);
  return `${factor}× too ${side}`;
}

export const KIND_LABEL: Record<QuickEstimatesKind, string> = {
  arithmetic: 'Arithmetic',
  shortcut: 'Shortcut arithmetic',
  powers: 'Powers and roots',
  series: 'Series',
  rates: 'Rates and units',
  counting: 'Counting',
};
export const RULE_LABEL: Record<QuickEstimatesRule, string> = {
  estimate: 'Estimate',
  exact: 'Exact answer',
};

export type Phase = 'countdown' | 'asking' | 'mark' | 'over';
export const DRAFT_MAX = 24;

export interface RunState {
  mode: string;
  seed: number;
  deck: QuickItem[];
  phase: Phase;
  phaseAt: number;
  frame: number;
  index: number;
  draft: string;
  note: string | null;
  notes: number;
  entries: QuickEstimatesItem[];
}

export type RunAction =
  | { type: 'tick'; now: number }
  | { type: 'edit'; text: string }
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
  draft: '',
  note: null,
  notes: 0,
  entries: [],
});

export const currentItem = (s: RunState): QuickItem | null =>
  s.phase === 'asking' || s.phase === 'mark' ? (s.deck[s.index] ?? null) : null;

const secondsLeft = (elapsed: number) =>
  Math.max(0, Math.ceil((QUICK_ESTIMATES_ITEM_MS - elapsed) / 1000));

function ask(s: RunState, index: number, at: number): RunState {
  return {
    ...s,
    phase: 'asking',
    phaseAt: at,
    frame: secondsLeft(0),
    index,
    draft: '',
    note: null,
  };
}

function record(s: RunState, answer: QuickEstimatesItem['answer'], at: number): RunState {
  const q = s.deck[s.index];
  if (!q) return s;
  const ms = Math.round(Math.min(QUICK_ESTIMATES_ITEM_MS, Math.max(0, at - s.phaseAt)));
  const entry: QuickEstimatesItem = {
    family: q.family,
    text: q.text,
    truth: q.truth,
    shortcut: q.shortcut,
    answer,
    ms,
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
    if (t >= QUICK_ESTIMATES_ITEM_MS)
      return tick(
        record({ ...s, frame: 0 }, { outcome: 'timeout' }, s.phaseAt + QUICK_ESTIMATES_ITEM_MS),
        now,
      );
    const frame = secondsLeft(t);
    return frame === s.frame ? s : { ...s, frame };
  }
  if (s.phase === 'mark' && t >= QUICK_ESTIMATES_MARK_MS) {
    const at = s.phaseAt + QUICK_ESTIMATES_MARK_MS;
    if (s.index + 1 >= s.deck.length) return { ...s, phase: 'over', phaseAt: at };
    return tick(ask(s, s.index + 1, at), now);
  }
  return s;
}

const NOTES = {
  empty: 'Type a number first.',
  negative: 'No answer here is below zero.',
  junk: 'Type a number, like 3,200,000, 3.2e6 or 3.2M.',
  large: 'That is too large to be an answer here.',
} as const;

export function runReducer(s: RunState, a: RunAction): RunState {
  if (s.phase === 'over') return s;
  switch (a.type) {
    case 'tick':
      return tick(s, a.now);
    case 'edit': {
      if (s.phase !== 'asking') return s;
      const text = a.text.slice(0, DRAFT_MAX);
      if (text === s.draft) return s;
      return { ...s, draft: text, note: null };
    }
    case 'submit': {
      if (s.phase !== 'asking') return s;
      const p = parseAnswer(s.draft);
      if (!p.ok) return { ...s, note: NOTES[p.reason], notes: s.notes + 1 };
      return record(s, { outcome: 'answered', value: p.value }, a.now);
    }
    case 'skip':
      return s.phase === 'asking' ? record(s, { outcome: 'skipped' }, a.now) : s;
    case 'stop':
      return { ...s, phase: 'over' };
  }
}

export const resultOf = (s: RunState): QuickEstimatesResult | null =>
  s.entries.length > 0 ? { items: s.entries } : null;

export const runScore = (s: RunState) => quickEstimatesScore({ items: s.entries });

export function readingOf(draft: string): string | null {
  const p = parseAnswer(draft);
  return p.ok ? `Reads as ${formatAnswer(p.value)}` : null;
}

export function markOf(e: QuickEstimatesItem): {
  outcome: 'right' | 'wrong' | 'skipped';
  text: string;
} {
  const truth = `True value ${formatTruth(e.truth)}`;
  if (e.answer.outcome === 'skipped') return { outcome: 'skipped', text: `${truth} · skipped` };
  if (e.answer.outcome === 'timeout') return { outcome: 'skipped', text: `${truth} · out of time` };
  const points = quickEstimatesItemPoints(e);
  const off = offText(quickEstimatesRuleOf(e.family), e.truth, e.answer.value);
  return {
    outcome: points >= 5 ? 'right' : 'wrong',
    text: `${truth} · ${off} · ${points} ${points === 1 ? 'point' : 'points'}`,
  };
}

export type RowOutcome = 'close' | 'far' | 'skipped' | 'timeout';

export interface ReviewRow {
  kind: QuickEstimatesKind;
  rule: QuickEstimatesRule;
  text: string;
  truth: string;
  answer: string | null;
  off: string | null;
  points: number;
  outcome: RowOutcome;
  shortcut: string | null;
  seconds: number;
}

interface KindStats {
  kind: QuickEstimatesKind;
  items: number;
  points: number;
  seconds: number;
}

interface QuickEstimatesReview {
  score: number;
  max: number;
  rows: ReviewRow[];
  answered: number;
  close: number;
  medianOff: number | null;
  lean: number | null;
  exactItems: number;
  exactRight: number;
  passed: number;
  timeouts: number;
  meanSeconds: number | null;
  byKind: KindStats[];
}

export const CLOSE_POINTS = 7;

function median(xs: readonly number[]): number | null {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? (s[mid] as number) : ((s[mid - 1] as number) + (s[mid] as number)) / 2;
}

const clampedDoublings = (truth: number, answer: number) =>
  answer > 0 ? Math.max(-10, Math.min(10, Math.log2(answer / truth))) : -10;

export function reviewOf(r: QuickEstimatesResult): QuickEstimatesReview {
  const rows: ReviewRow[] = r.items.map((e) => {
    const rule = quickEstimatesRuleOf(e.family);
    const points = quickEstimatesItemPoints(e);
    const a = e.answer;
    return {
      kind: quickEstimatesKindOf(e.family),
      rule,
      text: e.text,
      truth: formatTruth(e.truth),
      answer: a.outcome === 'answered' ? formatAnswer(a.value) : null,
      off: a.outcome === 'answered' ? offText(rule, e.truth, a.value) : null,
      points,
      outcome: a.outcome === 'answered' ? (points >= CLOSE_POINTS ? 'close' : 'far') : a.outcome,
      shortcut: e.shortcut,
      seconds: e.ms / 1000,
    };
  });
  const answered = r.items.filter((e) => e.answer.outcome === 'answered');
  const estimates = answered.flatMap((e) =>
    quickEstimatesRuleOf(e.family) === 'estimate' && e.answer.outcome === 'answered'
      ? [clampedDoublings(e.truth, e.answer.value)]
      : [],
  );
  const exact = r.items.filter((e) => quickEstimatesRuleOf(e.family) === 'exact');
  const byKind = QUICK_ESTIMATES_KINDS.map((kind) => {
    const mine = rows.filter((x) => x.kind === kind);
    return {
      kind,
      items: mine.length,
      points: mine.reduce((sum, x) => sum + x.points, 0),
      seconds: mine.reduce((sum, x) => sum + x.seconds, 0),
    };
  }).filter((k) => k.items > 0);
  const lean = median(estimates);
  const medianDoublings = median(estimates.map(Math.abs));
  const answeredSeconds = answered.map((e) => e.ms / 1000);
  return {
    score: quickEstimatesScore(r),
    max: r.items.length * QUICK_ESTIMATES_MAX_POINTS,
    rows,
    answered: answered.length,
    close: rows.filter((x) => x.outcome === 'close').length,
    medianOff: medianDoublings === null ? null : 2 ** medianDoublings - 1,
    lean,
    exactItems: exact.length,
    exactRight: exact.filter((e) => quickEstimatesItemPoints(e) === QUICK_ESTIMATES_MAX_POINTS)
      .length,
    passed: rows.length - answered.length,
    timeouts: rows.filter((x) => x.outcome === 'timeout').length,
    meanSeconds:
      answeredSeconds.length > 0
        ? answeredSeconds.reduce((a, b) => a + b, 0) / answeredSeconds.length
        : null,
    byKind,
  };
}

export const formatShare = (x: number) =>
  `${x < 0.1 ? (x * 100).toFixed(1) : Math.round(x * 100).toLocaleString('en-US')}%`;

const KIND_PLURAL: Record<QuickEstimatesKind, string> = {
  arithmetic: 'the arithmetic estimates',
  shortcut: 'the shortcut products',
  powers: 'powers and roots',
  series: 'the series',
  rates: 'the rates and units',
  counting: 'the counts',
};

const capitalized = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function lessonOf(r: QuickEstimatesResult): string[] {
  const v = reviewOf(r);
  const out: string[] = [];
  if (v.answered === 0) {
    out.push(
      'Give a number for every item: a rough estimate still scores, and a skip or the end of the minute scores nothing.',
    );
    return out;
  }
  if (v.lean !== null && v.medianOff !== null) {
    const leanShare = 2 ** Math.abs(v.lean) - 1;
    const typical = Math.log2(1 + v.medianOff);
    if (v.answered >= 4 && Math.abs(v.lean) >= 0.04 && Math.abs(v.lean) >= 0.7 * typical)
      out.push(
        `Your estimates ran ${v.lean > 0 ? 'high' : 'low'}: the middle one was ${formatShare(leanShare)} ${v.lean > 0 ? 'above' : 'below'} the truth. Check which rounding pushed them ${v.lean > 0 ? 'up' : 'down'}, and round one factor up and another down to cancel it.`,
      );
    else
      out.push(
        `Your typical estimate was ${formatShare(v.medianOff)} off, with no lean either way. Within about 3.5% scores all 10: keep one more figure through the working to get there.`,
      );
  }
  const kinds = v.byKind.filter((k) => k.items >= 2);
  const worst = kinds.reduce<KindStats | null>(
    (w, k) => (!w || k.points / k.items < w.points / w.items ? k : w),
    null,
  );
  if (worst && kinds.length > 1 && worst.points / worst.items <= 6)
    out.push(
      `${capitalized(KIND_PLURAL[worst.kind])} cost you most: ${worst.points} of ${worst.items * QUICK_ESTIMATES_MAX_POINTS} points. The shortcut under each item shows the quick way.`,
    );
  if (v.exactItems > 0 && v.exactRight < v.exactItems)
    out.push(
      `${v.exactRight} of ${v.exactItems} exact items were exact. Those score only when exact (5 when off by one): an estimate of a count scores nothing, so work it through.`,
    );
  if (v.timeouts >= 2)
    out.push(
      `${v.timeouts} items ran out of time. With ten seconds left, type your best rough figure: it can still score.`,
    );
  else if (v.meanSeconds !== null && v.meanSeconds < 15 && v.score < v.max * 0.6)
    out.push(
      `You answered in ${v.meanSeconds.toFixed(0)} seconds on average and had the minute: spend more of it on rounding carefully.`,
    );
  return out;
}
