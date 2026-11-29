/**
 * Likelihood ranking, in the browser: the run's fifteen questions (three events each, from the
 * library in `./events.ts`, dealt from the seed to meet the mode's rule on how far apart they
 * are), the run as a pure reducer driven by the clock, taps and keys, and what the review shows.
 * Marking and scoring are the contract's (`likelihoodRightOrder`, `likelihoodScore`), so what this
 * plays is what the API accepts.
 */
import {
  LIKELIHOOD_FEEDBACK_MS,
  LIKELIHOOD_QUESTIONS,
  type LikelihoodQuestion,
  type LikelihoodResult,
  likelihoodCorrect,
  likelihoodGapsOk,
  likelihoodQuestionMs,
  likelihoodRightOrder,
  likelihoodScore,
  likelihoodTally,
} from '@ipp/contracts';
import { type Rational, rat, sub } from '@/features/drill/logic';
import { COUNTDOWN_MS, countdownDigit } from '../shell/logic';
import { Rng, shuffled } from '../shell/rng';
import { type EventCard, LIBRARY, libraryEvent, TEMPLATES } from './events';

export const FEEDBACK_MS = LIKELIHOOD_FEEDBACK_MS;
export const LETTERS = ['A', 'B', 'C'] as const;

export type Triple = readonly [EventCard, EventCard, EventCard];

// ---------------------------------------------------------------- dealing the questions

const BY_TEMPLATE = new Map<string, EventCard[]>();
for (const e of LIBRARY) {
  const list = BY_TEMPLATE.get(e.template) ?? [];
  list.push(e);
  BY_TEMPLATE.set(e.template, list);
}
const TEMPLATE_IDS = TEMPLATES.map((t) => t.id).filter((id) => BY_TEMPLATE.has(id));

/** The candidates when some are preferred: those, else all. */
const preferring = <T>(all: T[], better: (x: T) => boolean) => {
  const best = all.filter(better);
  return best.length > 0 ? best : all;
};

/** Library events with `pct` in `[lo, hi]`, by binary search on the sorted library. */
function between(lo: number, hi: number): EventCard[] {
  let a = 0;
  let b = LIBRARY.length;
  while (a < b) {
    const m = (a + b) >> 1;
    if ((LIBRARY[m]?.pct ?? 0) < lo) a = m + 1;
    else b = m;
  }
  const out: EventCard[] = [];
  for (let i = a; i < LIBRARY.length; i++) {
    const e = LIBRARY[i];
    if (!e || e.pct > hi) break;
    out.push(e);
  }
  return out;
}

/** A random candidate that passes the exact rule (the float filters only narrow the search). */
function pickExact<T>(rng: Rng, xs: T[], ok: (x: T) => boolean): T | null {
  const left = [...xs];
  while (left.length > 0) {
    const i = rng.int(0, left.length - 1);
    const x = left[i] as T;
    if (ok(x)) return x;
    left.splice(i, 1);
  }
  return null;
}

/** Float slack around the exact rule, so no event the rule allows is filtered out. */
const SLACK = 0.01;

/**
 * One question: three events of different templates, not used before in the run, that meet the
 * mode's rule and lie in 2–98%. It prefers events close together (a real comparison) and from
 * different settings (dice against cards, not two dice against each other). The library is
 * sorted by probability, so candidates come from a window of it; the exact rule is checked only
 * on the events drawn.
 */
function dealTriple(rng: Rng, mode: string, used: ReadonlySet<string>): Triple {
  const tight = mode === 'tight';
  // How far the farthest of the three may be from the first (tight), or the preferred spread.
  const reach = tight ? 8 : 24;
  for (let attempt = 0; attempt < 500; attempt++) {
    const pool = BY_TEMPLATE.get(rng.pick(TEMPLATE_IDS))?.filter((e) => !used.has(e.key)) ?? [];
    if (pool.length === 0) continue;
    const a = rng.pick(pool);
    const min = (tight ? 1 : 3) - SLACK;
    const near = (lo: number, hi: number) =>
      between(lo, hi).filter((x) => x.template !== a.template && !used.has(x.key));
    const bAll = tight
      ? near(a.pct - reach - SLACK, a.pct + reach + SLACK).filter(
          (x) => Math.abs(x.pct - a.pct) >= min,
        )
      : near(0, 100).filter((x) => Math.abs(x.pct - a.pct) >= min);
    if (bAll.length === 0) continue;
    const b = rng.pick(
      preferring(
        preferring(bAll, (x) => tight || Math.abs(x.pct - a.pct) <= 12),
        (x) => x.setting !== a.setting,
      ),
    );
    const lo = Math.min(a.pct, b.pct);
    const hi = Math.max(a.pct, b.pct);
    const cAll = (tight ? near(hi - reach - SLACK, lo + reach + SLACK) : near(0, 100)).filter(
      (x) =>
        x.template !== b.template &&
        Math.abs(x.pct - a.pct) >= min &&
        Math.abs(x.pct - b.pct) >= min,
    );
    const exact = (x: EventCard) => likelihoodGapsOk([a.p, b.p, x.p], mode);
    const tiers = [
      cAll.filter(
        (x) =>
          (tight || Math.max(hi, x.pct) - Math.min(lo, x.pct) <= reach) &&
          x.setting !== a.setting &&
          x.setting !== b.setting,
      ),
      cAll.filter((x) => tight || Math.max(hi, x.pct) - Math.min(lo, x.pct) <= reach),
      cAll,
    ];
    let c: EventCard | null = null;
    for (const tier of tiers) {
      c = pickExact(rng, tier, exact);
      if (c) break;
    }
    if (!c) continue;
    const [x, y, z] = shuffled([a, b, c], rng);
    if (x && y && z) return [x, y, z];
  }
  throw new Error(`no ${mode} question could be dealt`);
}

/** The run's questions: a function of the seed and the mode alone. */
export function dealRun(seed: number, mode: string): Triple[] {
  const rng = new Rng(seed);
  const used = new Set<string>();
  const out: Triple[] = [];
  for (let i = 0; i < LIKELIHOOD_QUESTIONS; i++) {
    const t = dealTriple(rng, mode, used);
    for (const e of t) used.add(e.key);
    out.push(t);
  }
  return out;
}

/** The right order of a dealt question, most likely first (indices of the cards, A = 0). */
export const rightOrderOf = (t: Triple) => likelihoodRightOrder(t.map((e) => e.p));

// ---------------------------------------------------------------- the run

export type Phase = 'countdown' | 'question' | 'feedback' | 'over';

export interface RunState {
  mode: string;
  seed: number;
  phase: Phase;
  /** When the phase began (`performance.now()`). */
  phaseAt: number;
  /** The countdown's digit, or the whole seconds left on the question's clock. */
  frame: number;
  questions: Triple[];
  /** The question showing (the one just marked, in feedback). */
  index: number;
  /** The cards ranked so far, most likely first. */
  picked: number[];
  answers: LikelihoodQuestion[];
}

export type RunAction =
  | { type: 'tick'; now: number }
  | { type: 'pick'; card: number }
  | { type: 'backspace' }
  | { type: 'submit'; now: number }
  | { type: 'skip'; now: number }
  | { type: 'stop' };

export const initRun = (mode: string, seed: number, now: number): RunState => ({
  mode,
  seed,
  phase: 'countdown',
  phaseAt: now,
  frame: 3,
  questions: dealRun(seed, mode),
  index: 0,
  picked: [],
  answers: [],
});

const secondsLeft = (mode: string, t: number) =>
  Math.max(0, Math.ceil((likelihoodQuestionMs(mode) - t) / 1000));

export const remainingMs = (s: RunState) => s.frame * 1000;

const ask = (s: RunState, index: number, at: number): RunState => ({
  ...s,
  phase: 'question',
  phaseAt: at,
  frame: secondsLeft(s.mode, 0),
  index,
  picked: [],
});

/** What the result records of a question. */
export function recordOf(
  t: Triple,
  answer: LikelihoodQuestion['answer'],
  ms: number,
): LikelihoodQuestion {
  const [a, b, c] = t.map((e) => ({ text: e.text, num: Number(e.p.num), den: Number(e.p.den) }));
  if (!a || !b || !c) throw new Error('a question has three events');
  return { events: [a, b, c], answer, ms };
}

function answer(s: RunState, answer: LikelihoodQuestion['answer'], ms: number, at: number) {
  const t = s.questions[s.index];
  if (!t) return s;
  return {
    ...s,
    phase: 'feedback' as const,
    phaseAt: at,
    answers: [...s.answers, recordOf(t, answer, ms)],
  };
}

function timeOut(s: RunState): RunState {
  const limit = likelihoodQuestionMs(s.mode);
  return { ...answer(s, 'timed-out', limit, s.phaseAt + limit), frame: 0 };
}

function tick(s: RunState, now: number): RunState {
  const t = now - s.phaseAt;
  if (s.phase === 'countdown') {
    const digit = countdownDigit(t);
    if (digit === null) return tick(ask(s, 0, s.phaseAt + COUNTDOWN_MS), now);
    return digit === s.frame ? s : { ...s, frame: digit };
  }
  if (s.phase === 'question') {
    if (t >= likelihoodQuestionMs(s.mode)) return tick(timeOut(s), now);
    const frame = secondsLeft(s.mode, t);
    return frame === s.frame ? s : { ...s, frame };
  }
  if (s.phase === 'feedback' && t >= FEEDBACK_MS) {
    const next = s.index + 1;
    if (next >= s.questions.length)
      return { ...s, phase: 'over', phaseAt: s.phaseAt + FEEDBACK_MS };
    return tick(ask(s, next, s.phaseAt + FEEDBACK_MS), now);
  }
  return s;
}

/**
 * Tapping a card ranks it next; tapping a ranked card takes away its rank and those after it.
 * Choosing the second fills in the third, the one left.
 */
export function pickCard(picked: readonly number[], card: number): number[] {
  const at = picked.indexOf(card);
  if (at >= 0) return picked.slice(0, at);
  const next = [...picked, card];
  if (next.length === 2) {
    const last = [0, 1, 2].find((i) => !next.includes(i));
    if (last !== undefined) next.push(last);
  }
  return next;
}

export function runReducer(s: RunState, a: RunAction): RunState {
  if (s.phase === 'over') return s;
  switch (a.type) {
    case 'tick':
      return tick(s, a.now);
    case 'pick':
      if (s.phase !== 'question' || ![0, 1, 2].includes(a.card)) return s;
      return { ...s, picked: pickCard(s.picked, a.card) };
    case 'backspace':
      return s.phase === 'question' && s.picked.length > 0
        ? { ...s, picked: s.picked.slice(0, -1) }
        : s;
    case 'submit':
    case 'skip': {
      if (s.phase !== 'question') return s;
      const t = a.now - s.phaseAt;
      const limit = likelihoodQuestionMs(s.mode);
      // The clock ran out before the tick that would have said so.
      if (t >= limit) return tick(s, a.now);
      const ms = Math.max(0, Math.round(t));
      if (a.type === 'skip') return answer(s, 'skipped', ms, a.now);
      const [x, y, z] = s.picked;
      if (x === undefined || y === undefined || z === undefined) return s;
      return answer(s, [x, y, z], ms, a.now);
    }
    case 'stop':
      return { ...s, phase: 'over' };
  }
}

/** What the run reports: null when it was stopped before a question was answered. */
export const resultOf = (s: RunState): LikelihoodResult | null =>
  s.answers.length > 0 ? { questions: s.answers } : null;

/** The running score, the spec's. */
export const scoreOf = (s: RunState) => likelihoodScore(s.answers);

export const lastAnswer = (s: RunState) => s.answers.at(-1) ?? null;

// ---------------------------------------------------------------- showing numbers

const toFloat = (e: { num: number | bigint; den: number | bigint }) =>
  Number(e.num) / Number(e.den);

/** `16.7%` */
export const percent = (e: { num: number | bigint; den: number | bigint }) =>
  `${(toFloat(e) * 100).toFixed(1)}%`;

/** `5/36`, or null when the fraction is too long to be worth reading. */
export const shortFraction = (e: { num: number; den: number }) => {
  const r = rat(e.num, e.den);
  return r.den <= 9999n ? `${r.num}/${r.den}` : null;
};

export const orderText = (order: readonly number[]) =>
  order.map((i) => LETTERS[i] ?? '?').join(', ');

// ---------------------------------------------------------------- the review

/** A pair of events ranked the wrong way round, by how far apart their chances were. */
export const SWAP_BANDS = [
  { max: 2, label: 'under 2 points apart' },
  { max: 5, label: '2 to 5 points apart' },
  { max: 10, label: '5 to 10 points apart' },
  { max: Number.POSITIVE_INFINITY, label: '10 points or more apart' },
] as const;

export interface QuestionReview {
  index: number;
  q: LikelihoodQuestion;
  right: number[];
  correct: boolean;
}

export interface RunReview {
  tally: ReturnType<typeof likelihoodTally>;
  score: number;
  questions: QuestionReview[];
  /** Every pair swapped in a wrong order, counted by the band of its gap. */
  swaps: number[];
  /** The gap of each swapped pair, in points. */
  swapGaps: number[];
}

export function reviewOf(r: LikelihoodResult): RunReview {
  const swaps = SWAP_BANDS.map(() => 0);
  const swapGaps: number[] = [];
  const questions = r.questions.map((q, index) => {
    const right = likelihoodRightOrder(q.events);
    const correct = likelihoodCorrect(q);
    if (Array.isArray(q.answer) && !correct) {
      const given = q.answer;
      // A pair is swapped when the less likely one was put higher.
      for (let i = 0; i < 3; i++)
        for (let j = i + 1; j < 3; j++) {
          const hi = given[i];
          const lo = given[j];
          if (hi === undefined || lo === undefined) continue;
          const eh = q.events[hi];
          const el = q.events[lo];
          if (!eh || !el || toFloat(eh) > toFloat(el)) continue;
          const gap = (toFloat(el) - toFloat(eh)) * 100;
          swapGaps.push(gap);
          const band = SWAP_BANDS.findIndex((b) => gap < b.max);
          swaps[band] = (swaps[band] ?? 0) + 1;
        }
    }
    return { index, q, right, correct };
  });
  return {
    tally: likelihoodTally(r.questions),
    score: likelihoodScore(r.questions),
    questions,
    swaps,
    swapGaps,
  };
}

/**
 * What a guess is worth, in points: a blind order is right one time in six, so it averages
 * 1/6 − 5/6; knowing the most likely leaves two orders, an even bet.
 */
export const GUESS_BLIND = sub(rat(1, 6), rat(5, 6));
export const GUESS_KNOWING_TOP = sub(rat(1, 2), rat(1, 2));

/** Probabilities worth knowing by heart, from the library itself. */
export const ANCHORS: readonly { label: string; key: string }[] = [
  { label: 'Two dice sum to 7', key: 'sum2-eq:7' },
  { label: 'At least one six in four rolls', key: 'six-some:4' },
  { label: 'Two cards of the same suit', key: 'two-cards:0' },
  { label: 'Two cards of the same rank', key: 'two-cards:1' },
  { label: 'Exactly 5 heads in 10 flips', key: 'heads-exactly:10,5' },
];

export const anchorFigures = () =>
  ANCHORS.flatMap((a) => {
    const e = libraryEvent(a.key);
    return e ? [{ label: a.label, p: e.p }] : [];
  });

/** `−0.67` */
export const signed = (r: Rational, dp = 2) => {
  const x = Number(r.num) / Number(r.den);
  return `${x < 0 ? '−' : x > 0 ? '+' : ''}${Math.abs(x).toFixed(dp)}`;
};
