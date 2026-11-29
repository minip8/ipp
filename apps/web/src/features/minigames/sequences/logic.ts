/**
 * Number sequences, in the browser: the test's deck (from the run's seed, easier families and
 * smaller numbers first), the choices of a multiple-choice sequence, the run as a pure reducer
 * driven by the clock and the player, and what the review shows. The marking and the score are
 * the contract's (`sequencesMark`, `sequencesScore`), so what this plays is what the API scores.
 */
import {
  SEQUENCES_CLOCK_MS,
  SEQUENCES_COUNT,
  SEQUENCES_OPTIONS,
  type SequencesFamily,
  type SequencesItem,
  type SequencesMark,
  type SequencesMode,
  type SequencesResult,
  SequencesValue,
  sequencesMark,
  sequencesScore,
} from '@ipp/contracts';
import { COUNTDOWN_MS, countdownDigit } from '../shell/logic';
import { Rng, shuffled } from '../shell/rng';
import {
  GENERATORS,
  INSIDE_OK,
  type Level,
  MIN_SHOWN,
  ruleKey,
  sameValue,
  type Term,
  termText,
  termValue,
  unambiguous,
} from './families';

export { type Term, termText } from './families';

export const asMode = (mode: string): SequencesMode => (mode === 'sprint' ? 'sprint' : 'standard');

// ---------------------------------------------------------------- the deck

export interface Question {
  family: SequencesFamily;
  rule: string;
  level: Level;
  /** The terms shown, null at the missing one. */
  shown: (Term | null)[];
  blank: number;
  answer: Term;
  /** The choices, lowest first (multiple choice only). */
  options: Term[] | null;
  /** `2, 4, ?, 16`: what the result stores. */
  termsText: string;
  answerText: string;
  optionTexts: string[] | null;
  /** Every term, the missing one filled in. */
  full: Term[];
  /** The rule without its starting point (`ruleKey`): never twice in a test. */
  ruleKey: string;
}

/** Families of each level, the easier first. Fractions are left out of the typed test. */
const PLAN: Record<Level, SequencesFamily[]> = {
  0: [
    'arithmetic',
    'geometric',
    'powers',
    'primes',
    'alternating-signs',
    'fibonacci',
    'index-rule',
  ],
  1: [
    'quadratic',
    'geometric-differences',
    'interleaved',
    'alternating-ops',
    'index-rule',
    'fractions',
    'prime-differences',
    'geometric',
    'power-plus',
    'powers',
  ],
  2: [
    'linear-recurrence',
    'tribonacci',
    'power-plus',
    'primes',
    'powers',
    'index-rule',
    'cycle-differences',
    'interleaved',
    'geometric-differences',
    'quadratic',
    'alternating-ops',
    'fractions',
  ],
};

export function levelAt(mode: SequencesMode, i: number): Level {
  const [one, two] = mode === 'standard' ? [8, 17] : [8, 16];
  return i < one ? 0 : i < two ? 1 : 2;
}

/** Terms of the first half of a test stay under this; the rest under `HARD_LIMIT`. */
export const EASY_LIMIT = 10_000;
export const HARD_LIMIT = 100_000;
export const limitAt = (mode: SequencesMode, i: number) =>
  i < SEQUENCES_COUNT[mode] / 2 ? EASY_LIMIT : HARD_LIMIT;

const sizeOf = (q: Pick<Question, 'shown' | 'answer'>) =>
  Math.max(...[...q.shown, q.answer].map((t) => (t ? Math.abs(t.n) : 0)));

/** The choices beside the right one: the mistakes a hurried reading of the pattern makes. */
function wholeDistractors(
  rng: Rng,
  shown: (Term | null)[],
  blank: number,
  A: number,
  limit: number,
) {
  const x = (i: number) => shown[i]?.n;
  const prior: (number | undefined)[] = [];
  const near: number[] = [];
  const [a, b, c] = [x(blank - 1), x(blank - 2), x(blank - 3)];
  if (blank === shown.length - 1 && a !== undefined && b !== undefined) {
    const d = a - b;
    const e = A - (a + d);
    // Continuing the first differences; the change one step too far; the step repeated.
    prior.push(a + d, A + e, a + 2 * d);
    if (c !== undefined) {
      const d2 = d - (b - c);
      prior.push(A + d2, A - d2);
    }
    near.push(A + d, A - d);
  } else {
    const r = x(blank + 1);
    const rr = x(blank + 2);
    if (a !== undefined && r !== undefined) {
      if ((a + r) % 2 === 0) prior.push((a + r) / 2);
      if (b !== undefined) prior.push(a + (a - b));
      if (rr !== undefined) prior.push(r - (rr - r));
      near.push(A + (r - A) - (A - a), A - (r - A) + (A - a));
    }
  }
  const span = Math.max(3, Math.round(Math.abs(A) * 0.05));
  near.push(A + 1, A - 1, A + 2, A - 2, A + span, A - span, A + 2 * span, A - 2 * span);
  const close = Math.max(12, Math.abs(A) * 0.5);
  const ok = (v: number | undefined): v is number =>
    v !== undefined &&
    Number.isInteger(v) &&
    v !== A &&
    Math.abs(v) < limit &&
    Math.abs(v - A) <= close;
  const chosen: number[] = [];
  for (const v of prior) if (ok(v) && !chosen.includes(v) && chosen.length < 2) chosen.push(v);
  const rest = shuffled(
    [...prior, ...near].filter((v): v is number => ok(v) && !chosen.includes(v)),
    rng,
  );
  for (const v of rest)
    if (!chosen.includes(v) && chosen.length < SEQUENCES_OPTIONS - 1) chosen.push(v);
  for (let k = 3; chosen.length < SEQUENCES_OPTIONS - 1 && k < 50; k++)
    for (const v of [A + k, A - k])
      if (ok(v) && !chosen.includes(v) && chosen.length < 4) chosen.push(v);
  return chosen.map((n) => ({ n, d: 1 }));
}

function fractionDistractors(rng: Rng, shown: (Term | null)[], A: Term): Term[] {
  const prev = shown[shown.length - 2] as Term;
  const prior = [
    { n: A.n, d: prev.d },
    { n: prev.n, d: A.d },
  ];
  const near = [
    { n: A.n + 1, d: A.d },
    { n: A.n - 1, d: A.d },
    { n: A.n, d: A.d + 1 },
    { n: A.n, d: A.d - 1 },
    { n: A.n + 1, d: A.d + 1 },
    { n: A.n - 1, d: A.d - 1 },
    { n: A.n + 1, d: A.d + 2 },
    { n: A.n + 2, d: A.d + 1 },
  ];
  const chosen: Term[] = [];
  const ok = (t: Term) =>
    t.n > 0 && t.d > 1 && !sameValue(t, A) && !chosen.some((c) => sameValue(c, t));
  for (const t of prior) if (ok(t)) chosen.push(t);
  for (const t of shuffled(near, rng))
    if (ok(t) && chosen.length < SEQUENCES_OPTIONS - 1) chosen.push(t);
  return chosen;
}

/** One sequence of a family at a level, or null when the draw is unusable (the deck redraws). */
export function makeQuestion(
  rng: Rng,
  mode: SequencesMode,
  family: SequencesFamily,
  level: Level,
  limit: number,
  /** A check on the draw before the costly ones (choices, the solver); false drops it. */
  keep?: (q: Pick<Question, 'family' | 'answer' | 'full' | 'ruleKey'>) => boolean,
): Question | null {
  const min = MIN_SHOWN[family];
  const inside = mode === 'standard' && level > 0 && INSIDE_OK.has(family) && rng.chance(0.3);
  const shownCount = inside ? rng.int(6, 7) : rng.int(min, Math.max(min, 7));
  const length = shownCount + 1;
  const g = GENERATORS[family](rng, level, length);
  if (!g || g.full.length !== length) return null;
  if (g.full.some((t) => !Number.isInteger(t.n) || Math.abs(t.n) >= limit || t.d >= limit))
    return null;
  // A term repeated at once reads as a typo: never shown.
  if (g.full.some((t, i) => i > 0 && sameValue(t, g.full[i - 1] as Term))) return null;
  const blank = inside ? rng.int(4, length - 2) : length - 1;
  const answer = g.full[blank] as Term;
  const shown = g.full.map((t, i) => (i === blank ? null : t));
  const key = ruleKey(g);
  if (keep && !keep({ family, answer, full: g.full, ruleKey: key })) return null;
  let options: Term[] | null = null;
  if (mode === 'standard') {
    const wrong =
      answer.d === 1 && family !== 'fractions'
        ? wholeDistractors(rng, shown, blank, answer.n, limit)
        : fractionDistractors(rng, shown, answer);
    if (wrong.length !== SEQUENCES_OPTIONS - 1) return null;
    options = [...wrong, answer].sort((x, y) => termValue(x) - termValue(y));
  }
  if (!unambiguous(shown, answer, family, options ?? [])) return null;
  return {
    family,
    rule: g.rule,
    level,
    shown,
    blank,
    answer,
    options,
    termsText: shown.map((t) => (t ? termText(t) : '?')).join(', '),
    answerText: termText(answer),
    optionTexts: options?.map(termText) ?? null,
    full: g.full,
    ruleKey: key,
  };
}

/** Families with one rule only, wherever they start: once in a test. */
const SINGLE_RULE: ReadonlySet<SequencesFamily> = new Set([
  'fibonacci',
  'tribonacci',
  'primes',
  'prime-differences',
]);

/** How many draws a family gets for a slot before the slot tries another family. */
const DRAWS = 40;
/** How many draws like an earlier question a family gets before the slot tries another. */
const CLASHES = 12;

/** The most questions of one family in a test. */
export const FAMILY_CAP: Record<SequencesMode, number> = { standard: 3, sprint: 2 };

const triples = (q: Pick<Question, 'full'>): string[] =>
  q.full.slice(2).map((_, i) =>
    q.full
      .slice(i, i + 3)
      .map(termText)
      .join(','),
  );

/**
 * Why `q` may not join a test that has `earlier`, or null when it may: three terms running in
 * common with one of them, the same answer in the same family, or the same rule.
 */
export function collision(
  q: Pick<Question, 'family' | 'answer' | 'full' | 'ruleKey'>,
  earlier: readonly Question[],
): string | null {
  const mine = new Set(triples(q));
  for (const e of earlier) {
    if (e.ruleKey === q.ruleKey) return 'rule';
    if (e.family === q.family && sameValue(e.answer, q.answer)) return 'answer';
    if (triples(e).some((t) => mine.has(t))) return 'terms';
  }
  return null;
}

/** Counts of the deck builder's work, for the tests. */
export interface DeckStats {
  /** Sequences drawn (some unusable for reasons of their own: size, ambiguity). */
  drawn: number;
  /** Of those, redrawn because they were too like an earlier question. */
  collisions: number;
  /** Slots that had to leave their planned family. */
  switched: number;
  /** The collisions by their reason. */
  why: Record<string, number>;
}

/**
 * Puts the questions of one level in order of size, then moves the fewest needed so that no
 * family follows itself (`before` is the family of the question ahead of the level).
 */
function orderLevel(qs: Question[], before: SequencesFamily | null): Question[] {
  const rest = [...qs].sort((x, y) => sizeOf(x) - sizeOf(y));
  const out: Question[] = [];
  let prev = before;
  while (rest.length) {
    // The smallest that does not repeat the family before it and leaves the rest arrangeable:
    // n questions can follow a family f with none twice running when no family has more than
    // ⌈n/2⌉ of them, and f itself no more than ⌊n/2⌋.
    const arrangeable = (left: Question[], after: SequencesFamily) => {
      const counts = new Map<SequencesFamily, number>();
      for (const r of left) counts.set(r.family, (counts.get(r.family) ?? 0) + 1);
      const n = left.length;
      return [...counts].every(
        ([f, c]) => c <= (f === after ? Math.floor(n / 2) : Math.ceil(n / 2)),
      );
    };
    let k = rest.findIndex(
      (q, i) =>
        q.family !== prev &&
        arrangeable(
          rest.filter((_, j) => j !== i),
          q.family,
        ),
    );
    if (k < 0) k = rest.findIndex((q) => q.family !== prev);
    if (k < 0) k = 0;
    const [q] = rest.splice(k, 1) as [Question];
    out.push(q);
    prev = q.family;
  }
  return out;
}

/** The whole test of a mode, from its seed. The same seed and mode give the same test. */
export function deckOf(mode: SequencesMode, seed: number, stats?: DeckStats): Question[] {
  const rng = new Rng((seed ^ 0x5e9c_e5ed) >>> 0);
  const count = SEQUENCES_COUNT[mode];
  const deck: Question[] = [];
  const perFamily = new Map<SequencesFamily, number>();
  const byLevel: Record<Level, SequencesFamily[]> = { 0: [], 1: [], 2: [] };
  for (const level of [0, 1, 2] as const)
    byLevel[level] = shuffled(
      PLAN[level].filter((f) => mode === 'standard' || f !== 'fractions'),
      rng,
    );
  // The plan: each level's families in turn, none past its cap, a single-rule family once.
  const plan: SequencesFamily[] = [];
  const planned = new Map<SequencesFamily, number>();
  const used: Record<Level, number> = { 0: 0, 1: 0, 2: 0 };
  const room = (f: SequencesFamily, counts: Map<SequencesFamily, number>) =>
    (counts.get(f) ?? 0) < (SINGLE_RULE.has(f) ? 1 : FAMILY_CAP[mode]);
  for (let i = 0; i < count; i++) {
    const list = byLevel[levelAt(mode, i)];
    let family = list[0] as SequencesFamily;
    for (let f = 0; f < list.length; f++) {
      family = list[used[levelAt(mode, i)]++ % list.length] as SequencesFamily;
      if (room(family, planned)) break;
    }
    planned.set(family, (planned.get(family) ?? 0) + 1);
    plan.push(family);
  }
  for (let i = 0; i < count; i++) {
    const level = levelAt(mode, i);
    const list = byLevel[level];
    const planIndex = list.indexOf(plan[i] as SequencesFamily);
    let q: Question | null = null;
    // The planned family first; when it will not give a fresh question, the next in the level.
    for (let f = 0; f < list.length && !q; f++) {
      const family = list[(planIndex + f) % list.length] as SequencesFamily;
      if (!room(family, perFamily)) continue;
      let clashes = 0;
      const keep = (c: Pick<Question, 'family' | 'answer' | 'full' | 'ruleKey'>) => {
        const why = collision(c, deck);
        if (!why) return true;
        clashes++;
        if (stats) {
          stats.collisions++;
          stats.why[why] = (stats.why[why] ?? 0) + 1;
        }
        return false;
      };
      for (let k = 0; k < DRAWS && !q && clashes < CLASHES; k++) {
        if (stats) stats.drawn++;
        q = makeQuestion(rng, mode, family, level, limitAt(mode, i), keep);
      }
      if (q && f > 0 && stats) stats.switched++;
    }
    if (!q) throw new Error(`sequences: no question for slot ${i} of seed ${seed}`);
    perFamily.set(q.family, (perFamily.get(q.family) ?? 0) + 1);
    deck.push(q);
  }
  // Within a level smaller numbers first, and never one family twice running.
  const out: Question[] = [];
  for (const level of [0, 1, 2] as const)
    out.push(
      ...orderLevel(
        deck.filter((q) => q.level === level),
        out.at(-1)?.family ?? null,
      ),
    );
  return out;
}

// ---------------------------------------------------------------- typed answers

/** What may stand in the answer field as it is typed (a value on its way). */
const PARTIAL = /^-?\d{0,7}(?:\/\d{0,7})?$/;

/** The field after an edit: the new text when it can still become a value, else the old one. */
export function cleanTyped(raw: string, before: string): string {
  const t = raw.replace(/[−–]/g, '-').replace(/\s+/g, '');
  return PARTIAL.test(t) ? t : before;
}
export const toggleSign = (t: string) => (t.startsWith('-') ? t.slice(1) : `-${t}`);
/** Whether the field holds a value that can be sent. */
export const canSubmit = (t: string) => SequencesValue.safeParse(t).success;

// ---------------------------------------------------------------- the run

export type Phase = 'countdown' | 'test' | 'over';
export type Ended = SequencesResult['ended'];

export interface RunState {
  mode: SequencesMode;
  seed: number;
  phase: Phase;
  phaseAt: number;
  /** The countdown's digit. */
  frame: number;
  /** When the test's clock started. */
  startAt: number;
  /** Whole seconds left on the clock, as shown: a tick that leaves it returns the same state. */
  secondsLeft: number;
  deck: Question[];
  index: number;
  /** What was chosen or typed for each sequence. */
  given: (string | null)[];
  ms: number[];
  /** Since when the time on the sequence on screen has not been counted. */
  viewAt: number;
  /** The furthest sequence seen. */
  furthest: number;
  /** Finish was pressed once: the confirmation is up. */
  confirming: boolean;
  /** The answer field (typed test). */
  typed: string;
  /** The mark of the last answer (typed test). */
  last: { index: number; mark: SequencesMark } | null;
  ended: Ended | null;
}

export type RunAction =
  | { type: 'tick'; now: number }
  | { type: 'choose'; option: number }
  | { type: 'clear' }
  | { type: 'go'; index: number; now: number }
  | { type: 'next'; now: number }
  | { type: 'prev'; now: number }
  | { type: 'ask-finish' }
  | { type: 'cancel-finish' }
  | { type: 'finish'; now: number }
  | { type: 'type'; text: string }
  | { type: 'sign' }
  | { type: 'submit'; now: number }
  | { type: 'skip'; now: number }
  | { type: 'stop'; now: number };

export function initRun(mode: string, seed: number, now: number): RunState {
  const m = asMode(mode);
  const deck = deckOf(m, seed);
  return {
    mode: m,
    seed,
    phase: 'countdown',
    phaseAt: now,
    frame: 3,
    startAt: now + COUNTDOWN_MS,
    secondsLeft: SEQUENCES_CLOCK_MS[m] / 1000,
    deck,
    index: 0,
    given: deck.map(() => null),
    ms: deck.map(() => 0),
    viewAt: now + COUNTDOWN_MS,
    furthest: 0,
    confirming: false,
    typed: '',
    last: null,
    ended: null,
  };
}

const clockEnd = (s: RunState) => s.startAt + SEQUENCES_CLOCK_MS[s.mode];

/** The time on the sequence on screen counted up to `now` (never past the clock). */
function account(s: RunState, now: number): RunState {
  const at = Math.min(now, clockEnd(s));
  if (at <= s.viewAt) return s;
  const ms = [...s.ms];
  ms[s.index] = (ms[s.index] ?? 0) + (at - s.viewAt);
  return { ...s, ms, viewAt: at };
}

function end(s: RunState, now: number, ended: Ended): RunState {
  const counted = s.phase === 'test' ? account(s, now) : s;
  return { ...counted, phase: 'over', phaseAt: now, ended, confirming: false };
}

function moveTo(s: RunState, index: number, now: number): RunState {
  if (index < 0 || index >= s.deck.length || index === s.index) {
    return s.confirming ? { ...s, confirming: false } : s;
  }
  return {
    ...account(s, now),
    index,
    furthest: Math.max(s.furthest, index),
    confirming: false,
  };
}

function tick(s: RunState, now: number): RunState {
  if (s.phase === 'countdown') {
    const digit = countdownDigit(now - s.phaseAt);
    if (digit !== null) return digit === s.frame ? s : { ...s, frame: digit };
    s = { ...s, phase: 'test', phaseAt: s.startAt, viewAt: s.startAt };
  }
  if (now >= clockEnd(s)) return end(s, clockEnd(s), 'time');
  const left = Math.ceil((clockEnd(s) - now) / 1000);
  return left === s.secondsLeft ? s : { ...s, secondsLeft: left };
}

/** Send what is typed, or a skip (null), for the sequence on screen; the next comes up. */
function answerTyped(s: RunState, given: string | null, now: number): RunState {
  const counted = account(s, now);
  const q = s.deck[s.index] as Question;
  const all = [...s.given];
  all[s.index] = given;
  const mark = sequencesMark({ answer: q.answerText, given });
  const next: RunState = {
    ...counted,
    given: all,
    typed: '',
    last: { index: s.index, mark },
    index: s.index + 1,
    furthest: Math.max(s.furthest, s.index + 1),
  };
  return next.index >= s.deck.length ? end({ ...next, index: s.index }, now, 'finished') : next;
}

export function runReducer(s: RunState, a: RunAction): RunState {
  if (s.phase === 'over') return s;
  if (a.type === 'tick') return tick(s, a.now);
  if (a.type === 'stop') return end(s, a.now, 'stopped');
  if (s.phase !== 'test') return s;
  const standard = s.mode === 'standard';
  const q = s.deck[s.index] as Question;
  switch (a.type) {
    case 'choose': {
      const text = q.optionTexts?.[a.option];
      if (!standard || text === undefined || s.given[s.index] === text) return s;
      const given = [...s.given];
      given[s.index] = text;
      return { ...s, given, confirming: false };
    }
    case 'clear': {
      if (!standard || s.given[s.index] === null) return s;
      const given = [...s.given];
      given[s.index] = null;
      return { ...s, given, confirming: false };
    }
    case 'go':
      return standard ? moveTo(s, a.index, a.now) : s;
    case 'next':
      return standard ? moveTo(s, s.index + 1, a.now) : s;
    case 'prev':
      return standard ? moveTo(s, s.index - 1, a.now) : s;
    case 'ask-finish':
      return standard && !s.confirming ? { ...s, confirming: true } : s;
    case 'cancel-finish':
      return s.confirming ? { ...s, confirming: false } : s;
    case 'finish':
      return standard && s.confirming ? end(s, a.now, 'finished') : s;
    case 'type': {
      if (standard) return s;
      const typed = cleanTyped(a.text, s.typed);
      return typed === s.typed ? s : { ...s, typed };
    }
    case 'sign':
      return standard ? s : { ...s, typed: cleanTyped(toggleSign(s.typed), s.typed) };
    case 'submit':
      return !standard && canSubmit(s.typed) ? answerTyped(s, s.typed, a.now) : s;
    case 'skip':
      return standard ? s : answerTyped(s, null, a.now);
  }
}

const itemOf = (q: Question, given: string | null, ms: number): SequencesItem => ({
  terms: q.termsText,
  answer: q.answerText,
  given,
  ...(q.optionTexts ? { options: q.optionTexts } : {}),
  family: q.family,
  rule: q.rule,
  ms: Math.round(ms),
});

/** How many sequences the result reports: the whole test, or as far as the run got. */
function reported(s: RunState): number {
  const count = s.deck.length;
  if (s.mode === 'standard') return s.ended === 'stopped' ? s.furthest + 1 : count;
  if (s.ended === 'finished') return count;
  // Typed: those answered or skipped, and the one on screen when the clock ran out.
  const done = s.given.length && s.last ? s.last.index + 1 : 0;
  return s.ended === 'time' ? Math.min(count, done + 1) : done;
}

/** What the run reports: null when it was stopped before anything was answered. */
export function resultOf(s: RunState): SequencesResult | null {
  const n = reported(s);
  const items = s.deck.slice(0, n).map((q, i) => itemOf(q, s.given[i] ?? null, s.ms[i] ?? 0));
  const ended = s.ended ?? 'stopped';
  if (items.length === 0) return null;
  if (ended === 'stopped' && items.every((it) => it.given === null) && s.mode === 'standard')
    return null;
  return { items, ended };
}

/** The score so far, as the API will compute it (shown during the typed test). */
export const runningScore = (s: RunState) => {
  const n = s.last ? s.last.index + 1 : 0;
  return sequencesScore({
    items: s.deck.slice(0, n).map((q, i) => ({ answer: q.answerText, given: s.given[i] ?? null })),
  } as SequencesResult);
};

export const answeredCount = (s: RunState) => s.given.filter((g) => g !== null).length;

// ---------------------------------------------------------------- the review

export const FAMILY_LABEL: Record<SequencesFamily, string> = {
  arithmetic: 'Constant difference',
  geometric: 'Constant ratio',
  quadratic: 'Second differences',
  'geometric-differences': 'Differences in ratio',
  'alternating-ops': 'Two operations in turn',
  interleaved: 'Two sequences interleaved',
  fibonacci: 'Sum of the two before',
  'linear-recurrence': 'Recurrences with coefficients',
  tribonacci: 'Sum of the three before',
  powers: 'Squares, cubes, triangular',
  primes: 'Primes',
  'prime-differences': 'Differences are primes',
  'power-plus': 'Powers plus a term',
  'alternating-signs': 'Alternating signs',
  'index-rule': 'Rules on the position',
  fractions: 'Fractions',
  'cycle-differences': 'Repeating differences',
};

const FAMILY_TIP: Record<SequencesFamily, string> = {
  arithmetic: 'subtract each term from the next before anything else',
  geometric: 'when the differences grow fast, divide instead of subtracting',
  quadratic: 'when the differences are not constant, write their differences under them',
  'geometric-differences': 'when the differences are not constant, try their ratios',
  'alternating-ops': 'if no single step works, look at every other step',
  interleaved: 'read the odd and even places as two separate sequences',
  fibonacci: 'add two neighbours and look for the result further on',
  'linear-recurrence': 'when sums of neighbours nearly work, try twice or three times one of them',
  tribonacci: 'when the sum of two neighbours falls short, add the one before them too',
  powers: 'know the squares to 30², the cubes to 15³ and the triangular numbers on sight',
  primes: 'know the primes to 500 well enough to spot a run of them',
  'prime-differences': 'when the differences look irregular, check whether they are primes',
  'power-plus': 'compare each term with the nearest power of 2 or 3',
  'alternating-signs': 'read the sizes and the signs as two separate patterns',
  'index-rule': 'when the differences or ratios count up by one, the rule uses the position',
  fractions: 'follow the numerators and the denominators as two separate sequences',
  'cycle-differences': 'when the differences look random, look for a block of them repeating',
};

export interface ItemReview extends SequencesItem {
  index: number;
  mark: SequencesMark;
}

export interface FamilyLine {
  family: SequencesFamily;
  label: string;
  right: number;
  total: number;
}

export interface RunSummary {
  items: ItemReview[];
  right: number;
  wrong: number;
  blank: number;
  score: number;
  /** Average seconds over the sequences that were on screen at all. */
  secondsEach: number | null;
  /** Missed or left, in test order. */
  missed: ItemReview[];
  /** By family, the weakest first. */
  families: FamilyLine[];
  advice: string[];
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

export function summarize(r: SequencesResult, mode: string): RunSummary {
  const m = asMode(mode);
  const items = r.items.map((it, index) => ({ ...it, index, mark: sequencesMark(it) }));
  const right = items.filter((i) => i.mark === 'right').length;
  const wrong = items.filter((i) => i.mark === 'wrong').length;
  const blank = items.length - right - wrong;
  const seen = items.filter((i) => i.ms > 0);
  const secondsEach = seen.length ? seen.reduce((s, i) => s + i.ms, 0) / seen.length / 1000 : null;
  const byFamily = new Map<SequencesFamily, FamilyLine>();
  for (const it of items) {
    const line = byFamily.get(it.family) ?? {
      family: it.family,
      label: FAMILY_LABEL[it.family],
      right: 0,
      total: 0,
    };
    line.total++;
    if (it.mark === 'right') line.right++;
    byFamily.set(it.family, line);
  }
  const families = [...byFamily.values()].sort(
    (a, b) => a.right / a.total - b.right / b.total || b.total - a.total,
  );
  const missed = items.filter((i) => i.mark !== 'right');

  const advice: string[] = [];
  // Weak families: those answered wrong, or looked at and left; not those never reached.
  const tried = new Map<SequencesFamily, number>();
  for (const it of items)
    if (it.mark === 'wrong' || (it.mark === 'blank' && it.ms > 0))
      tried.set(it.family, (tried.get(it.family) ?? 0) + 1);
  const weak = families
    .filter((f) => tried.has(f.family))
    .sort((a, b) => (tried.get(b.family) ?? 0) - (tried.get(a.family) ?? 0))
    .slice(0, 3);
  if (weak.length)
    advice.push(
      `Missed or left: ${weak.map((f) => `${f.label.toLowerCase()} (${f.right} of ${f.total} right)`).join(', ')}. ${weak
        .map((f) => {
          const tip = FAMILY_TIP[f.family];
          return tip.charAt(0).toUpperCase() + tip.slice(1);
        })
        .join('. ')}.`,
    );
  else if (wrong === 0 && blank === 0)
    advice.push('Every sequence right. Next time, aim to finish with more of the clock to spare.');

  const answered = right + wrong;
  if (m === 'standard') {
    if (wrong >= 3 && wrong * 3 >= answered)
      advice.push(
        `Wrong answers cost you ${wrong} points (${pct(wrong / Math.max(1, answered))} of those you gave). A blind guess among five loses 0.6 of a point on average: answer when you can rule out three choices, and leave the rest.`,
      );
    else if (blank > 0 && r.ended !== 'time')
      advice.push(
        `You left ${blank} unanswered. When you can narrow one to two choices, a guess breaks even on average; with three left, leave it.`,
      );
    else
      advice.push(
        'With a point off for each wrong answer, leave a sequence you cannot see unless you can narrow it to two choices.',
      );
  } else if (wrong >= 3 && wrong * 3 >= answered) {
    advice.push(
      `Wrong answers cost you ${wrong} points. A typed guess is almost never right: when you cannot see the rule, skip at once.`,
    );
  } else {
    advice.push('A skip costs nothing but time: skip early rather than guess.');
  }
  const pace = SEQUENCES_CLOCK_MS[m] / SEQUENCES_COUNT[m] / 1000;
  if (r.ended === 'time') {
    const left = m === 'standard' ? blank : SEQUENCES_COUNT[m] - items.length + 1;
    advice.push(
      `The clock ran out with ${left} still to answer. The test allows about ${Math.round(pace)} seconds a sequence${secondsEach !== null ? `; you took ${Math.round(secondsEach)}` : ''}: move on from one that resists after a first look and come back to it.`,
    );
  }
  return {
    items,
    right,
    wrong,
    blank,
    score: right - wrong,
    secondsEach,
    missed,
    families,
    advice,
  };
}
