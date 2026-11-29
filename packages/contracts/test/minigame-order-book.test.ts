import { describe, expect, it } from 'vitest';
import {
  ORDER_BOOK_PENALTY_MS,
  type OrderBookInstrument,
  type OrderBookPuzzle,
  orderBook,
  orderBookCorrect,
  orderBookFindArbitrage,
  orderBookIsArbitrage,
  orderBookPositionOf,
  RecordMinigameRunRequest,
} from '../src';

const ins = (counts: [number, number, number], bid: number, ask: number): OrderBookInstrument => ({
  counts,
  bid,
  ask,
});
const A = (bid: number, ask: number) => ins([1, 0, 0], bid, ask);
const B = (bid: number, ask: number) => ins([0, 1, 0], bid, ask);
const C = (bid: number, ask: number) => ins([0, 0, 1], bid, ask);

// A sells for 40, B for 34: A + B asked at 71 is 3 cheap.
const cheap = [A(40, 42), B(34, 36), ins([1, 1, 0], 69, 71)];
// A + B bid at 81 is 3 above the 78 its parts cost.
const rich = [A(40, 42), B(34, 36), ins([1, 1, 0], 81, 83)];
// Asked at 74 (the parts' bids exactly) and bid at 78 (the parts' asks exactly): nothing.
const none = [A(40, 42), B(34, 36), ins([1, 1, 0], 73, 74)];
// 2A + B: the parts sell for 2·40 + 34 = 114, the bundle is asked at 112.
const multiple = [A(40, 42), B(34, 36), C(20, 22), ins([2, 1, 0], 110, 112)];

const puzzle = (over: Partial<OrderBookPuzzle> = {}): OrderBookPuzzle => ({
  instruments: cheap,
  ending: 'solved',
  position: [-1, -1, 1],
  wrongOpen: 0,
  wrongLoss: 0,
  wrongNone: 0,
  ms: 9_000,
  ...over,
});
const problems = (puzzles: OrderBookPuzzle[], mode = 'standard') =>
  orderBook.check?.({ puzzles }, mode, 60_000) ?? [];

describe('order book positions', () => {
  it('break bundles into their parts and count the cash', () => {
    // Long one A + B, short one A: +1 B, paid 71, got 40.
    expect(orderBookPositionOf(cheap, [-1, 0, 1])).toEqual({ net: [0, 1, 0], cash: -31 });
    expect(orderBookPositionOf(cheap, [-1, -1, 1])).toEqual({ net: [0, 0, 0], cash: 3 });
    expect(orderBookPositionOf(rich, [1, 1, -1])).toEqual({ net: [0, 0, 0], cash: 3 });
    expect(orderBookPositionOf(multiple, [-2, -1, 0, 1])).toEqual({ net: [0, 0, 0], cash: 2 });
    expect(orderBookPositionOf(multiple, [0, 0, 3, 0])).toEqual({ net: [0, 0, 3], cash: -66 });
    expect(orderBookIsArbitrage(cheap, [-1, -1, 1])).toBe(true);
    expect(orderBookIsArbitrage(cheap, [-2, -2, 2])).toBe(true);
    expect(orderBookIsArbitrage(cheap, [1, 1, -1])).toBe(false);
    expect(orderBookIsArbitrage(cheap, [-1, 0, 1])).toBe(false);
    expect(orderBookIsArbitrage(none, [-1, -1, 1])).toBe(false);
  });

  it('finds the arbitrage by search, or that there is none', () => {
    expect(orderBookFindArbitrage(cheap)).toEqual({ position: [-1, -1, 1], cash: 3 });
    expect(orderBookFindArbitrage(rich)).toEqual({ position: [1, 1, -1], cash: 3 });
    expect(orderBookFindArbitrage(none)).toBeNull();
    expect(orderBookFindArbitrage(multiple)).toEqual({ position: [-2, -1, 0, 1], cash: 2 });
    // A bundle priced with no product of its own to hedge in: two bundles against each other.
    expect(
      orderBookFindArbitrage([ins([1, 1, 0], 70, 72), ins([1, 1, 0], 74, 76)])?.position,
    ).toEqual([1, -1]);
    // Two bundles fair against their parts but not against each other: A+B+C rich against A+B and C.
    const twoBundles = [
      A(40, 42),
      B(34, 36),
      C(20, 22),
      ins([1, 1, 0], 74, 78),
      ins([1, 1, 1], 95, 99),
    ];
    expect(orderBookFindArbitrage(twoBundles.slice(0, 4))).toBeNull();
    expect(orderBookFindArbitrage(twoBundles)).toBeNull();
    const tight = [
      A(40, 42),
      B(34, 36),
      C(20, 22),
      ins([1, 1, 0], 74, 76),
      ins([1, 1, 1], 99, 100),
    ];
    // Buying A + B at 76 and C at 22 (98) and selling A + B + C at 99: 1.
    expect(orderBookFindArbitrage(tight)).toEqual({ position: [0, 0, 1, 1, -1], cash: 1 });
  });
});

describe('order book results', () => {
  it('scores a solved arbitrage and a right "none", nothing else', () => {
    const score = (puzzles: OrderBookPuzzle[]) => orderBook.score({ puzzles }, 'standard');
    expect(score([puzzle()])).toBe(1);
    expect(score([puzzle(), puzzle({ instruments: none, ending: 'none', position: null })])).toBe(
      2,
    );
    expect(score([puzzle({ ending: 'skipped', position: null })])).toBe(0);
    expect(score([puzzle({ ending: 'unfinished', position: null })])).toBe(0);
    // A claimed solve that is not flat, or loses, or a "none" where there is one: nothing.
    expect(score([puzzle({ position: [0, -1, 1] })])).toBe(0);
    expect(score([puzzle({ position: [1, 1, -1] })])).toBe(0);
    expect(score([puzzle({ ending: 'none', position: null })])).toBe(0);
    expect(score([puzzle({ position: [-1, -1, 1] }), puzzle({ position: [-3, -3, 3] })])).toBe(2);
    expect(orderBook.score({ puzzles: [puzzle()] }, 'sprint')).toBe(1);
    expect(orderBookCorrect(puzzle({ instruments: multiple, position: [-2, -1, 0, 1] }))).toBe(
      true,
    );
  });

  it('checks what the game could not have produced', () => {
    expect(problems([puzzle(), puzzle({ ending: 'unfinished', position: null })])).toEqual([]);
    expect(
      problems(
        Array.from({ length: 13 }, () => puzzle()),
        'sprint',
      ),
    ).toEqual(["13 puzzles, more than the mode's 12"]);
    expect(problems([puzzle({ ending: 'unfinished', position: null }), puzzle()])).toEqual([
      'puzzle 1 is unfinished but not the last',
    ]);
    expect(problems([puzzle({ position: [0, -1, 1] })])).toEqual([
      'puzzle 1 is solved by a position that is not flat and profitable',
    ]);
    expect(problems([puzzle({ ending: 'none', position: null })])).toEqual([
      'puzzle 1 is called "no arbitrage" but has one',
    ]);
    expect(
      problems([puzzle({ instruments: multiple, position: [-2, -1, 0, 1] })], 'sprint'),
    ).toEqual(["puzzle 1 is larger than a sprint's"]);
    expect(
      problems([puzzle({ ms: 175_000 }), puzzle({ ms: 9_000, wrongOpen: 1 })], 'sprint'),
    ).toEqual(['more time used than the clock has']);
    expect(
      problems([puzzle({ ms: 170_000 - ORDER_BOOK_PENALTY_MS, wrongNone: 1 })], 'sprint'),
    ).toEqual([]);
  });

  it('bounds what a result may hold', () => {
    const ok = (result: unknown) => orderBook.result.safeParse(result).success;
    expect(ok({ puzzles: [puzzle()] })).toBe(true);
    expect(ok({ puzzles: [] })).toBe(false);
    expect(ok({ puzzles: Array.from({ length: 21 }, () => puzzle()) })).toBe(false);
    expect(ok({ puzzles: [puzzle({ instruments: [A(40, 40), B(34, 36)] })] })).toBe(false);
    expect(ok({ puzzles: [puzzle({ instruments: [A(0, 2), B(34, 36)] })] })).toBe(false);
    expect(ok({ puzzles: [puzzle({ instruments: [ins([0, 0, 0], 1, 2), B(34, 36)] })] })).toBe(
      false,
    );
    expect(ok({ puzzles: [puzzle({ instruments: [A(40, 42)] })] })).toBe(false);
    expect(ok({ puzzles: [puzzle({ position: [-4, -1, 1] })] })).toBe(false);
    expect(ok({ puzzles: [puzzle({ position: [-1, -1] })] })).toBe(false);
    expect(ok({ puzzles: [puzzle({ position: null })] })).toBe(false);
    expect(ok({ puzzles: [puzzle({ ending: 'skipped' })] })).toBe(false);
    expect(ok({ puzzles: [puzzle({ wrongOpen: -1 })] })).toBe(false);
    expect(ok({ puzzles: [puzzle({ ms: 1.5 })] })).toBe(false);
  });

  it('is recorded through the run request', () => {
    const run = {
      game: 'order-book',
      mode: 'sprint',
      result: { puzzles: [puzzle()] },
      elapsedMs: 20_000,
    };
    expect(RecordMinigameRunRequest.safeParse(run).success).toBe(true);
    expect(
      RecordMinigameRunRequest.safeParse({
        ...run,
        result: { puzzles: [puzzle({ position: [0, 0, 1] })] },
      }).success,
    ).toBe(false);
  });
});
