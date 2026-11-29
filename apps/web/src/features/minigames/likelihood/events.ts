/**
 * The events of likelihood ranking: parameterised templates on dice, coins, cards and urns, each
 * giving a short sentence and its exact probability. Probabilities come from closed forms and
 * small counts here (binomials, convolutions, products); the tests recompute every one by brute
 * enumeration of the whole sample space, so the two never share a formula.
 */
import { type Rational, rat, sub } from '@/features/drill/logic';

export type Setting = 'dice' | 'coins' | 'cards' | 'urns' | 'mixed';

export interface Template {
  id: string;
  setting: Setting;
  /** Every parameter list the template takes (its whole range, before the 2–98% filter). */
  params: readonly (readonly number[])[];
  text(p: readonly number[]): string;
  prob(p: readonly number[]): Rational;
}

export interface EventCard {
  /** `template:params`, unique in the library. */
  key: string;
  template: string;
  setting: Setting;
  params: readonly number[];
  text: string;
  p: Rational;
  /** `p` as a float in percent, for sorting and quick filters (never for a rule). */
  pct: number;
}

// ---------------------------------------------------------------- arithmetic

const range = (lo: number, hi: number) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
const one = (...xs: number[][]) => xs;
const grid = (a: number[], b: number[]) => a.flatMap((x) => b.map((y) => [x, y]));

export function choose(n: number, k: number): bigint {
  if (k < 0 || k > n) return 0n;
  let r = 1n;
  for (let i = 0; i < k; i++) r = (r * BigInt(n - i)) / BigInt(i + 1);
  return r;
}

/** `(a/b)^n` */
const pow = (a: number, b: number, n: number) =>
  rat(BigInt(a) ** BigInt(n), BigInt(b) ** BigInt(n));
const ONE = rat(1);

/** Ways `n` dice make each sum: index `s` holds the count for sum `s` (by convolution). */
function diceWays(n: number): bigint[] {
  let ways = [1n];
  for (let d = 0; d < n; d++) {
    const next: bigint[] = Array.from({ length: ways.length + 6 }, () => 0n);
    ways.forEach((w, s) => {
      for (let f = 1; f <= 6; f++) next[s + f] = (next[s + f] ?? 0n) + w;
    });
    ways = next;
  }
  return ways;
}
const WAYS = [diceWays(0), diceWays(1), diceWays(2), diceWays(3)];
const sumWays = (n: number, pick: (s: number) => boolean) =>
  (WAYS[n] ?? []).reduce((acc, w, s) => (pick(s) ? acc + w : acc), 0n);
const dice = (n: number, pick: (s: number) => boolean) => rat(sumWays(n, pick), 6n ** BigInt(n));

const fib = (n: number) => {
  let [a, b] = [0n, 1n];
  for (let i = 0; i < n; i++) [a, b] = [b, a + b];
  return a;
};

const binomTail = (n: number, ok: (k: number) => boolean) =>
  rat(
    range(0, n).reduce((acc, k) => (ok(k) ? acc + choose(n, k) : acc), 0n),
    2n ** BigInt(n),
  );

/** Of drawing `k` from `good + bad` without replacement: exactly `g` good. */
const hyper = (good: number, bad: number, k: number, g: number) =>
  rat(choose(good, g) * choose(bad, k - g), choose(good + bad, k));

const TWO_DICE = 'Two dice are rolled:';
const THREE_DICE = 'Three dice are rolled:';
const flips = (n: number) => `A coin is flipped ${n} times:`;
const rolls = (n: number) => `A die is rolled ${n} times:`;
const dealt = (k: number) => `${k} cards are dealt from a shuffled deck:`;
const urn = (r: number, b: number, n: string) =>
  `An urn holds ${r + b} balls, ${r} red and ${b} blue; ${n} are drawn:`;

// ---------------------------------------------------------------- the templates

/** Two cards from a deck: what is asked of them, and the count of ordered pairs (of 52 · 51). */
const TWO_CARDS: readonly [string, number][] = [
  ['they are the same suit', 52 * 12],
  ['they are the same rank', 52 * 3],
  ['both are red', 26 * 25],
  ['one is red and one is black', 2 * 26 * 26],
  ['both are hearts', 13 * 12],
  ['both are face cards (J, Q or K)', 12 * 11],
  ['at least one is a heart', 52 * 51 - 39 * 38],
];
const URN2 = ['both red', 'one of each colour', 'at least one red'];
const URN3 = ['all three red', 'not all one colour', 'at least one red'];

export const TEMPLATES: readonly Template[] = [
  {
    id: 'sum2-eq',
    setting: 'dice',
    params: range(2, 12).map((s) => [s]),
    text: ([s]) => `${TWO_DICE} the sum is exactly ${s}.`,
    prob: ([s]) => dice(2, (x) => x === s),
  },
  {
    id: 'sum2-ge',
    setting: 'dice',
    params: range(3, 12).map((s) => [s]),
    text: ([s]) => `${TWO_DICE} the sum is ${s} or more.`,
    prob: ([s = 0]) => dice(2, (x) => x >= s),
  },
  {
    id: 'sum2-le',
    setting: 'dice',
    params: range(2, 11).map((s) => [s]),
    text: ([s]) => `${TWO_DICE} the sum is ${s} or less.`,
    prob: ([s = 0]) => dice(2, (x) => x <= s),
  },
  {
    id: 'sum3-eq',
    setting: 'dice',
    params: range(3, 18).map((s) => [s]),
    text: ([s]) => `${THREE_DICE} the sum is exactly ${s}.`,
    prob: ([s]) => dice(3, (x) => x === s),
  },
  {
    id: 'sum3-ge',
    setting: 'dice',
    params: range(4, 18).map((s) => [s]),
    text: ([s]) => `${THREE_DICE} the sum is ${s} or more.`,
    prob: ([s = 0]) => dice(3, (x) => x >= s),
  },
  {
    id: 'sum3-le',
    setting: 'dice',
    params: range(3, 17).map((s) => [s]),
    text: ([s]) => `${THREE_DICE} the sum is ${s} or less.`,
    prob: ([s = 0]) => dice(3, (x) => x <= s),
  },
  {
    id: 'six-some',
    setting: 'dice',
    params: range(2, 7).map((n) => [n]),
    text: ([n = 0]) => `${rolls(n)} at least one six.`,
    prob: ([n = 0]) => sub(ONE, pow(5, 6, n)),
  },
  {
    id: 'six-none',
    setting: 'dice',
    params: range(2, 7).map((n) => [n]),
    text: ([n = 0]) => `${rolls(n)} no six at all.`,
    prob: ([n = 0]) => pow(5, 6, n),
  },
  {
    id: 'dice-distinct',
    setting: 'dice',
    params: range(2, 6).map((n) => [n]),
    text: ([n = 0]) => `${rolls(n)} all ${n} numbers are different.`,
    prob: ([n = 0]) =>
      rat(
        range(0, n - 1).reduce((acc, i) => acc * BigInt(6 - i), 1n),
        6n ** BigInt(n),
      ),
  },
  {
    id: 'three-dice-match',
    setting: 'dice',
    params: one([2], [3]),
    // Exactly two: choose the pair's places (3), its value (6), the odd one out (5).
    text: ([k]) =>
      k === 2 ? `${THREE_DICE} exactly two of them match.` : `${THREE_DICE} all three match.`,
    prob: ([k]) => (k === 2 ? rat(3 * 6 * 5, 216) : rat(6, 216)),
  },
  {
    id: 'product-multiple',
    setting: 'dice',
    params: one([2], [3], [5]),
    text: ([k]) =>
      k === 2
        ? `${TWO_DICE} their product is even.`
        : `${TWO_DICE} their product is a multiple of ${k}.`,
    // For a prime k: unless one of the dice is a multiple of k.
    prob: ([k = 1]) => sub(ONE, pow(6 - Math.floor(6 / k), 6, 2)),
  },
  {
    id: 'product-gt',
    setting: 'dice',
    params: [4, 6, 8, 10, 12, 15, 18, 20, 24].map((m) => [m]),
    text: ([m]) => `${TWO_DICE} their product is more than ${m}.`,
    // For each first die a, the second must exceed m / a.
    prob: ([m = 0]) =>
      rat(
        range(1, 6).reduce((acc, a) => acc + (6 - Math.min(6, Math.floor(m / a))), 0),
        36,
      ),
  },
  {
    id: 'max2-eq',
    setting: 'dice',
    params: range(2, 6).map((m) => [m]),
    text: ([m]) => `${TWO_DICE} the higher of the two numbers is ${m}.`,
    prob: ([m = 0]) => rat(2 * m - 1, 36),
  },
  {
    id: 'min2-eq',
    setting: 'dice',
    params: range(1, 5).map((m) => [m]),
    text: ([m]) => `${TWO_DICE} the lower of the two numbers is ${m}.`,
    prob: ([m = 0]) => rat(13 - 2 * m, 36),
  },
  {
    id: 'diff2-eq',
    setting: 'dice',
    params: range(0, 5).map((d) => [d]),
    text: ([d]) =>
      d === 0
        ? `${TWO_DICE} both show the same number.`
        : `${TWO_DICE} they differ by exactly ${d}.`,
    prob: ([d = 0]) => rat(d === 0 ? 6 : 2 * (6 - d), 36),
  },
  {
    id: 'heads-exactly',
    setting: 'coins',
    params: range(2, 10).flatMap((n) => range(0, n).map((k) => [n, k])),
    text: ([n = 0, k]) =>
      k === 0
        ? `${flips(n)} no heads at all.`
        : `${flips(n)} exactly ${k} head${k === 1 ? '' : 's'}.`,
    prob: ([n = 0, k = 0]) => rat(choose(n, k), 2n ** BigInt(n)),
  },
  {
    id: 'heads-at-least',
    setting: 'coins',
    params: range(2, 10).flatMap((n) => range(1, n).map((k) => [n, k])),
    text: ([n = 0, k]) =>
      k === n ? `${flips(n)} heads every time.` : `${flips(n)} ${k} or more heads.`,
    prob: ([n = 0, k = 0]) => binomTail(n, (h) => h >= k),
  },
  {
    id: 'no-hh',
    setting: 'coins',
    params: range(3, 10).map((n) => [n]),
    text: ([n = 0]) => `${flips(n)} never two heads in a row.`,
    // Sequences with no two heads running are counted by the Fibonacci numbers.
    prob: ([n = 0]) => rat(fib(n + 2), 2n ** BigInt(n)),
  },
  {
    id: 'first-head',
    setting: 'coins',
    params: range(2, 7).map((k) => [k]),
    text: ([k]) => `A coin is flipped until it lands heads: that takes ${k} flips or more.`,
    prob: ([k = 0]) => pow(1, 2, k - 1),
  },
  {
    id: 'more-heads',
    setting: 'coins',
    params: range(2, 10).map((n) => [n]),
    text: ([n = 0]) => `${flips(n)} more heads than tails.`,
    prob: ([n = 0]) => binomTail(n, (h) => 2 * h > n),
  },
  {
    id: 'two-cards',
    setting: 'cards',
    params: TWO_CARDS.map((_, i) => [i]),
    text: ([i = 0]) => `Two cards are drawn from a shuffled deck: ${TWO_CARDS[i]?.[0]}.`,
    prob: ([i = 0]) => rat(TWO_CARDS[i]?.[1] ?? 0, 52 * 51),
  },
  {
    id: 'card-higher',
    setting: 'cards',
    params: one([0]),
    text: () => 'Two cards are drawn from a shuffled deck: the second outranks the first.',
    // Different ranks (48 of 51), then either order is as likely.
    prob: () => rat(48, 51 * 2),
  },
  {
    id: 'aces-some',
    setting: 'cards',
    params: range(2, 10).map((k) => [k]),
    text: ([k = 0]) => `${dealt(k)} at least one is an ace.`,
    prob: ([k = 0]) => sub(ONE, hyper(4, 48, k, 0)),
  },
  {
    id: 'hearts-none',
    setting: 'cards',
    params: range(2, 10).map((k) => [k]),
    text: ([k = 0]) => `${dealt(k)} none of them is a heart.`,
    prob: ([k = 0]) => hyper(13, 39, k, 0),
  },
  {
    id: 'urn2',
    setting: 'urns',
    params: grid(range(1, 7), range(1, 7)).flatMap((rb) => [0, 1, 2].map((v) => [...rb, v])),
    text: ([r = 0, b = 0, v = 0]) => `${urn(r, b, 'two')} ${URN2[v]}.`,
    prob: ([r = 0, b = 0, v = 0]) =>
      v === 0 ? hyper(r, b, 2, 2) : v === 1 ? hyper(r, b, 2, 1) : sub(ONE, hyper(r, b, 2, 0)),
  },
  {
    id: 'urn3',
    setting: 'urns',
    params: grid(range(1, 7), range(1, 7))
      .filter(([r = 0, b = 0]) => r + b >= 4)
      .flatMap((rb) => [0, 1, 2].map((v) => [...rb, v])),
    text: ([r = 0, b = 0, v = 0]) => `${urn(r, b, 'three')} ${URN3[v]}.`,
    prob: ([r = 0, b = 0, v = 0]) =>
      v === 0
        ? hyper(r, b, 3, 3)
        : v === 1
          ? sub(sub(ONE, hyper(r, b, 3, 3)), hyper(r, b, 3, 0))
          : sub(ONE, hyper(r, b, 3, 0)),
  },
  {
    id: 'die-beats',
    setting: 'mixed',
    params: range(1, 4).map((d) => [d]),
    text: ([d]) =>
      d === 1
        ? `${TWO_DICE} the first shows more than the second.`
        : `${TWO_DICE} the first beats the second by ${d} or more.`,
    // Differences d to 5: 6 − k ways each.
    prob: ([d = 0]) => rat(((6 - d) * (7 - d)) / 2, 36),
  },
  {
    id: 'coin-die',
    setting: 'mixed',
    params: grid([0, 1], range(2, 6)),
    text: ([or, k]) =>
      `A coin is flipped and a die rolled: heads ${or ? 'or' : 'and'} a ${k} or higher.`,
    prob: ([or = 0, k = 0]) => {
      const both = rat(7 - k, 12);
      // Heads or high: 1 − tails and low.
      return or ? sub(ONE, rat(k - 1, 12)) : both;
    },
  },
];

const inRange = (p: Rational) => p.num * 50n >= p.den && p.num * 50n <= p.den * 49n;

/** Every event of every template whose probability is between 2% and 98%. */
export const LIBRARY: readonly EventCard[] = TEMPLATES.flatMap((t) =>
  t.params.map(
    (params): EventCard => ({
      key: `${t.id}:${params.join(',')}`,
      template: t.id,
      setting: t.setting,
      params,
      text: t.text(params),
      p: t.prob(params),
      pct: 0,
    }),
  ),
)
  .filter((e) => inRange(e.p))
  .map((e) => ({ ...e, pct: (Number(e.p.num) / Number(e.p.den)) * 100 }))
  .sort((a, b) => a.pct - b.pct);

export const libraryEvent = (key: string) => LIBRARY.find((e) => e.key === key) ?? null;
