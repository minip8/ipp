/**
 * Order book: arbitrage spotting against the clock. A puzzle quotes a few instruments, single
 * products (A, B, C) and bundles of them, each with a bid (where you sell) and an ask (where you
 * buy). When a bundle is priced out of line with its parts there is a riskless profit: trades
 * that leave every product flat with money in hand. The player finds one, or says there is none.
 *
 * The rules both halves need are here: what a position is worth (`orderBookPositionOf`), and
 * whether a puzzle has an arbitrage at all, by searching every position of at most
 * `ORDER_BOOK_MAX_QTY` units per instrument (`orderBookFindArbitrage`). The score is the number
 * of puzzles answered correctly, and what is correct is computed here from the quotes, never
 * taken from the result.
 */
import { z } from 'zod';
import { defineMinigame } from './spec';

export const ORDER_BOOK_PRODUCTS = ['A', 'B', 'C'] as const;
/** Units a position may hold of one instrument, long or short. */
export const ORDER_BOOK_MAX_QTY = 3;
/** Most instruments a puzzle quotes (three products and two bundles). */
export const ORDER_BOOK_MAX_INSTRUMENTS = 5;
/** What a wrong submission or a wrong "No arbitrage" costs, off the clock. */
export const ORDER_BOOK_PENALTY_MS = 5_000;
/** How long the mark of an answered puzzle shows before the next one. */
export const ORDER_BOOK_FEEDBACK_MS = 800;

export interface OrderBookModeRules {
  clockMs: number;
  puzzles: number;
}

export const ORDER_BOOK_MODE_RULES: Record<string, OrderBookModeRules> = {
  standard: { clockMs: 8 * 60_000, puzzles: 20 },
  sprint: { clockMs: 3 * 60_000, puzzles: 12 },
};

export const orderBookRules = (mode: string): OrderBookModeRules =>
  ORDER_BOOK_MODE_RULES[mode] ?? (ORDER_BOOK_MODE_RULES.standard as OrderBookModeRules);

const Count = z.int().min(0).max(3);
const Price = z.int().min(1).max(9_999);

export const OrderBookInstrument = z
  .object({
    /** How many of A, B and C one unit holds: a product is one of one. */
    counts: z.tuple([Count, Count, Count]),
    bid: Price,
    ask: Price,
  })
  .refine((i) => i.bid < i.ask, 'a bid must be below its ask')
  .refine((i) => i.counts.some((c) => c > 0), 'an instrument holds something');
export type OrderBookInstrument = z.infer<typeof OrderBookInstrument>;

export const OrderBookEnding = z.enum(['solved', 'none', 'skipped', 'unfinished']);
export type OrderBookEnding = z.infer<typeof OrderBookEnding>;

const Wrong = z.int().min(0).max(100);

export const OrderBookPuzzle = z
  .object({
    instruments: z.array(OrderBookInstrument).min(2).max(ORDER_BOOK_MAX_INSTRUMENTS),
    ending: OrderBookEnding,
    /** The net quantity of each instrument submitted (bought minus sold), when solved. */
    position: z
      .array(z.int().min(-ORDER_BOOK_MAX_QTY).max(ORDER_BOOK_MAX_QTY))
      .max(ORDER_BOOK_MAX_INSTRUMENTS)
      .nullable(),
    /** Wrong submissions that were not flat. */
    wrongOpen: Wrong,
    /** Wrong submissions that were flat but made no money. */
    wrongLoss: Wrong,
    /** Wrong "No arbitrage" calls. */
    wrongNone: Wrong,
    /** From the puzzle appearing to its ending. */
    ms: z.int().min(0).max(3_600_000),
  })
  .refine(
    (p) =>
      p.ending === 'solved'
        ? p.position !== null && p.position.length === p.instruments.length
        : p.position === null,
    'a solved puzzle, and only one, has a position for each instrument',
  );
export type OrderBookPuzzle = z.infer<typeof OrderBookPuzzle>;

export const OrderBookResult = z.object({
  puzzles: z.array(OrderBookPuzzle).min(1).max(20),
});
export type OrderBookResult = z.infer<typeof OrderBookResult>;

export interface OrderBookPositionValue {
  /** Net units of A, B and C, bundles broken into their parts. */
  net: [number, number, number];
  /** Sales at the bid minus purchases at the ask. */
  cash: number;
}

/** What a position (net quantity per instrument) holds and what it has made. */
export function orderBookPositionOf(
  instruments: readonly OrderBookInstrument[],
  position: readonly number[],
): OrderBookPositionValue {
  const net = [0, 1, 2].map((p) =>
    instruments.reduce((s, ins, i) => s + (position[i] ?? 0) * (ins.counts[p] ?? 0), 0),
  ) as [number, number, number];
  let cash = 0;
  instruments.forEach((ins, i) => {
    const q = position[i] ?? 0;
    cash += q > 0 ? -q * ins.ask : -q * ins.bid;
  });
  return { net, cash };
}

/** A position flat in every product with money in hand. */
export function orderBookIsArbitrage(
  instruments: readonly OrderBookInstrument[],
  position: readonly number[],
): boolean {
  const v = orderBookPositionOf(instruments, position);
  return v.net.every((n) => n === 0) && v.cash > 0;
}

/**
 * Calls `visit` with every position flat in every product within ±`ORDER_BOOK_MAX_QTY` per
 * instrument, and its cash. Each product's first single-unit instrument is not enumerated but
 * set to whatever makes its product flat, so a puzzle of three products and two bundles takes
 * 49 positions, not 7⁵.
 */
export function orderBookEachFlat(
  instruments: readonly OrderBookInstrument[],
  visit: (position: number[], cash: number) => void,
) {
  const n = instruments.length;
  const unitFor = [0, 1, 2].map((p) =>
    instruments.findIndex((ins) => ins.counts.every((c, k) => c === (k === p ? 1 : 0))),
  );
  const free = new Set(unitFor.filter((i) => i >= 0));
  const others = instruments.map((_, i) => i).filter((i) => !free.has(i));
  const q = new Array<number>(n).fill(0);
  const M = ORDER_BOOK_MAX_QTY;
  const walk = (k: number) => {
    if (k < others.length) {
      const i = others[k] as number;
      for (let v = -M; v <= M; v++) {
        q[i] = v;
        walk(k + 1);
      }
      q[i] = 0;
      return;
    }
    for (let p = 0; p < 3; p++) {
      let net = 0;
      for (const i of others) net += (q[i] as number) * (instruments[i]?.counts[p] ?? 0);
      const u = unitFor[p] as number;
      if (u >= 0) {
        if (Math.abs(net) > M) return;
        q[u] = net === 0 ? 0 : -net;
      } else if (net !== 0) return;
    }
    let cash = 0;
    for (let i = 0; i < n; i++) {
      const v = q[i] as number;
      const ins = instruments[i] as OrderBookInstrument;
      cash += v > 0 ? -v * ins.ask : -v * ins.bid;
    }
    visit([...q], cash);
  };
  walk(0);
}

/**
 * A profitable flat position, or null when the puzzle has none: the one of fewest units, the
 * most profitable among those.
 */
export function orderBookFindArbitrage(
  instruments: readonly OrderBookInstrument[],
): { position: number[]; cash: number } | null {
  let best: { position: number[]; cash: number; units: number } | null = null;
  orderBookEachFlat(instruments, (position, cash) => {
    if (cash <= 0) return;
    const units = position.reduce((s, v) => s + Math.abs(v), 0);
    if (!best || units < best.units || (units === best.units && cash > best.cash))
      best = { position, cash, units };
  });
  const found = best as { position: number[]; cash: number; units: number } | null;
  return found ? { position: found.position, cash: found.cash } : null;
}

export const orderBookHasArbitrage = (instruments: readonly OrderBookInstrument[]) =>
  orderBookFindArbitrage(instruments) !== null;

/** Whether a puzzle ended right: a solved position that is an arbitrage, or "none" when there is none. */
export function orderBookCorrect(p: OrderBookPuzzle): boolean {
  if (p.ending === 'solved')
    return p.position !== null && orderBookIsArbitrage(p.instruments, p.position);
  if (p.ending === 'none') return !orderBookHasArbitrage(p.instruments);
  return false;
}

export const orderBookWrong = (p: OrderBookPuzzle) => p.wrongOpen + p.wrongLoss + p.wrongNone;

export const orderBookScore = (r: OrderBookResult) =>
  r.puzzles.reduce((n, p) => n + (orderBookCorrect(p) ? 1 : 0), 0);

export const orderBook = defineMinigame<OrderBookResult>({
  id: 'order-book',
  title: 'Order book',
  blurb:
    'Bundles and their parts are quoted. Trade to a flat position that locks in a profit, or say there is none.',
  group: 'judgement',
  modes: [
    {
      id: 'standard',
      label: 'Standard',
      hint: '8 minutes, up to 20 puzzles, growing to three products and two bundles.',
    },
    {
      id: 'sprint',
      label: 'Sprint',
      hint: '3 minutes, up to 12 puzzles of two products and a bundle.',
    },
  ],
  result: OrderBookResult,
  check(result, mode) {
    const rules = orderBookRules(mode);
    const problems: string[] = [];
    if (result.puzzles.length > rules.puzzles)
      problems.push(`${result.puzzles.length} puzzles, more than the mode's ${rules.puzzles}`);
    let used = 0;
    result.puzzles.forEach((p, i) => {
      const n = i + 1;
      if (p.ending === 'unfinished' && i < result.puzzles.length - 1)
        problems.push(`puzzle ${n} is unfinished but not the last`);
      if (p.ending === 'solved' && !orderBookCorrect(p))
        problems.push(`puzzle ${n} is solved by a position that is not flat and profitable`);
      if (p.ending === 'none' && !orderBookCorrect(p))
        problems.push(`puzzle ${n} is called "no arbitrage" but has one`);
      if (mode === 'sprint' && p.instruments.length > 3)
        problems.push(`puzzle ${n} is larger than a sprint's`);
      used += p.ms + orderBookWrong(p) * ORDER_BOOK_PENALTY_MS;
    });
    // Time on the puzzles and the penalties all come off one clock (the last penalty may
    // take more than was left).
    if (used > rules.clockMs + ORDER_BOOK_PENALTY_MS)
      problems.push('more time used than the clock has');
    return problems.slice(0, 3);
  },
  score: orderBookScore,
  scoreUnit: 'puzzles',
  maxElapsedMs: (mode) => orderBookRules(mode).clockMs + 3_000 + ORDER_BOOK_FEEDBACK_MS,
});
