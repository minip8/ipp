import {
  ORDER_BOOK_FEEDBACK_MS,
  ORDER_BOOK_MAX_QTY,
  ORDER_BOOK_PENALTY_MS,
  ORDER_BOOK_PRODUCTS,
  type OrderBookInstrument,
  type OrderBookPuzzle,
  type OrderBookResult,
  orderBookCorrect,
  orderBookEachFlat,
  orderBookFindArbitrage,
  orderBookPositionOf,
  orderBookRules,
  orderBookScore,
  orderBookWrong,
} from '@ipp/contracts';
import { COUNTDOWN_MS, countdownDigit, PRACTICE_ITEMS, practiceSeed } from '../shell/logic';
import { Rng } from '../shell/rng';

export const FEEDBACK_MS = ORDER_BOOK_FEEDBACK_MS;
export const PENALTY_MS = ORDER_BOOK_PENALTY_MS;
export const MAX_QTY = ORDER_BOOK_MAX_QTY;

const NO_ARB_SHARE: Record<string, number> = { standard: 1 / 5, sprint: 1 / 6 };
export const SMALL_UNTIL = 4;
export const MULTIPLES_FROM = 7;

type Counts = [number, number, number];

const UNIT_BUNDLES: Counts[] = [
  [1, 1, 0],
  [0, 1, 1],
  [1, 0, 1],
  [1, 1, 1],
];
const MULTIPLE_BUNDLES: Counts[] = [
  [2, 1, 0],
  [1, 2, 0],
  [0, 2, 1],
  [0, 1, 2],
  [2, 0, 1],
  [1, 0, 2],
  [2, 1, 1],
  [1, 1, 2],
];

export interface Puzzle {
  instruments: OrderBookInstrument[];
  products: number;
  arbitrage: boolean;
}

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
const sameCounts = (a: readonly number[], b: readonly number[]) => a.every((v, i) => v === b[i]);

function shapeOf(mode: string, index: number, rng: Rng): { products: number; bundles: Counts[] } {
  if (mode === 'sprint' || index < SMALL_UNTIL) return { products: 2, bundles: [[1, 1, 0]] };
  const late = index >= MULTIPLES_FROM;
  const first = late && rng.chance(0.7) ? rng.pick(MULTIPLE_BUNDLES) : rng.pick(UNIT_BUNDLES);
  if (!rng.chance(late ? 0.6 : 0.4)) return { products: 3, bundles: [first] };
  const pool = (late ? [...UNIT_BUNDLES, ...MULTIPLE_BUNDLES] : UNIT_BUNDLES).filter(
    (c) => !sameCounts(c, first),
  );
  return { products: 3, bundles: [first, rng.pick(pool)] };
}

interface Priced {
  instruments: OrderBookInstrument[];
  /** The mispriced instrument and the way it must be traded (+1 buy, -1 sell), for an arbitrage. */
  target: number;
  dir: number;
}

function price(
  rng: Rng,
  shape: { products: number; bundles: Counts[] },
  arbitrage: boolean,
  safe: boolean,
): Priced {
  const products: OrderBookInstrument[] = [];
  for (let p = 0; p < shape.products; p++) {
    const fair = rng.int(10, 90);
    const spread = rng.int(1, 4);
    const bid = fair - rng.int(0, spread);
    const counts: Counts = [0, 0, 0];
    counts[p] = 1;
    products.push({ counts, bid, ask: bid + spread });
  }
  const parts = (c: Counts, side: 'bid' | 'ask') =>
    c.reduce((s, n, p) => s + n * (products[p]?.[side] ?? 0), 0);
  const nb = shape.bundles.length;
  const mispriced = arbitrage ? rng.int(0, nb - 1) : -1;
  const tempting = arbitrage ? -1 : rng.int(0, nb - 1);
  let dir = 0;
  const bundles = shape.bundles.map((counts, j): OrderBookInstrument => {
    const pb = parts(counts, 'bid');
    const pa = parts(counts, 'ask');
    const spread = rng.int(1, 4);
    if (j === mispriced) {
      const profit = rng.int(1, 6);
      if (rng.chance(0.5)) {
        dir = 1;
        const ask = pb - profit;
        return { counts, bid: ask - spread, ask };
      }
      dir = -1;
      const bid = pa + profit;
      return { counts, bid, ask: bid + spread };
    }
    if (safe) return { counts, bid: pb - rng.int(0, 2), ask: pa + rng.int(0, 2) };
    if (j === tempting) {
      const margin = rng.pick([0, 0, 1, 1, 2]);
      if (rng.chance(0.5)) {
        const ask = pb + margin;
        return { counts, bid: ask - spread, ask };
      }
      const bid = pa - margin;
      return { counts, bid, ask: bid + spread };
    }
    const bid = rng.int(pb - 2, pa - 1);
    return { counts, bid, ask: Math.max(bid + spread, pb + 1) };
  });
  return {
    instruments: [...products, ...bundles],
    target: mispriced < 0 ? -1 : shape.products + mispriced,
    dir,
  };
}

export function profitablePositions(instruments: readonly OrderBookInstrument[]): number[][] {
  const out: number[][] = [];
  orderBookEachFlat(instruments, (q, cash) => {
    if (cash > 0) out.push(q);
  });
  return out;
}

function sound(p: Priced, arbitrage: boolean): boolean {
  const found = profitablePositions(p.instruments);
  if (!arbitrage) return found.length === 0;
  return found.length > 0 && found.every((q) => Math.sign(q[p.target] ?? 0) === p.dir);
}

export function puzzleAt(seed: number, index: number, mode: string): Puzzle {
  const rng = new Rng((seed ^ Math.imul(index + 1, 0x9e3779b1)) >>> 0);
  const arbitrage = !rng.chance(NO_ARB_SHARE[mode] ?? 0.2);
  const shape = shapeOf(mode, index, rng);
  for (let attempt = 0; attempt < 30; attempt++) {
    const p = price(rng, shape, arbitrage, false);
    if (sound(p, arbitrage))
      return { instruments: p.instruments, products: shape.products, arbitrage };
  }
  const p = price(rng, shape, arbitrage, true);
  return { instruments: p.instruments, products: shape.products, arbitrage };
}

export type Phase = 'countdown' | 'puzzle' | 'feedback' | 'over';

export type Note =
  | { kind: 'open'; net: [number, number, number] }
  | { kind: 'loss'; cash: number }
  | { kind: 'none' };

export interface Last {
  ending: 'solved' | 'none' | 'skipped';
  cash: number;
}

export interface RunState {
  mode: string;
  seed: number;
  phase: Phase;
  phaseAt: number;
  frame: number;
  startAt: number;
  penaltyMs: number;
  remainingMs: number;
  index: number;
  puzzle: Puzzle | null;
  shownAt: number;
  position: number[];
  selected: number;
  wrong: { open: number; loss: number; none: number };
  note: Note | null;
  last: Last | null;
  done: OrderBookPuzzle[];
}

export type RunAction =
  | { type: 'tick'; now: number }
  | { type: 'buy'; index: number }
  | { type: 'sell'; index: number }
  | { type: 'back'; index: number }
  | { type: 'clear' }
  | { type: 'select'; index: number }
  | { type: 'move'; by: number }
  | { type: 'submit'; now: number }
  | { type: 'none'; now: number }
  | { type: 'skip'; now: number }
  | { type: 'stop'; now: number };

export function initRun(mode: string, seed: number, now: number): RunState {
  return {
    mode,
    seed,
    phase: 'countdown',
    phaseAt: now,
    frame: 3,
    startAt: now + COUNTDOWN_MS,
    penaltyMs: 0,
    remainingMs: orderBookRules(mode).clockMs,
    index: 0,
    puzzle: null,
    shownAt: now,
    position: [],
    selected: 0,
    wrong: { open: 0, loss: 0, none: 0 },
    note: null,
    last: null,
    done: [],
  };
}

const remainingAt = (s: RunState, now: number) =>
  orderBookRules(s.mode).clockMs - (now - s.startAt) - s.penaltyMs;

function show(s: RunState, index: number, at: number): RunState {
  const puzzle = puzzleAt(s.seed, index, s.mode);
  return {
    ...s,
    phase: 'puzzle',
    phaseAt: at,
    index,
    puzzle,
    shownAt: at,
    position: puzzle.instruments.map(() => 0),
    selected: 0,
    wrong: { open: 0, loss: 0, none: 0 },
    note: null,
  };
}

function record(s: RunState, ending: OrderBookPuzzle['ending'], at: number): OrderBookPuzzle[] {
  if (!s.puzzle) return s.done;
  return [
    ...s.done,
    {
      instruments: s.puzzle.instruments,
      ending,
      position: ending === 'solved' ? [...s.position] : null,
      wrongOpen: s.wrong.open,
      wrongLoss: s.wrong.loss,
      wrongNone: s.wrong.none,
      ms: Math.max(0, Math.round(at - s.shownAt)),
    },
  ];
}

function endAt(s: RunState, at: number): RunState {
  return {
    ...s,
    phase: 'over',
    phaseAt: at,
    done: s.phase === 'puzzle' ? record(s, 'unfinished', at) : s.done,
    note: null,
  };
}

function answered(s: RunState, ending: Last['ending'], cash: number, now: number): RunState {
  return {
    ...s,
    phase: 'feedback',
    phaseAt: now,
    done: record(s, ending, now),
    last: { ending, cash },
    note: null,
  };
}

function penalize(s: RunState, kind: keyof RunState['wrong'], note: Note, now: number): RunState {
  const next = {
    ...s,
    penaltyMs: s.penaltyMs + PENALTY_MS,
    wrong: { ...s.wrong, [kind]: s.wrong[kind] + 1 },
    note,
  };
  const left = remainingAt(next, now);
  if (left <= 0) return endAt({ ...next, remainingMs: 0 }, now);
  return { ...next, remainingMs: left };
}

function tick(s: RunState, now: number): RunState {
  if (s.phase === 'countdown') {
    const digit = countdownDigit(now - s.phaseAt);
    if (digit === null) return show(s, 0, s.startAt);
    return digit === s.frame ? s : { ...s, frame: digit };
  }
  const left = remainingAt(s, now);
  if (left <= 0) {
    const deadline = s.startAt + orderBookRules(s.mode).clockMs - s.penaltyMs;
    return endAt({ ...s, remainingMs: 0 }, deadline);
  }
  if (s.phase === 'feedback' && now - s.phaseAt >= FEEDBACK_MS) {
    const at = s.phaseAt + FEEDBACK_MS;
    const next = s.index + 1;
    if (next >= orderBookRules(s.mode).puzzles) return { ...s, phase: 'over', phaseAt: at };
    return { ...show(s, next, at), remainingMs: left };
  }
  return Math.ceil(left / 1000) === Math.ceil(s.remainingMs / 1000)
    ? s
    : { ...s, remainingMs: left };
}

function trade(s: RunState, index: number, by: number): RunState {
  const q = s.position[index];
  if (s.phase !== 'puzzle' || q === undefined) return s;
  // A card is long or short, never both: the other side is taken back with "−".
  if (by > 0 && (q < 0 || q >= MAX_QTY)) return s;
  if (by < 0 && (q > 0 || q <= -MAX_QTY)) return s;
  const position = s.position.map((v, i) => (i === index ? v + by : v));
  return { ...s, position, selected: index, note: null };
}

export function runReducer(s: RunState, a: RunAction): RunState {
  if (s.phase === 'over') return s;
  switch (a.type) {
    case 'tick':
      return tick(s, a.now);
    case 'buy':
      return trade(s, a.index, 1);
    case 'sell':
      return trade(s, a.index, -1);
    case 'back': {
      const q = s.position[a.index];
      if (s.phase !== 'puzzle' || !q) return s;
      const step = q > 0 ? -1 : 1;
      const position = s.position.map((v, i) => (i === a.index ? v + step : v));
      return { ...s, position, selected: a.index, note: null };
    }
    case 'clear':
      if (s.phase !== 'puzzle' || s.position.every((q) => q === 0)) return s;
      return { ...s, position: s.position.map(() => 0), note: null };
    case 'select':
      if (s.phase !== 'puzzle' || a.index < 0 || a.index >= s.position.length) return s;
      return a.index === s.selected ? s : { ...s, selected: a.index };
    case 'move': {
      const n = s.position.length;
      if (s.phase !== 'puzzle' || n === 0) return s;
      return { ...s, selected: (s.selected + a.by + n) % n };
    }
    case 'submit': {
      if (s.phase !== 'puzzle' || !s.puzzle) return s;
      if (s.position.every((q) => q === 0)) return s;
      const v = orderBookPositionOf(s.puzzle.instruments, s.position);
      if (v.net.some((n) => n !== 0))
        return penalize(s, 'open', { kind: 'open', net: v.net }, a.now);
      if (v.cash <= 0) return penalize(s, 'loss', { kind: 'loss', cash: v.cash }, a.now);
      return answered(s, 'solved', v.cash, a.now);
    }
    case 'none':
      if (s.phase !== 'puzzle' || !s.puzzle) return s;
      if (s.puzzle.arbitrage) return penalize(s, 'none', { kind: 'none' }, a.now);
      return answered(s, 'none', 0, a.now);
    case 'skip':
      if (s.phase !== 'puzzle') return s;
      return answered(s, 'skipped', 0, a.now);
    case 'stop':
      return s.phase === 'countdown' ? { ...s, phase: 'over' } : endAt(s, a.now);
  }
}

/** Practice is a run whose clock stands still, with one puzzle that holds no arbitrage. */
export function practiceRun(mode: string, seed: number): RunState {
  const shown = practiceSeed(seed, (s) => {
    const [first, ...rest] = Array.from(
      { length: PRACTICE_ITEMS },
      (_, i) => puzzleAt(s, i, mode).arbitrage,
    );
    return !!first && rest.filter((a) => !a).length === 1;
  });
  return show(initRun(mode, shown, 0), 0, 0);
}

export function practiceReducer(s: RunState, a: RunAction | { type: 'next' }): RunState {
  if (a.type === 'next') return show(s, s.index + 1, 0);
  // A wrong attempt costs nothing here.
  return { ...runReducer(s, 'now' in a ? { ...a, now: 0 } : a), penaltyMs: 0 };
}

export function resultOf(s: RunState): OrderBookResult | null {
  const kept = s.done.some((p) => p.ending !== 'unfinished' || orderBookWrong(p) > 0);
  return kept ? { puzzles: s.done } : null;
}

export const scoreOf = (s: RunState) => orderBookScore({ puzzles: s.done });

export const positionValue = (s: RunState) =>
  s.puzzle ? orderBookPositionOf(s.puzzle.instruments, s.position) : { net: [0, 0, 0], cash: 0 };

export const PRODUCTS = ORDER_BOOK_PRODUCTS;

export const isProduct = (ins: OrderBookInstrument) => sum(ins.counts) === 1;

export const instrumentName = (ins: Pick<OrderBookInstrument, 'counts'>) =>
  ins.counts
    .map((c, p) => (c === 0 ? '' : `${c > 1 ? c : ''}${PRODUCTS[p]}`))
    .filter(Boolean)
    .join(' + ');

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

export { signed };

export function noteText(note: Note): string {
  if (note.kind === 'open') {
    const legs = note.net
      .map((n, p) => (n === 0 ? '' : `${n > 0 ? 'long' : 'short'} ${Math.abs(n)} ${PRODUCTS[p]}`))
      .filter(Boolean);
    return `You are still ${legs.join(' and ')}`;
  }
  if (note.kind === 'loss')
    return note.cash === 0 ? 'Flat, but that makes nothing' : `Flat, but that loses ${-note.cash}`;
  return 'There is an arbitrage here: check both sides of every bundle';
}

const leg = (ins: OrderBookInstrument, q: number, side: 'bid' | 'ask') => {
  const n = Math.abs(q);
  const name = instrumentName(ins);
  const what = n === 1 ? name : isProduct(ins) ? `${n} ${name}` : `${n} of ${name}`;
  return `${what} at ${ins[side]}`;
};

function partsOf(instruments: readonly OrderBookInstrument[], bundle: OrderBookInstrument) {
  let bid = 0;
  let ask = 0;
  for (let p = 0; p < 3; p++) {
    const c = bundle.counts[p] ?? 0;
    if (c === 0) continue;
    const unit = instruments.find((i) => isProduct(i) && i.counts[p] === 1);
    if (!unit) return null;
    bid += c * unit.bid;
    ask += c * unit.ask;
  }
  return { bid, ask };
}

export function answerWords(instruments: readonly OrderBookInstrument[]): string {
  const found = orderBookFindArbitrage(instruments);
  if (found) {
    const buys: string[] = [];
    const sells: string[] = [];
    found.position.forEach((q, i) => {
      const ins = instruments[i];
      if (!ins || q === 0) return;
      if (q > 0) buys.push(leg(ins, q, 'ask'));
      else sells.push(leg(ins, q, 'bid'));
    });
    return `Buy ${buys.join(' and ')}, sell ${sells.join(' and ')}: +${found.cash}`;
  }
  const checks = instruments
    .filter((i) => !isProduct(i))
    .map((b) => {
      const parts = partsOf(instruments, b);
      if (!parts) return '';
      return `${instrumentName(b)} costs ${b.ask} to buy and its parts sell for ${parts.bid}; it sells for ${b.bid} and its parts cost ${parts.ask}`;
    })
    .filter(Boolean);
  return checks.length > 0 ? `No arbitrage: ${checks.join('. ')}` : 'No arbitrage';
}

interface ReviewItem {
  index: number;
  puzzle: OrderBookPuzzle;
  answer: string;
}

interface RunReview {
  correct: number;
  wrong: number;
  wrongOpen: number;
  wrongLoss: number;
  wrongNone: number;
  skipped: number;
  unfinished: number;
  avgCorrectMs: number | null;
  penaltyMs: number;
  toLookAt: ReviewItem[];
}

export function reviewOf(r: OrderBookResult): RunReview {
  const right = r.puzzles.filter(orderBookCorrect);
  const total = (f: (p: OrderBookPuzzle) => number) => sum(r.puzzles.map(f));
  const wrong = total(orderBookWrong);
  return {
    correct: right.length,
    wrong,
    wrongOpen: total((p) => p.wrongOpen),
    wrongLoss: total((p) => p.wrongLoss),
    wrongNone: total((p) => p.wrongNone),
    skipped: r.puzzles.filter((p) => p.ending === 'skipped').length,
    unfinished: r.puzzles.filter((p) => p.ending === 'unfinished').length,
    avgCorrectMs: right.length > 0 ? sum(right.map((p) => p.ms)) / right.length : null,
    penaltyMs: wrong * PENALTY_MS,
    toLookAt: r.puzzles
      .map((puzzle, index) => ({ index, puzzle, answer: answerWords(puzzle.instruments) }))
      .filter(({ puzzle }) => !orderBookCorrect(puzzle) || orderBookWrong(puzzle) > 0),
  };
}

export function adviceOf(v: RunReview): string[] {
  const out = [
    'For every bundle make two checks, in this order: is its ask below what its parts sell for (the sum of their bids)? Then buy the bundle and sell the parts. Is its bid above what its parts cost (the sum of their asks)? Then sell the bundle and buy the parts.',
  ];
  if (v.wrongOpen > 0)
    out.push(
      `${v.wrongOpen === 1 ? 'One submission was' : `${v.wrongOpen} submissions were`} not flat. Before you submit, count each product across every card: a bundle of 2A + B needs two A against it, not one.`,
    );
  if (v.wrongNone > 0)
    out.push(
      `${v.wrongNone === 1 ? 'One "No arbitrage" call was' : `${v.wrongNone} "No arbitrage" calls were`} wrong: most likely you stopped after one direction. A bundle that is fair to buy can still be rich to sell.`,
    );
  if (v.wrongLoss > 0)
    out.push(
      'A flat position that loses money means the trade ran the wrong way: you bought where you meant to sell. Buy the cheap side at its ask and sell the dear side at its bid.',
    );
  if (v.penaltyMs > 0)
    out.push(`Penalties cost ${Math.round(v.penaltyMs / 1000)} seconds of the clock.`);
  if (out.length === 1 && v.correct > 0)
    out.push(
      'No wrong attempts. Go for speed: check the bundle\'s ask first, then its bid, and say "No arbitrage" as soon as both fail.',
    );
  return out;
}
