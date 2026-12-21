import {
  BEST_BET_ROUNDS,
  bestBetEdgesOk,
  bestBetEv,
  bestBetGapOk,
  bestBetValidWager,
  bestBetWagerCount,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { CHANCE_KINDS, CHANCE_TEMPLATES, CHANCES } from './chances';
import { bestOf, dealRun, isFavourite, isLongShot } from './logic';

function* sequences(n: number, k: number): Generator<number[]> {
  const xs = Array.from({ length: n }, () => 0);
  while (true) {
    yield xs;
    let i = n - 1;
    while (i >= 0 && xs[i] === k - 1) xs[i--] = 0;
    if (i < 0) return;
    xs[i] = (xs[i] ?? 0) + 1;
  }
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
function count<T>(space: Iterable<T>, ok: (x: T) => boolean): [number, number] {
  let hits = 0;
  let total = 0;
  for (const x of space) {
    total++;
    if (ok(x)) hits++;
  }
  const g = gcd(hits, total);
  return [hits / g, total / g];
}
const dice = (n: number) =>
  (function* () {
    for (const s of sequences(n, 6)) yield s.map((x) => x + 1);
  })();
const coins = (n: number) => sequences(n, 2);
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

const DECK = Array.from({ length: 52 }, (_, i) => ({ rank: i % 13, suit: Math.floor(i / 13) }));
type Card = (typeof DECK)[number];
function* orderedPairs<T>(xs: readonly T[]): Generator<[T, T]> {
  for (let i = 0; i < xs.length; i++)
    for (let j = 0; j < xs.length; j++) if (i !== j) yield [xs[i] as T, xs[j] as T];
}
const red = (c: Card) => c.suit < 2;
const face = (c: Card) => c.rank >= 10;
const ONE_CARD: ((c: Card) => boolean)[] = [
  (c) => c.suit === 0,
  red,
  (c) => c.rank === 0,
  face,
  (c) => c.suit === 0 || face(c),
  (c) => c.suit !== 0,
  (c) => c.rank === 0 || c.rank >= 9,
  (c) => red(c) && face(c),
  (c) => c.rank >= 1 && c.rank <= 9,
  (c) => c.rank === 0 || c.rank === 12,
  (c) => !face(c),
  (c) => c.suit === 3 || c.rank === 0,
];
const TWO_CARDS: ((x: Card, y: Card) => boolean)[] = [
  (x, y) => red(x) && red(y),
  (x, y) => x.suit === 0 && y.suit === 0,
  (x, y) => x.suit === y.suit,
  (x, y) => x.rank === y.rank,
  (x, y) => x.rank === 0 || y.rank === 0,
  (x, y) => !(red(x) && red(y)),
  (x, y) => x.suit !== y.suit,
];

const BRUTE: Record<string, (p: readonly number[]) => [number, number]> = {
  percent: ([k = 0]) => count(sequences(1, 100), ([x = 0]) => x < k),
  in: ([k = 0, n = 1]) => count(sequences(1, n), ([x = 0]) => x < k),
  'die-at-least': ([k = 0]) => count(dice(1), ([d = 0]) => d >= k),
  'die-six': () => count(dice(1), ([d]) => d === 6),
  'sum2-eq': ([s]) => count(dice(2), (d) => sum(d) === s),
  'sum2-ge': ([s = 0]) => count(dice(2), (d) => sum(d) >= s),
  doubles: () => count(dice(2), ([a, b]) => a === b),
  'six-some': ([n = 0]) => count(dice(n), (d) => d.includes(6)),
  'six-none': ([n = 0]) => count(dice(n), (d) => !d.includes(6)),
  'heads-all': ([n = 0]) => count(coins(n), (c) => sum(c) === n),
  'heads-some': ([n = 0]) => count(coins(n), (c) => sum(c) > 0),
  'heads-exactly': ([n = 0, k]) => count(coins(n), (c) => sum(c) === k),
  'heads-at-least': ([n = 0, k = 0]) => count(coins(n), (c) => sum(c) >= k),
  card: ([i = 0]) => count(DECK, (c) => ONE_CARD[i]?.(c) === true),
  'two-cards': ([i = 0]) => count(orderedPairs(DECK), ([x, y]) => TWO_CARDS[i]?.(x, y) === true),
};

describe('the chances', () => {
  it('gives every chance’s exact probability, recomputed by enumeration', () => {
    const wrong: string[] = [];
    for (const c of CHANCES) {
      const brute = BRUTE[c.template];
      if (!brute) {
        wrong.push(`no brute force for ${c.template}`);
        continue;
      }
      const [num, den] = brute(c.params);
      if (num !== c.num || den !== c.den)
        wrong.push(`${c.key}: ${c.num}/${c.den} vs ${num}/${den}`);
    }
    expect(wrong).toEqual([]);
    expect(new Set(CHANCE_TEMPLATES.map((t) => t.kind))).toEqual(new Set(CHANCE_KINDS));
  });
});

describe('dealing', () => {
  for (const mode of ['standard', 'four-wagers']) {
    it(`${mode}: every round meets the mode's rule, over 200 seeds`, () => {
      const problems: string[] = [];
      const fail = (seed: number, q: number, what: string) => {
        if (problems.length < 10) problems.push(`seed ${seed}, round ${q + 1}: ${what}`);
      };
      let total = 0;
      let passes = 0;
      let traps = 0;
      let bestLongShots = 0;
      let bestFavourites = 0;
      const bestAt = [0, 0, 0, 0];
      const passesPerRun = new Set<number>();
      for (let seed = 1; seed <= 200; seed++) {
        const run = dealRun(seed * 7919, mode);
        if (run.length !== BEST_BET_ROUNDS) fail(seed, 0, `${run.length} rounds`);
        const used = new Set<string>();
        let runPasses = 0;
        run.forEach((round, q) => {
          total++;
          if (round.length !== bestBetWagerCount(mode)) fail(seed, q, `${round.length} wagers`);
          if (!round.every(bestBetValidWager)) fail(seed, q, 'a wager that is not a gamble');
          if (!bestBetEdgesOk(round)) fail(seed, q, 'a wager too close to even');
          if (!bestBetGapOk(round, mode)) fail(seed, q, 'breaks the gap rule');
          if (new Set(round.map((w) => w.kind)).size !== round.length)
            fail(seed, q, 'two wagers of one kind');
          for (const w of round) {
            if (used.has(w.key)) fail(seed, q, `${w.key} again`);
            used.add(w.key);
          }
          const best = bestOf(round);
          if (best === 'pass') {
            passes++;
            runPasses++;
          } else {
            bestAt[best] = (bestAt[best] ?? 0) + 1;
            const w = round[best];
            if (w && isLongShot(w)) bestLongShots++;
            if (w && isFavourite(w)) bestFavourites++;
          }
          const losing = round.filter((w) => bestBetEv(w).num < 0);
          if (losing.some((w) => isLongShot(w) || isFavourite(w))) traps++;
        });
        passesPerRun.add(runPasses);
      }
      expect(problems).toEqual([]);
      expect(passes / total).toBeGreaterThan(0.18);
      expect(passes / total).toBeLessThan(0.3);
      expect([...passesPerRun].sort()).toEqual([2, 3, 4]);
      expect(traps / total).toBeGreaterThan(0.6);
      expect(bestLongShots).toBeGreaterThan(total * 0.03);
      expect(bestFavourites).toBeGreaterThan(total * 0.03);
      const slots = bestBetWagerCount(mode);
      for (let i = 0; i < slots; i++)
        expect(bestAt[i] ?? 0).toBeGreaterThan(((total - passes) / slots) * 0.7);
    });
  }
});
