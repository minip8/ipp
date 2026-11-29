/**
 * Arithmetic sprint, in the browser: the questions of a run (from its seed), the four options of
 * each in the choice modes, marking, the run as a pure reducer, and what the review says.
 *
 * The questions are the mental math drill's (its generator and exact rationals, read-only): one
 * `DrillDeck` per category and level, drawn from in an order chosen here so that no kind runs
 * long and about one question in four is at the drill's hard level. Two forms the drill has no
 * generator for are made here: "missing operand" (`66 × ? = 138.6`) and simplifying a fraction.
 * Wrong options are the mistakes people make (a decimal point shifted, a digit off by one, a
 * carry dropped, a percentage taken of the wrong base, a fraction upside down), never a value
 * equal to the answer, all distinct, in the answer's own form.
 */
import {
  ARITHMETIC_SPRINT_ANSWER_MAX,
  ARITHMETIC_SPRINT_KINDS,
  ARITHMETIC_SPRINT_TEXT_MAX,
  type ArithmeticSprintKind,
  type ArithmeticSprintKindCount,
  type ArithmeticSprintMissed,
  type ArithmeticSprintResult,
  arithmeticSprintMode,
  arithmeticSprintScore,
  arithmeticSprintTotals,
  type DrillCategory,
  type DrillLevel,
} from '@ipp/contracts';
import {
  add,
  answerDisplay,
  DrillDeck,
  type DrillQuestion,
  dec,
  decimalPlaces,
  decimalText,
  displayFraction,
  displayNumber,
  div,
  fractionText,
  isInteger,
  markAnswer,
  mul,
  type QuestionKind,
  type Rational,
  rat,
  ratCmp,
  ratEq,
  spokenQuestion,
  sub,
  type Verdict,
} from '@/features/drill/logic';
import { COUNTDOWN_MS, countdownDigit } from '../shell/logic';
import { Rng, shuffled } from '../shell/rng';

// ---------------------------------------------------------------- questions

/** How an answer and its options are written. */
export type Show = 'number' | 'fraction' | 'percent';

/** What the question asks, beyond the drill's own kinds. */
export type SprintOp =
  | QuestionKind
  | 'simplify'
  | 'missing-mul'
  | 'missing-div'
  | 'missing-add'
  | 'missing-sub';

export interface SprintOption {
  value: Rational;
  /** As shown on the button: `1,386`, `7/12`, `12.5%`. */
  label: string;
  /** As one would type it, for the marking: `1386`, `7/12`, `12.5%`. */
  typed: string;
}

export interface SprintQuestion {
  index: number;
  kind: ArithmeticSprintKind;
  op: SprintOp;
  /**
   * The drill's question, or one built here in its shape: what `markAnswer` reads. Its `text`
   * and `ask` are the question's.
   */
  drill: DrillQuestion;
  /**
   * The numbers the question is made of, for the wrong options: the drill's operands, or for a
   * missing operand [the known operand, the result] and for a simplification [the fraction].
   */
  parts: Rational[];
  /** A missing operand: whether the gap is the first operand (`? × 4 = 92`). */
  gapFirst: boolean;
  hard: boolean;
  show: Show;
  /** The answer as the mark line and the review show it. */
  answerLabel: string;
  /** Four options with the right one at `correct` (choice modes); empty when typed. */
  options: SprintOption[];
  correct: number;
}

export const KIND_LABEL: Record<ArithmeticSprintKind, string> = {
  'add-subtract': 'Addition and subtraction',
  multiply: 'Multiplication',
  divide: 'Division',
  fractions: 'Fractions',
  percentages: 'Percentages',
  missing: 'Missing numbers',
};

/** Share of a run's questions at the drill's hard level; the rest are standard. */
export const HARD_SHARE = 0.25;
/** About one question in eight is a missing operand; the others share the rest evenly. */
export const KIND_WEIGHTS: readonly (readonly [ArithmeticSprintKind, number])[] = [
  ['add-subtract', 7],
  ['multiply', 7],
  ['divide', 7],
  ['fractions', 7],
  ['percentages', 7],
  ['missing', 5],
];
/** A kind is not asked more than this many times running. */
export const MAX_KIND_STREAK = 2;
/** Of the fraction questions, this share are simplifications (the drill has none). */
const SIMPLIFY_SHARE = 0.2;

const OP = { add: '+', sub: '−', mul: '×', div: '÷' } as const;
const ZERO = rat(0);
const ONE = rat(1);
const TEN = rat(10);
const HUNDRED = rat(100);
const unround = (n: number) => n % 10 !== 0;
const gcd = (a: bigint, b: bigint): bigint => {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) [x, y] = [y, x % y];
  return x;
};
const abs = (r: Rational) => (r.num < 0n ? rat(-r.num, r.den) : r);
const neg = (r: Rational) => rat(-r.num, r.den);

/** The text of a value in the form its question is answered in. */
export function labelOf(v: Rational, show: Show): string {
  if (show === 'percent') return `${displayNumber(v)}%`;
  if (show === 'fraction') return displayFraction(v);
  return displayNumber(v);
}

/** The value as one would type it (no thousands separators, a plain minus). */
export function typedOf(v: Rational, show: Show): string {
  if (show === 'fraction' || decimalPlaces(v) === null) return fractionText(v);
  return show === 'percent' ? `${decimalText(v)}%` : decimalText(v);
}

function showOf(q: DrillQuestion): Show {
  if (q.form === 'percent') return 'percent';
  if (q.form === 'fraction') return 'fraction';
  if (q.form === 'decimal') return 'number';
  return q.category === 'fractions' ? 'fraction' : 'number';
}

/** A question in the drill's shape, for the forms made here. */
function drillShaped(
  category: DrillCategory,
  kind: QuestionKind,
  text: string,
  ask: string | null,
  operands: Rational[],
  answer: Rational,
  form: DrillQuestion['form'],
): DrillQuestion {
  return {
    index: 0,
    category,
    kind,
    text,
    ask,
    operands,
    answer,
    form,
    tolerance: null,
    inputMode: form === 'fraction' || answer.num < 0n ? 'text' : 'decimal',
    answerText: typedOf(answer, form === 'fraction' ? 'fraction' : 'number'),
    key: `${kind}:${text}`,
  };
}

interface Made {
  op: SprintOp;
  drill: DrillQuestion;
  parts: Rational[];
  gapFirst: boolean;
}

/** `a × ? = c` and its kin: the answer is the operand left out. Always positive and exact. */
function makeMissing(rng: Rng, hard: boolean): Made {
  const shape = rng.weighted([
    ['mul', 4],
    ['div', 3],
    ['add', 2],
    ['sub', 2],
  ] as const);
  const gapFirst = rng.chance(0.5);
  let known: Rational;
  let answer: Rational;
  let result: Rational;
  let text: string;
  let category: DrillCategory;
  if (shape === 'mul') {
    category = 'multiply';
    known = rat(rng.intWhere(12, hard ? 199 : 99, unround));
    answer = rng.chance(hard ? 0.7 : 0.5)
      ? dec(rng.intWhere(11, hard ? 199 : 99, unround), hard && rng.chance(0.4) ? 2 : 1)
      : rat(rng.int(3, hard ? 29 : 19));
    result = mul(known, answer);
    text = gapFirst
      ? `? ${OP.mul} ${displayNumber(known)} = ${displayNumber(result)}`
      : `${displayNumber(known)} ${OP.mul} ? = ${displayNumber(result)}`;
  } else if (shape === 'div') {
    category = 'divide';
    const divisor = rng.chance(0.7)
      ? rat(rng.intWhere(3, hard ? 19 : 12, (n) => n !== 10))
      : dec(rng.int(2, 9), 1);
    const quotient = hard
      ? dec(rng.intWhere(101, 999, unround), 1)
      : rat(rng.intWhere(11, 99, unround));
    const dividend = mul(quotient, divisor);
    if (gapFirst) {
      // ? ÷ 7 = 23
      known = divisor;
      answer = dividend;
      result = quotient;
      text = `? ${OP.div} ${displayNumber(divisor)} = ${displayNumber(quotient)}`;
    } else {
      // 161 ÷ ? = 23
      known = dividend;
      answer = divisor;
      result = quotient;
      text = `${displayNumber(dividend)} ${OP.div} ? = ${displayNumber(quotient)}`;
    }
  } else if (shape === 'add') {
    category = 'add-subtract';
    const dp = hard ? 2 : rng.chance(0.3) ? 1 : 0;
    const scale = 10 ** dp;
    known = dec(rng.intWhere(100, 999 * scale, unround), dp);
    answer = dec(rng.intWhere(11, 99 * scale, unround), dp);
    result = add(known, answer);
    text = gapFirst
      ? `? + ${displayNumber(known)} = ${displayNumber(result)}`
      : `${displayNumber(known)} + ? = ${displayNumber(result)}`;
  } else {
    category = 'add-subtract';
    const dp = hard ? 1 : 0;
    const a = rng.intWhere(hard ? 1001 : 101, hard ? 9999 : 999, unround);
    const x = rng.intWhere(11, a - 11, (n) => unround(n) && unround(a - n));
    if (gapFirst) {
      // ? − 47 = 312
      known = dec(x, dp);
      result = dec(a - x, dp);
      answer = dec(a, dp);
      text = `? ${OP.sub} ${displayNumber(known)} = ${displayNumber(result)}`;
    } else {
      // 359 − ? = 312
      known = dec(a, dp);
      result = dec(a - x, dp);
      answer = dec(x, dp);
      text = `${displayNumber(known)} ${OP.sub} ? = ${displayNumber(result)}`;
    }
  }
  const op = `missing-${shape}` as const;
  const kind: QuestionKind = shape;
  return {
    op,
    drill: drillShaped(category, kind, text, null, [known, result], answer, 'any'),
    parts: [known, result],
    gapFirst,
  };
}

/** `42/56` in lowest terms: a reduced fraction scaled up by a common factor. */
function makeSimplify(rng: Rng, hard: boolean): Made {
  const d = rng.int(3, hard ? 19 : 12);
  const n = rng.intWhere(1, d - 1, (k) => gcd(BigInt(k), BigInt(d)) === 1n);
  const k = rng.int(hard ? 4 : 2, hard ? 13 : 9);
  const shown = { num: BigInt(n * k), den: BigInt(d * k) };
  const answer = rat(n, d);
  const text = `${shown.num}/${shown.den}`;
  return {
    op: 'simplify',
    drill: drillShaped(
      'fractions',
      'dec-to-frac',
      text,
      'In lowest terms',
      [answer],
      answer,
      'fraction',
    ),
    parts: [rat(shown.num), rat(shown.den)],
    gapFirst: false,
  };
}

// ---- wrong options

const shiftUp = (v: Rational) => mul(v, TEN);
const shiftDown = (v: Rational) => div(v, TEN);

/** The unit of the answer's last decimal place (1 for a whole number). */
function unitOf(v: Rational): Rational {
  const k = decimalPlaces(v) ?? 0;
  return rat(1, 10n ** BigInt(k));
}

/** The answer with one digit one higher or lower, at each place it has. */
function digitNudges(v: Rational): Rational[] {
  const unit = unitOf(v);
  const out: Rational[] = [];
  let step = unit;
  for (let i = 0; i < 6 && ratCmp(step, abs(v)) <= 0; i++) {
    out.push(add(v, step), sub(v, step));
    step = mul(step, TEN);
  }
  if (out.length === 0) out.push(add(v, unit), sub(v, unit));
  return out;
}

/** Two neighbouring digits of the answer swapped (`0.875` → `0.785`). */
function transpositions(v: Rational): Rational[] {
  const k = decimalPlaces(v);
  if (k === null) return [];
  const scaled = (abs(v).num * 10n ** BigInt(k)) / abs(v).den;
  const digits = scaled.toString();
  const out: Rational[] = [];
  for (let i = 0; i + 1 < digits.length; i++) {
    if (digits[i] === digits[i + 1]) continue;
    const swapped = `${digits.slice(0, i)}${digits[i + 1]}${digits[i]}${digits.slice(i + 2)}`;
    if (swapped.startsWith('0') && swapped.length > k + 1) continue;
    const r = rat(BigInt(swapped), 10n ** BigInt(k));
    out.push(v.num < 0n ? neg(r) : r);
  }
  return out;
}

/** Two non-negative terminating values as integers over a common power of ten. */
function scaledPair(a: Rational, b: Rational): [bigint, bigint, number] | null {
  const ka = decimalPlaces(a);
  const kb = decimalPlaces(b);
  if (ka === null || kb === null || a.num < 0n || b.num < 0n) return null;
  const k = Math.max(ka, kb);
  const s = 10n ** BigInt(k);
  return [(a.num * s) / a.den, (b.num * s) / b.den, k];
}

const digitsOf = (n: bigint) => n.toString().split('').reverse().map(Number);

/** a + b with every carry dropped (the leading place written whole: 881 + 238 → 1019). */
function addNoCarry(a: Rational, b: Rational): Rational | null {
  const p = scaledPair(a, b);
  if (!p) return null;
  const [x, y, k] = p;
  const dx = digitsOf(x);
  const dy = digitsOf(y);
  const top = Math.max(dx.length, dy.length) - 1;
  let out = 0n;
  for (let i = top; i >= 0; i--) {
    const d = (dx[i] ?? 0) + (dy[i] ?? 0);
    out = i === top ? BigInt(d) : out * 10n + BigInt(d % 10);
  }
  return rat(out, 10n ** BigInt(k));
}

/** |a − b| taking each smaller digit from the larger, never borrowing. */
function subNoBorrow(a: Rational, b: Rational): Rational | null {
  const p = scaledPair(abs(a), abs(b));
  if (!p || a.num < 0n || b.num < 0n) return null;
  const [x, y, k] = p;
  const dx = digitsOf(x);
  const dy = digitsOf(y);
  let out = 0n;
  for (let i = Math.max(dx.length, dy.length) - 1; i >= 0; i--)
    out = out * 10n + BigInt(Math.abs((dx[i] ?? 0) - (dy[i] ?? 0)));
  const r = rat(out, 10n ** BigInt(k));
  return ratCmp(a, b) < 0 ? neg(r) : r;
}

/** A whole number times a single digit with the carries dropped (47 × 8 → 326). */
function mulNoCarry(a: Rational, b: Rational): Rational | null {
  const [big, small] = ratCmp(abs(a), abs(b)) >= 0 ? [a, b] : [b, a];
  if (!isInteger(big) || !isInteger(small) || big.num < 10n || small.num < 2n || small.num > 9n)
    return null;
  const d = Number(small.num);
  const ds = digitsOf(big.num);
  let out = 0n;
  for (let i = ds.length - 1; i >= 0; i--) {
    const p = (ds[i] ?? 0) * d;
    out = i === ds.length - 1 ? BigInt(p) : out * 10n + BigInt(p % 10);
  }
  return rat(out);
}

/** Fractions near one: the numerator or the denominator one off, or upside down. */
function nearFractions(v: Rational): Rational[] {
  const out: Rational[] = [];
  const { num, den } = v;
  out.push(rat(num + 1n, den), rat(num - 1n, den));
  if (den > 2n) out.push(rat(num, den - 1n));
  out.push(rat(num, den + 1n));
  if (num !== 0n) out.push(rat(den, num));
  return out;
}

function mistakes(q: Made, answer: Rational): Rational[] {
  const [x = ZERO, y = ZERO] = q.parts;
  const out: (Rational | null)[] = [];
  const pct = (p: Rational) => div(p, HUNDRED);
  switch (q.op) {
    case 'add':
      out.push(addNoCarry(x, y), sub(x, y));
      // A sign slip only where there is a sign to slip.
      if (x.num < 0n || y.num < 0n) out.push(neg(answer), sub(y, x));
      break;
    case 'sub':
      out.push(subNoBorrow(x, y), add(x, y), neg(answer));
      break;
    case 'mul':
      out.push(mulNoCarry(x, y));
      // A row of the times table off by one: 47 × 8 read as 47 × 7 or 47 × 9.
      if (isInteger(y) && abs(y).num < 20n) out.push(add(answer, x), sub(answer, x));
      if (isInteger(x) && abs(x).num < 20n) out.push(add(answer, y), sub(answer, y));
      if (!isInteger(x) || !isInteger(y)) out.push(shiftUp(answer), shiftDown(answer));
      break;
    case 'div':
      out.push(shiftUp(answer), shiftDown(answer), add(answer, ONE), sub(answer, ONE));
      break;
    case 'frac-add':
      out.push(rat(x.num + y.num, x.den + y.den), rat(x.num + y.num, x.den * y.den), sub(x, y));
      break;
    case 'frac-sub':
      if (x.den !== y.den) out.push(rat(x.num - y.num, x.den - y.den));
      out.push(rat(x.num - y.num, x.den * y.den), add(x, y));
      break;
    case 'frac-mul':
      out.push(div(x, y), rat(x.num * y.num, x.den + y.den), add(x, y));
      break;
    case 'frac-div':
      // Multiplied without inverting, or inverted the wrong fraction.
      out.push(mul(x, y), div(ONE, answer));
      break;
    case 'frac-to-dec':
      out.push(shiftUp(answer), shiftDown(answer), ...transpositions(answer));
      if (x.num !== 0n) {
        const flipped = rat(x.den, x.num);
        out.push(flipped);
      }
      break;
    case 'dec-to-frac':
      out.push(shiftUp(answer), shiftDown(answer));
      break;
    case 'simplify':
      // Divided the top and the bottom by different factors, or upside down.
      out.push(div(ONE, answer));
      for (const f of [2n, 3n, 5n]) {
        if (x.num % f === 0n) out.push(rat(x.num / f, y.num / gcd(x.num, y.num)));
        if (y.num % f === 0n) out.push(rat(x.num / gcd(x.num, y.num), y.num / f));
      }
      break;
    case 'pct-of':
      // x% of y: 10× out, the complement, a percentage point off.
      out.push(
        shiftUp(answer),
        shiftDown(answer),
        mul(pct(sub(HUNDRED, x)), y),
        add(answer, pct(y)),
        sub(answer, pct(y)),
      );
      break;
    case 'pct-rise':
    case 'pct-fall': {
      // From x to y: the change measured against the new value instead of the old.
      const change = abs(sub(y, x));
      out.push(mul(div(change, y), HUNDRED), add(answer, ONE), sub(answer, ONE), shiftDown(answer));
      break;
    }
    case 'pct-before-rise':
      // After a rise of x% it is y: taking x% off y instead of dividing.
      out.push(mul(y, sub(ONE, pct(x))), sub(y, x), mul(y, add(ONE, pct(x))));
      break;
    case 'pct-before-fall':
      out.push(mul(y, add(ONE, pct(x))), add(y, x), mul(y, sub(ONE, pct(x))));
      break;
    case 'missing-mul':
    case 'missing-div':
      // The point in the wrong place, or the inverse done the wrong way round.
      out.push(shiftUp(answer), shiftDown(answer));
      if (q.op === 'missing-mul') out.push(sub(y, x));
      else out.push(q.gapFirst ? div(y, x) : mul(x, y));
      out.push(add(answer, ONE), sub(answer, ONE));
      break;
    case 'missing-add':
      out.push(add(x, y), subNoBorrow(y, x));
      break;
    case 'missing-sub':
      out.push(
        q.gapFirst ? sub(x, y) : add(x, y),
        q.gapFirst ? subNoBorrow(y, x) : subNoBorrow(x, y),
      );
      break;
    default:
      break;
  }
  return out.filter((r): r is Rational => r !== null);
}

/** Whether `v` can stand as a wrong option to `answer` shown as `show`. */
function plausible(v: Rational, answer: Rational, show: Show): boolean {
  if (ratEq(v, answer)) return false;
  if (v.num === 0n) return false;
  // Same sign as the answer, unless the sign is the mistake (then the magnitude matches).
  if (v.num < 0n !== answer.num < 0n && !ratEq(abs(v), abs(answer))) return false;
  const ratio = Math.abs(Number(v.num) / Number(v.den) / (Number(answer.num) / Number(answer.den)));
  if (!(ratio >= 0.01 && ratio <= 100)) return false;
  if (show === 'fraction') {
    if (v.den > 400n || abs(v).num > 2000n) return false;
    // Among fractions a whole number gives itself away, and the reverse.
    return isInteger(v) === isInteger(answer);
  }
  const k = decimalPlaces(v);
  const ka = decimalPlaces(answer) ?? 0;
  return k !== null && k <= Math.max(ka + 1, 1) && k <= 4;
}

/** Three wrong options and the right one, shuffled; the index of the right one. */
export function optionsFor(
  q: Made,
  answer: Rational,
  show: Show,
  rng: Rng,
): { options: SprintOption[]; correct: number } {
  const picked: Rational[] = [];
  const take = (pool: Rational[]) => {
    for (const v of pool) {
      if (picked.length === 3) return;
      if (plausible(v, answer, show) && !picked.some((p) => ratEq(p, v))) picked.push(v);
    }
  };
  take(shuffled(mistakes(q, answer), rng));
  // Fill with a digit off by one, two digits swapped, or (fractions) a near fraction.
  if (show === 'fraction') take(shuffled(nearFractions(answer), rng));
  take(shuffled([...digitNudges(answer), ...transpositions(answer)], rng));
  // Rare: the answer has too few digits for three of those (a fraction like 1/2).
  const unit = show === 'fraction' ? rat(1, answer.den) : unitOf(answer);
  for (let k = 2n; picked.length < 3; k++)
    take(shuffled([add(answer, mul(unit, rat(k))), sub(answer, mul(unit, rat(k)))], rng));
  const values = shuffled([answer, ...picked], rng);
  return {
    options: values.map((v) => ({ value: v, label: labelOf(v, show), typed: typedOf(v, show) })),
    correct: values.findIndex((v) => ratEq(v, answer)),
  };
}

// ---- the deck

const CATEGORY: Record<Exclude<ArithmeticSprintKind, 'missing'>, DrillCategory> = {
  'add-subtract': 'add-subtract',
  multiply: 'multiply',
  divide: 'divide',
  fractions: 'fractions',
  percentages: 'percentages',
};

const subSeed = (seed: number, n: number) => (seed ^ Math.imul(n + 1, 0x9e3779b1)) >>> 0;

/**
 * The questions of a run: a function of the mode and the seed alone. The choice modes get their
 * options here too, so a run is the same run however it is played.
 */
export function buildQuestions(mode: string, seed: number): SprintQuestion[] {
  const m = arithmeticSprintMode(mode);
  const rng = new Rng(seed);
  const decks = new Map<string, { deck: DrillDeck; next: number }>();
  const draw = (category: DrillCategory, level: DrillLevel): DrillQuestion => {
    const key = `${category}:${level}`;
    let d = decks.get(key);
    if (!d) {
      d = { deck: new DrillDeck(subSeed(seed, decks.size), level, [category]), next: 0 };
      decks.set(key, d);
    }
    return d.deck.at(d.next++);
  };
  const out: SprintQuestion[] = [];
  const seen = new Set<string>();
  for (let index = 0; index < m.questions; index++) {
    const prev = out.slice(-MAX_KIND_STREAK).map((q) => q.kind);
    const streak =
      prev.length === MAX_KIND_STREAK && prev.every((k) => k === prev[0]) ? prev[0] : null;
    const kind = rng.weighted(KIND_WEIGHTS.filter(([k]) => k !== streak));
    const hard = rng.chance(HARD_SHARE);
    let made: Made;
    for (let attempt = 0; ; attempt++) {
      if (kind === 'missing') made = makeMissing(rng, hard);
      else if (kind === 'fractions' && rng.chance(SIMPLIFY_SHARE)) made = makeSimplify(rng, hard);
      else {
        const drill = draw(CATEGORY[kind], hard ? 'hard' : 'standard');
        made = { op: drill.kind, drill, parts: drill.operands, gapFirst: false };
      }
      // The drill's own decks never repeat; the forms made here might.
      if (!seen.has(made.drill.text) || attempt >= 20) break;
    }
    seen.add(made.drill.text);
    const drill = { ...made.drill, index };
    const show = showOf(drill);
    const choice = m.typed
      ? { options: [], correct: -1 }
      : optionsFor(made, drill.answer, show, rng);
    out.push({
      index,
      kind,
      op: made.op,
      drill,
      parts: made.parts,
      gapFirst: made.gapFirst,
      hard,
      show,
      answerLabel: m.typed ? answerDisplay(drill) : labelOf(drill.answer, show),
      options: choice.options,
      correct: choice.correct,
    });
  }
  return out;
}

// ---------------------------------------------------------------- marking

const LOWEST_TERMS = 'In lowest terms, like 3/4';

/**
 * The drill's marking, and for a simplification a fraction in lowest terms: `42/56` itself is
 * the question, not an answer, and is refused like any answer of the wrong kind.
 */
export function markSprint(q: SprintQuestion, typed: string): Verdict {
  if (q.op === 'simplify') {
    const m = /^\s*[-−]?\s*(\d+)\s*\/\s*(\d+)\s*$/.exec(typed);
    if (m && gcd(BigInt(m[1] ?? '0'), BigInt(m[2] ?? '1')) > 1n)
      return { outcome: 'invalid', note: LOWEST_TERMS };
  }
  return markAnswer(q.drill, typed);
}

/** The question with what it asks, in one line: `As a decimal: 3/8`. */
export const questionLine = (q: SprintQuestion) =>
  q.drill.ask ? `${q.drill.ask}: ${q.drill.text}` : q.drill.text;

/** The question worked: `66 × 2.1 = 138.6`, `47 + 38 = 85`. */
export function workedLine(q: SprintQuestion): string {
  if (q.op.startsWith('missing-')) return q.drill.text.replace('?', q.answerLabel);
  return `${q.drill.text} = ${q.answerLabel}`;
}

export const spokenSprint = (q: SprintQuestion) =>
  spokenQuestion(q.drill).replace(/\?/g, 'what').replace(/ = /g, ' equals ');

// ---------------------------------------------------------------- the run

export type Outcome = 'right' | 'wrong' | 'skipped';

export interface SprintAnswer {
  index: number;
  outcome: Outcome;
  /** The option picked or the text typed; null for a skip. */
  given: string | null;
  /** Time on the question, ms. */
  ms: number;
}

export interface RunState {
  mode: string;
  seed: number;
  questions: SprintQuestion[];
  clockMs: number;
  typed: boolean;
  phase: 'countdown' | 'running' | 'over';
  /** When the countdown began. */
  phaseAt: number;
  /** The countdown's digit. */
  frame: number;
  /** When the first question was shown (the end of the countdown). */
  startedAt: number | null;
  shownAt: number;
  /** The whole seconds the clock shows; a tick that leaves them returns the same state. */
  seconds: number;
  index: number;
  draft: string;
  /** Why the last Enter was not taken; `count` grows so the field shakes again each time. */
  invalid: { note: string; count: number } | null;
  answers: SprintAnswer[];
  endedBy: 'done' | 'time' | 'stop' | null;
  playedMs: number;
}

export type RunAction =
  | { type: 'tick'; now: number }
  | { type: 'choose'; option: number; now: number }
  | { type: 'edit'; text: string }
  | { type: 'submit'; now: number }
  | { type: 'skip'; now: number }
  | { type: 'stop'; now: number };

/** What the typed field holds at most (the result keeps no more of it). */
export const DRAFT_MAX = ARITHMETIC_SPRINT_ANSWER_MAX;

export function initRun(mode: string, seed: number, now: number): RunState {
  const m = arithmeticSprintMode(mode);
  return {
    mode,
    seed,
    questions: buildQuestions(mode, seed),
    clockMs: m.clockMs,
    typed: m.typed,
    phase: 'countdown',
    phaseAt: now,
    frame: 3,
    startedAt: null,
    shownAt: now,
    seconds: m.clockMs / 1000,
    index: 0,
    draft: '',
    invalid: null,
    answers: [],
    endedBy: null,
    playedMs: 0,
  };
}

export const currentQuestion = (s: RunState): SprintQuestion | null =>
  s.phase === 'running' ? (s.questions[s.index] ?? null) : null;

export const remainingMs = (s: RunState, now: number) =>
  s.startedAt === null ? s.clockMs : Math.max(0, s.startedAt + s.clockMs - now);

const over = (s: RunState, endedBy: 'done' | 'time' | 'stop', playedMs: number): RunState => ({
  ...s,
  phase: 'over',
  endedBy,
  playedMs: Math.min(s.clockMs, Math.max(0, Math.round(playedMs))),
  draft: '',
  invalid: null,
});

/** The clock at `now`: the countdown's end starts the run, the deadline ends it. */
function clock(s: RunState, now: number): RunState {
  if (s.phase === 'countdown' && now - s.phaseAt >= COUNTDOWN_MS) {
    const at = s.phaseAt + COUNTDOWN_MS;
    s = { ...s, phase: 'running', startedAt: at, shownAt: at };
  }
  if (s.phase === 'running' && s.startedAt !== null && now >= s.startedAt + s.clockMs)
    return over(s, 'time', s.clockMs);
  return s;
}

function advance(s: RunState, outcome: Outcome, given: string | null, now: number): RunState {
  const answers = [
    ...s.answers,
    { index: s.index, outcome, given, ms: Math.max(0, Math.round(now - s.shownAt)) },
  ];
  const next: RunState = {
    ...s,
    answers,
    index: s.index + 1,
    shownAt: now,
    draft: '',
    invalid: null,
  };
  return next.index >= s.questions.length ? over(next, 'done', now - (s.startedAt ?? now)) : next;
}

export function runReducer(s: RunState, a: RunAction): RunState {
  if (s.phase === 'over') return s;
  if (a.type === 'edit') {
    if (s.phase !== 'running' || !s.typed) return s;
    return { ...s, draft: a.text.slice(0, DRAFT_MAX), invalid: null };
  }
  const t = clock(s, a.now);
  if (t.phase === 'over') return t;
  if (t.phase === 'countdown') {
    if (a.type === 'stop') return over(t, 'stop', 0);
    const digit = countdownDigit(a.now - t.phaseAt) ?? 1;
    return digit === t.frame ? t : { ...t, frame: digit };
  }
  const q = t.questions[t.index];
  if (!q) return t;
  switch (a.type) {
    case 'tick': {
      const seconds = Math.ceil(remainingMs(t, a.now) / 1000);
      return seconds === t.seconds && t === s ? s : { ...t, seconds };
    }
    case 'stop':
      return over(t, 'stop', a.now - (t.startedAt ?? a.now));
    case 'skip':
      return advance(t, 'skipped', null, a.now);
    case 'choose': {
      const opt = q.options[a.option];
      if (t.typed || !opt) return t;
      const v = markSprint(q, opt.typed);
      return advance(t, v.outcome === 'right' ? 'right' : 'wrong', opt.label, a.now);
    }
    case 'submit': {
      if (!t.typed) return t;
      const v = markSprint(q, t.draft);
      if (v.outcome === 'empty') return t;
      if (v.outcome === 'invalid')
        return { ...t, invalid: { note: v.note, count: (t.invalid?.count ?? 0) + 1 } };
      return advance(t, v.outcome, t.draft.trim().slice(0, DRAFT_MAX), a.now);
    }
  }
}

export const runCounts = (s: Pick<RunState, 'answers'>) => ({
  right: s.answers.filter((x) => x.outcome === 'right').length,
  wrong: s.answers.filter((x) => x.outcome === 'wrong').length,
  skipped: s.answers.filter((x) => x.outcome === 'skipped').length,
});

/** The score the screen shows: the contract's, of the answers so far. */
export const runScore = (s: Pick<RunState, 'answers'>) => arithmeticSprintScore(runCounts(s));

const clip = (text: string, max: number) =>
  text.length <= max ? text : `${text.slice(0, max - 1)}…`;

/** What the run reports: null when it ended before a question was answered or skipped. */
export function resultOf(s: RunState): ArithmeticSprintResult | null {
  if (s.answers.length === 0 || s.endedBy === null) return null;
  const byKind: ArithmeticSprintKindCount[] = [];
  for (const kind of ARITHMETIC_SPRINT_KINDS) {
    const xs = s.answers.filter((x) => s.questions[x.index]?.kind === kind);
    if (xs.length === 0) continue;
    const c = runCounts({ answers: xs });
    byKind.push({
      kind,
      ...c,
      ms: Math.min(
        3_600_000,
        xs.reduce((t, x) => t + x.ms, 0),
      ),
    });
  }
  const missed: ArithmeticSprintMissed[] = [];
  for (const x of s.answers) {
    const q = s.questions[x.index];
    if (x.outcome === 'right' || !q) continue;
    missed.push({
      kind: q.kind,
      text: clip(questionLine(q), ARITHMETIC_SPRINT_TEXT_MAX),
      answer: clip(q.answerLabel, ARITHMETIC_SPRINT_ANSWER_MAX),
      given: x.given ? clip(x.given, ARITHMETIC_SPRINT_ANSWER_MAX) : null,
    });
  }
  return { byKind, missed, endedBy: s.endedBy, playedMs: s.playedMs };
}

// ---------------------------------------------------------------- the review

const KIND_TIP: Record<ArithmeticSprintKind, string> = {
  'add-subtract':
    'For sums and differences, line up the decimal points first, then work from the left, carrying as you go.',
  multiply:
    'Split the larger factor (47 × 8 is 40 × 8 plus 7 × 8), and with decimals multiply the digits, then place the point by size.',
  divide:
    'Clear the decimal from the divisor first (4.2 ÷ 0.6 is 42 ÷ 6), then check the answer is the size you expect.',
  fractions:
    'Add fractions over a common denominator, invert the second one to divide, and cancel before you multiply.',
  percentages:
    'A rise or a fall is measured from the old value, and undoing a 25% rise means dividing by 1.25, not taking 25% off.',
  missing:
    'Turn a missing number into the inverse question: 66 × ? = 138.6 is 138.6 ÷ 66, and 359 − ? = 312 is 359 − 312.',
};

export interface KindReview extends ArithmeticSprintKindCount {
  total: number;
  /** Mean seconds a question. */
  meanSec: number;
  /** right / (right + wrong); null when none was answered. */
  accuracy: number | null;
}

export interface SprintReview {
  right: number;
  wrong: number;
  skipped: number;
  score: number;
  questions: number;
  /** Questions answered or skipped. */
  reached: number;
  /** Seconds a question reached; null before any. */
  paceSec: number | null;
  /** The pace that finishes the test on the clock. */
  targetSec: number;
  byKind: KindReview[];
  /** How the score compares with the test's length. */
  standing: string;
  advice: string[];
}

const secs = (x: number) => `${x.toFixed(1)} s`;

export function reviewOf(r: ArithmeticSprintResult, mode: string): SprintReview {
  const m = arithmeticSprintMode(mode);
  const t = arithmeticSprintTotals(r);
  const score = arithmeticSprintScore(t);
  const byKind: KindReview[] = r.byKind.map((k) => {
    const total = k.right + k.wrong + k.skipped;
    return {
      ...k,
      total,
      meanSec: k.ms / 1000 / total,
      accuracy: k.right + k.wrong > 0 ? k.right / (k.right + k.wrong) : null,
    };
  });
  const paceSec = t.total > 0 ? r.playedMs / 1000 / t.total : null;
  const targetSec = m.clockMs / 1000 / m.questions;
  const left = m.questions - t.total;

  const standing =
    mode === 'choice-80'
      ? `${score} of 80: candidates commonly report needing the mid-50s or better on tests of this kind.`
      : `${score} of ${m.questions}. A good practice target is two thirds of the length (${Math.round((m.questions * 2) / 3)}) with only a few wrong.`;

  const advice: string[] = [];
  const answered = t.right + t.wrong;
  if (t.wrong >= 3 && t.wrong / Math.max(1, answered) > 0.15)
    advice.push(
      `${t.wrong} wrong answers took ${t.wrong} points off, as many as ${t.wrong} right ones earn. When a question is not clear within a few seconds, skip it: a skip costs nothing.`,
    );
  const timed = byKind.filter((k) => k.total >= 2).sort((a, b) => b.meanSec - a.meanSec);
  const slowest = timed.length > 1 ? timed[0] : undefined;
  if (r.endedBy === 'time' && left > 0) {
    advice.push(
      `The clock ran out with ${left} of ${m.questions} questions left: finishing takes ${secs(targetSec)} a question, and you averaged ${secs(paceSec ?? 0)}.${slowest ? ` ${KIND_LABEL[slowest.kind]} took longest, ${secs(slowest.meanSec)} each.` : ''}`,
    );
  }
  const weak = byKind
    .filter((k) => k.accuracy !== null && k.right + k.wrong >= 3 && k.accuracy < 0.75)
    .sort((a, b) => (a.accuracy ?? 0) - (b.accuracy ?? 0))[0];
  if (weak) advice.push(`${KIND_LABEL[weak.kind]} went wrong most often. ${KIND_TIP[weak.kind]}`);
  else if (slowest && r.endedBy === 'time') advice.push(KIND_TIP[slowest.kind]);
  if (t.total > 0 && t.skipped / t.total > 0.25) {
    const most = [...byKind].sort((a, b) => b.skipped - a.skipped)[0];
    advice.push(
      `You skipped ${t.skipped} of ${t.total}. A skip is cheaper than a wrong answer, but it earns nothing${most ? `: practise ${KIND_LABEL[most.kind].toLowerCase()}, which you skipped most` : ''}.`,
    );
  }
  if (advice.length === 0) {
    if (r.endedBy === 'done')
      advice.push(
        m.typed
          ? 'Every question reached with few mistakes. Hold that accuracy and aim to finish with time to spare.'
          : 'Every question reached with few mistakes. Try the typed mode, where there are no options to check against.',
      );
    else if (r.endedBy === 'stop')
      advice.push('Stopped early: a full run against the clock shows where the time goes.');
    else
      advice.push(
        'Few mistakes: the next step is pace. Answer the quick questions at once and skip the slow ones.',
      );
  }
  return {
    ...t,
    score,
    questions: m.questions,
    reached: t.total,
    paceSec,
    targetSec,
    byKind,
    standing,
    advice,
  };
}
