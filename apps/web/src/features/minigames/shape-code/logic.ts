/**
 * Shape code, in the browser: the run's items (from its seed), the run as a pure reducer driven
 * by the clock and the picks, and what the review shows: each missed item worked through row by
 * row, and what the wrong picks had in common. How a code is applied and how a pick is marked
 * are the contract's (`shapeCodeApply`, `shapeCodeMark`), so what this plays is what the API
 * accepts.
 */
import {
  SHAPE_CODE_CLOCK_MS,
  SHAPE_CODE_COUNT,
  SHAPE_CODE_IDENTITY,
  SHAPE_CODE_LENGTH,
  SHAPE_CODE_MODES,
  SHAPE_CODE_OPTIONS,
  SHAPE_CODE_SHAPES,
  type ShapeCodeItem,
  type ShapeCodeMark,
  type ShapeCodeMode,
  type ShapeCodeResult,
  type ShapeCodeShape,
  shapeCodeApply,
  shapeCodeChainLength,
  shapeCodeMark,
  shapeCodeRun,
  shapeCodeScore,
} from '@ipp/contracts';
import { COUNTDOWN_MS, countdownDigit } from '../shell/logic';
import { Rng, shuffled } from '../shell/rng';

export const asMode = (mode: string): ShapeCodeMode =>
  (SHAPE_CODE_MODES as readonly string[]).includes(mode) ? (mode as ShapeCodeMode) : 'single';

export const SHAPE_NAME: Record<ShapeCodeShape, string> = {
  circle: 'Circle',
  square: 'Square',
  triangle: 'Triangle',
  diamond: 'Diamond',
  star: 'Star',
  cross: 'Cross',
};

/** A row in words: "star, circle, cross, square". */
export const describeRow = (row: readonly number[]) =>
  row.map((v) => SHAPE_NAME[SHAPE_CODE_SHAPES[v] ?? 'circle'].toLowerCase()).join(', ');

// ---------------------------------------------------------------- codes

/** Every code but the one that changes nothing: the 23 others, in order. */
export const ALL_CODES: readonly string[] = (() => {
  const out: string[] = [];
  const go = (prefix: string) => {
    if (prefix.length === SHAPE_CODE_LENGTH) {
      if (prefix !== SHAPE_CODE_IDENTITY) out.push(prefix);
      return;
    }
    for (const d of '1234') if (!prefix.includes(d)) go(prefix + d);
  };
  go('');
  return out;
})();

/** The code that undoes `code`: the place each shape goes to, rather than comes from. */
export function inverseCode(code: string): string {
  const out = new Array<string>(SHAPE_CODE_LENGTH);
  [...code].forEach((d, i) => {
    out[Number(d) - 1] = String(i + 1);
  });
  return out.join('');
}

/** A row taken back through a code: the row that `code` turns into `row`. */
export function undoCode<T>(code: string, row: readonly T[]): T[] {
  const out = new Array<T>(row.length);
  [...code].forEach((d, i) => {
    out[Number(d) - 1] = row[i] as T;
  });
  return out;
}

/** The code that takes `from` to `to` (two rows of the same distinct shapes). */
export const codeBetween = (from: readonly number[], to: readonly number[]) =>
  to.map((v) => from.indexOf(v) + 1).join('');

/**
 * The one code that, in place `hidden` of `codes`, takes `input` to `output`: the row before it
 * is the input through the codes before; the row after it is the output taken back through the
 * codes after; the code is read off the two.
 */
export function solveHidden(
  codes: readonly string[],
  hidden: number,
  input: readonly number[],
  output: readonly number[],
): string {
  const before = shapeCodeRun(codes.slice(0, hidden), input);
  const after = codes
    .slice(hidden + 1)
    .reduceRight<number[]>((r, c) => undoCode(c, r), [...output]);
  return codeBetween(before, after);
}

/** The code with the digits of places `i` and `j` swapped. */
export const swapDigits = (code: string, i: number, j: number) => {
  const c = [...code];
  [c[i], c[j]] = [c[j] as string, c[i] as string];
  return c.join('');
};

/** How a wrong candidate relates to the right code. */
export type NearMiss = 'inverse' | 'swap' | 'order' | 'other';

/**
 * What a wrong candidate is, seen from the right one: the inverse (the digits read as where each
 * shape goes), one swap away (two places read the wrong way round), the code that would be right
 * with the codes applied in the reverse order (chains only), or none of these.
 */
export function nearMissOf(
  it: Pick<ShapeCodeItem, 'codes' | 'hidden' | 'input' | 'output'>,
  candidate: string,
): NearMiss {
  const answer = it.codes[it.hidden] ?? '';
  if (candidate === inverseCode(answer)) return 'inverse';
  if ([...candidate].filter((d, i) => d !== answer[i]).length === 2) return 'swap';
  if (it.codes.length > 1 && candidate === reversedOrderAnswer(it)) return 'order';
  return 'other';
}

/** The code that would be right if the codes were applied last first. */
function reversedOrderAnswer(it: Pick<ShapeCodeItem, 'codes' | 'hidden' | 'input' | 'output'>) {
  const reversed = [...it.codes].reverse();
  return solveHidden(reversed, it.codes.length - 1 - it.hidden, it.input, it.output);
}

// ---------------------------------------------------------------- the items

export interface Question {
  input: number[];
  codes: string[];
  hidden: number;
  output: number[];
  options: string[];
  /** Where the right code is among the options. */
  answer: number;
}

/** Every code worth showing as a candidate: not the identity, not one already there. */
const usable = (code: string, taken: readonly string[]) =>
  code !== SHAPE_CODE_IDENTITY && !taken.includes(code);

/**
 * Three wrong candidates for `answer`, near misses first: its inverse, one swap of two of its
 * digits, and for a chain the code that would be right with the codes reversed (else any other
 * code). Only one swap is used, so the right code is not given away by being one swap from two
 * of the others.
 */
function distractors(rng: Rng, q: Omit<Question, 'options' | 'answer'>, answer: string): string[] {
  const out: string[] = [];
  const add = (c: string | null) => {
    if (c && out.length < SHAPE_CODE_OPTIONS - 1 && usable(c, [answer, ...out])) out.push(c);
  };
  add(inverseCode(answer));
  const pairs = shuffled(
    [
      [0, 1],
      [0, 2],
      [0, 3],
      [1, 2],
      [1, 3],
      [2, 3],
    ] as const,
    rng,
  );
  for (const [i, j] of pairs) {
    const c = swapDigits(answer, i, j);
    if (usable(c, [answer, ...out])) {
      add(c);
      break;
    }
  }
  if (q.codes.length > 1) add(reversedOrderAnswer(q));
  // The rest at random, but never a second swap of the right code.
  while (out.length < SHAPE_CODE_OPTIONS - 1) {
    const c = rng.pick(ALL_CODES);
    if ([...c].filter((d, i) => d !== answer[i]).length !== 2) add(c);
  }
  return out;
}

/**
 * The run's items: a function of the mode and the seed alone. Each asks for a different code
 * (the codes asked for are a shuffle of all 23), so no item comes twice; the codes shown beside
 * it in a chain are any, as long as the rows in and out differ.
 */
export function deckOf(mode: string, seed: number): Question[] {
  const m = asMode(mode);
  const rng = new Rng(seed >>> 0);
  const asked = shuffled(ALL_CODES, rng).slice(0, SHAPE_CODE_COUNT[m]);
  return asked.map((answer, index) => {
    const chain = shapeCodeChainLength(m, index);
    const hidden = rng.int(0, chain - 1);
    const input = shuffled(
      SHAPE_CODE_SHAPES.map((_, i) => i),
      rng,
    ).slice(0, SHAPE_CODE_LENGTH);
    let codes: string[];
    let output: number[];
    do {
      codes = Array.from({ length: chain }, (_, i) =>
        i === hidden ? answer : rng.pick(ALL_CODES),
      );
      output = shapeCodeRun(codes, input);
    } while (output.every((v, i) => v === input[i]));
    const q = { input, codes, hidden, output };
    const wrong = distractors(rng, q, answer);
    const at = rng.int(0, SHAPE_CODE_OPTIONS - 1);
    const options = [...wrong];
    options.splice(at, 0, answer);
    return { ...q, options, answer: at };
  });
}

// ---------------------------------------------------------------- the run

export type Phase = 'countdown' | 'test' | 'over';
export type Ended = ShapeCodeResult['ended'];

export interface RunState {
  mode: ShapeCodeMode;
  seed: number;
  phase: Phase;
  phaseAt: number;
  /** The countdown's digit. */
  frame: number;
  /** When the run's clock started. */
  startAt: number;
  /** Whole seconds left on the clock, as shown: a tick that leaves it returns the same state. */
  secondsLeft: number;
  deck: Question[];
  /** The item on screen: also how many have been answered or skipped. */
  index: number;
  given: (number | null)[];
  ms: number[];
  /** Since when the time on the item on screen has not been counted. */
  viewAt: number;
  /** The mark of the last answer. */
  last: { index: number; mark: ShapeCodeMark } | null;
  ended: Ended | null;
}

export type RunAction =
  | { type: 'tick'; now: number }
  | { type: 'pick'; option: number; now: number }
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
    secondsLeft: SHAPE_CODE_CLOCK_MS[m] / 1000,
    deck,
    index: 0,
    given: deck.map(() => null),
    ms: deck.map(() => 0),
    viewAt: now + COUNTDOWN_MS,
    last: null,
    ended: null,
  };
}

const clockEnd = (s: RunState) => s.startAt + SHAPE_CODE_CLOCK_MS[s.mode];

/** The time on the item on screen counted up to `now` (never past the clock). */
function account(s: RunState, now: number): RunState {
  const at = Math.min(now, clockEnd(s));
  if (at <= s.viewAt || s.index >= s.deck.length) return s;
  const ms = [...s.ms];
  ms[s.index] = (ms[s.index] ?? 0) + (at - s.viewAt);
  return { ...s, ms, viewAt: at };
}

function end(s: RunState, now: number, ended: Ended): RunState {
  const counted = s.phase === 'test' ? account(s, now) : s;
  return { ...counted, phase: 'over', phaseAt: now, ended };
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

/** A pick, or a skip (null), for the item on screen; the next comes up. */
function answer(s: RunState, given: number | null, now: number): RunState {
  // An answer that arrives after the clock ran out is the end the next tick would have seen.
  if (now >= clockEnd(s)) return tick(s, now);
  const counted = account(s, now);
  const q = s.deck[s.index] as Question;
  const all = [...s.given];
  all[s.index] = given;
  const mark = shapeCodeMark({ ...q, given });
  const next: RunState = {
    ...counted,
    given: all,
    last: { index: s.index, mark },
    index: s.index + 1,
  };
  return next.index >= s.deck.length ? end(next, now, 'finished') : next;
}

export function runReducer(s: RunState, a: RunAction): RunState {
  if (s.phase === 'over') return s;
  if (a.type === 'tick') return tick(s, a.now);
  if (a.type === 'stop') return end(s, a.now, 'stopped');
  if (s.phase !== 'test') return s;
  if (a.type === 'skip') return answer(s, null, a.now);
  if (!Number.isInteger(a.option) || a.option < 0 || a.option >= SHAPE_CODE_OPTIONS) return s;
  return answer(s, a.option, a.now);
}

const itemOf = (q: Question, given: number | null, ms: number): ShapeCodeItem => ({
  input: q.input,
  codes: q.codes,
  hidden: q.hidden,
  output: q.output,
  options: q.options,
  given,
  ms: Math.round(ms),
});

/** What the run reports: null when it was stopped before anything was answered. */
export function resultOf(s: RunState): ShapeCodeResult | null {
  const ended = s.ended ?? 'stopped';
  // Those answered or skipped, and the one on screen when the clock ran out.
  const n = Math.min(s.deck.length, s.index + (ended === 'time' ? 1 : 0));
  if (n === 0) return null;
  const items = s.deck.slice(0, n).map((q, i) => itemOf(q, s.given[i] ?? null, s.ms[i] ?? 0));
  return { items, ended };
}

/** The score so far, as the API will compute it. */
export const runningScore = (s: RunState) =>
  shapeCodeScore({
    items: s.deck.slice(0, s.index).map((q, i) => itemOf(q, s.given[i] ?? null, 0)),
  });

// ---------------------------------------------------------------- the review

/** One application of a code in a worked item: the row before it, the code, the row after. */
export interface Step {
  code: string;
  before: number[];
  after: number[];
  /** The code asked for. */
  hidden: boolean;
}

/** An item's codes applied one by one, the rows between them revealed. */
export function stepsOf(it: Pick<ShapeCodeItem, 'codes' | 'hidden' | 'input'>): Step[] {
  let row = [...it.input];
  return it.codes.map((code, i) => {
    const after = shapeCodeApply(code, row);
    const step = { code, before: row, after, hidden: i === it.hidden };
    row = after;
    return step;
  });
}

/**
 * How the hidden code is read off the rows on either side of it, in words: each shape of the row
 * after it found in the row before ("the star in place 1 was in place 3, …"), its digit the place
 * it was in.
 */
export function readOff(step: Step): string {
  const places = step.after.map((v, i) => {
    const name = SHAPE_NAME[SHAPE_CODE_SHAPES[v] ?? 'circle'].toLowerCase();
    return `the ${name} in place ${i + 1} was in place ${step.before.indexOf(v) + 1}`;
  });
  return `${places.join(', ')}: ${step.code}.`;
}

/** How the row on each side of the hidden code is found, for a chain. */
export function routeOf(it: Pick<ShapeCodeItem, 'codes' | 'hidden'>): string | null {
  const n = it.codes.length;
  if (n === 1) return null;
  const before =
    it.hidden === 0 ? 'The row before it is the input' : 'Apply the codes before it to the input';
  const after =
    it.hidden === n - 1
      ? 'the row after it is the output'
      : 'take the output back through the codes after it (each shape returns to the place its digit names)';
  return `${before}; ${after}.`;
}

export interface ItemReview extends ShapeCodeItem {
  index: number;
  mark: ShapeCodeMark;
  /** The right code. */
  code: string;
  /** What the wrong pick was, seen from the right code. */
  miss: NearMiss | null;
}

export interface RunSummary {
  items: ItemReview[];
  right: number;
  wrong: number;
  blank: number;
  score: number;
  /** Average seconds over the items answered. */
  secondsEach: number | null;
  missed: ItemReview[];
  /** Wrong picks by what they were. */
  misses: Record<NearMiss, number>;
  /** Chained only: right of those reached, by where the hidden code was. */
  byPlace: { label: string; right: number; total: number }[];
  advice: string[];
}

export function summarize(r: ShapeCodeResult, mode: string): RunSummary {
  const m = asMode(mode);
  const items: ItemReview[] = r.items.map((it, index) => {
    const mark = shapeCodeMark(it);
    const code = it.codes[it.hidden] ?? '';
    const pick = it.given === null ? null : (it.options[it.given] ?? null);
    return {
      ...it,
      index,
      mark,
      code,
      miss: mark === 'wrong' && pick ? nearMissOf(it, pick) : null,
    };
  });
  const right = items.filter((i) => i.mark === 'right').length;
  const wrong = items.filter((i) => i.mark === 'wrong').length;
  const blank = items.length - right - wrong;
  const answered = items.filter((i) => i.mark !== 'blank');
  const secondsEach = answered.length
    ? answered.reduce((s, i) => s + i.ms, 0) / answered.length / 1000
    : null;
  const misses: Record<NearMiss, number> = { inverse: 0, swap: 0, order: 0, other: 0 };
  for (const it of items) if (it.miss) misses[it.miss]++;

  const byPlace: RunSummary['byPlace'] = [];
  if (m === 'chained')
    for (const [label, test] of [
      ['Hidden code first', (it: ItemReview) => it.hidden === 0],
      [
        'Hidden code in the middle',
        (it: ItemReview) => it.hidden > 0 && it.hidden < it.codes.length - 1,
      ],
      ['Hidden code last', (it: ItemReview) => it.hidden === it.codes.length - 1],
    ] as const) {
      const of = items.filter(test);
      if (of.length)
        byPlace.push({
          label,
          right: of.filter((i) => i.mark === 'right').length,
          total: of.length,
        });
    }

  const advice: string[] = [];
  if (misses.inverse >= 2 || (misses.inverse >= 1 && misses.inverse * 2 >= wrong))
    advice.push(
      `${misses.inverse} of your wrong picks ${misses.inverse === 1 ? 'was' : 'were'} the right code read backwards. A digit says where the shape in its place comes from, not where it goes: in 3142 the first shape out is the third one in.`,
    );
  if (misses.swap >= 2 && misses.swap * 2 >= wrong)
    advice.push(
      `${misses.swap} of your wrong picks were one swap from the right code: two places read the wrong way round. Check all four places before you pick; once three digits are right the fourth follows.`,
    );
  if (misses.order >= 2)
    advice.push(
      'Some wrong picks would have been right had the codes been applied last first. The codes apply from the input towards the output, in the order shown.',
    );
  if (wrong >= 3 && wrong * 3 >= right + wrong)
    advice.push(
      `Wrong picks cost you ${wrong} points. A blind guess among four loses half a point on average: skip an item you cannot work out, and guess only between the last two.`,
    );
  const firstPlace = byPlace.find((p) => p.label === 'Hidden code first');
  const lastPlace = byPlace.find((p) => p.label === 'Hidden code last');
  if (
    firstPlace &&
    lastPlace &&
    firstPlace.right / firstPlace.total < lastPlace.right / lastPlace.total - 0.2
  )
    advice.push(
      'A hidden code at the start cost you more than one at the end. Work backwards: take the output back through the codes after it, then read the hidden code off the input and that row.',
    );
  if (r.ended === 'time') {
    const pace = SHAPE_CODE_CLOCK_MS[m] / SHAPE_CODE_COUNT[m] / 1000;
    advice.push(
      `The clock ran out with ${SHAPE_CODE_COUNT[m] - items.length + 1} items to go. The run allows about ${Math.round(pace)} seconds an item${secondsEach !== null ? `; you took ${Math.round(secondsEach)}` : ''}. Rule candidates out a place at a time instead of working the whole code first.`,
    );
  }
  advice.push(
    m === 'chained'
      ? 'Find the rows on either side of the hidden code (apply the codes before it to the input, take the output back through those after it), then read the code off them as in a single item.'
      : 'Rule candidates out a place at a time: find the first shape out in the row in, and its place there is the first digit of the code. That alone usually leaves one or two.',
  );
  return {
    items,
    right,
    wrong,
    blank,
    score: shapeCodeScore(r),
    secondsEach,
    missed: items.filter((i) => i.mark !== 'right'),
    misses,
    byPlace,
    advice,
  };
}
