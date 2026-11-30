/**
 * The chances a wager can win on, each with the words its card uses and its exact probability.
 * They come in five kinds, and a round deals its wagers from different kinds, so comparing them
 * means turning a die, a coin count or a card into a number first: a plain percentage, a "k in
 * n" chance, dice, coins and a deck. Every probability here is recomputed by enumeration in
 * `logic.test.ts`.
 */

export const CHANCE_KINDS = ['percent', 'odds', 'dice', 'coins', 'cards'] as const;
export type ChanceKind = (typeof CHANCE_KINDS)[number];

export interface Chance {
  /** Unique: the template and its parameters. */
  key: string;
  template: string;
  params: readonly number[];
  kind: ChanceKind;
  /** The end of the card's sentence: "if two dice sum to 7". */
  text: string;
  /** The probability, `num / den` in lowest terms. */
  num: number;
  den: number;
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

const choose = (n: number, k: number) => {
  let c = 1;
  for (let i = 0; i < k; i++) c = (c * (n - i)) / (i + 1);
  return c;
};

/** Ways two dice make each sum, 2 to 12. */
const twoDiceWays = (s: number) => (s < 2 || s > 12 ? 0 : 6 - Math.abs(s - 7));

interface Template {
  id: string;
  kind: ChanceKind;
  params: readonly (readonly number[])[];
  text: (p: readonly number[]) => string;
  /** The probability as hits over a total. */
  odds: (p: readonly number[]) => readonly [number, number];
}

/** "an 8 in 10 chance", "an 11 in 12", "an 80%": the article as the number is said. */
const article = (n: number) => (/^8/.test(String(n)) || n === 11 || n === 18 ? 'an' : 'a');

/** Small counts in words: "if three coins all land heads". */
const words = (n: number) => ['', 'one', 'two', 'three', 'four', 'five', 'six'][n] ?? String(n);

const range = (lo: number, hi: number, step = 1) => {
  const out: number[] = [];
  for (let x = lo; x <= hi; x += step) out.push(x);
  return out;
};

const CARD_EVENTS = [
  { text: 'if a card drawn is a heart', hits: 13 },
  { text: 'if a card drawn is red', hits: 26 },
  { text: 'if a card drawn is an ace', hits: 4 },
  { text: 'if a card drawn is a face card (J, Q, K)', hits: 12 },
  { text: 'if a card drawn is a heart or a face card', hits: 22 },
  { text: 'if a card drawn is not a heart', hits: 39 },
  { text: 'if a card drawn is a 10, J, Q, K or ace', hits: 20 },
  { text: 'if a card drawn is a red face card', hits: 6 },
  { text: 'if a card drawn is a 2 to 10', hits: 36 },
  { text: 'if a card drawn is an ace or a king', hits: 8 },
  { text: 'if a card drawn is not a face card', hits: 40 },
  { text: 'if a card drawn is a spade or an ace', hits: 16 },
] as const;

/** Two cards from a full deck, without replacement: the ordered pairs that win, of 52 · 51. */
const TWO_CARD_EVENTS = [
  { text: 'if two cards drawn are both red', hits: 26 * 25 },
  { text: 'if two cards drawn are both hearts', hits: 13 * 12 },
  { text: 'if two cards drawn are the same suit', hits: 52 * 12 },
  { text: 'if two cards drawn are a pair', hits: 52 * 3 },
  { text: 'if two cards drawn include an ace', hits: 52 * 51 - 48 * 47 },
  { text: 'if two cards drawn are not both red', hits: 52 * 51 - 26 * 25 },
  { text: 'if two cards drawn are different suits', hits: 52 * 39 },
] as const;

export const CHANCE_TEMPLATES: readonly Template[] = [
  {
    id: 'percent',
    kind: 'percent',
    params: range(5, 95, 5).map((k) => [k]),
    text: ([k = 0]) => `with ${article(k)} ${k}% chance`,
    odds: ([k = 0]) => [k, 100],
  },
  {
    id: 'in',
    kind: 'odds',
    params: [3, 4, 5, 6, 8, 10, 12].flatMap((n) =>
      range(1, n - 1)
        .filter((k) => gcd(k, n) === 1)
        .map((k) => [k, n]),
    ),
    text: ([k = 0, n]) => `with ${article(k)} ${k} in ${n} chance`,
    odds: ([k = 0, n = 1]) => [k, n],
  },
  {
    id: 'die-at-least',
    kind: 'dice',
    params: range(2, 5).map((k) => [k]),
    text: ([k]) => `if a die shows ${k} or more`,
    odds: ([k = 0]) => [7 - k, 6],
  },
  {
    id: 'die-six',
    kind: 'dice',
    params: [[]],
    text: () => 'if a die shows a six',
    odds: () => [1, 6],
  },
  {
    id: 'sum2-eq',
    kind: 'dice',
    params: range(2, 12).map((s) => [s]),
    text: ([s]) => `if two dice sum to ${s}`,
    odds: ([s = 0]) => [twoDiceWays(s), 36],
  },
  {
    id: 'sum2-ge',
    kind: 'dice',
    params: range(4, 11).map((s) => [s]),
    text: ([s]) => `if two dice sum to ${s} or more`,
    odds: ([s = 0]) => [range(s, 12).reduce((a, x) => a + twoDiceWays(x), 0), 36],
  },
  {
    id: 'doubles',
    kind: 'dice',
    params: [[]],
    text: () => 'if two dice show a double',
    odds: () => [6, 36],
  },
  {
    id: 'six-some',
    kind: 'dice',
    params: [[2], [3]],
    text: ([n]) => `if ${words(n ?? 0)} dice show at least one six`,
    odds: ([n = 0]) => [6 ** n - 5 ** n, 6 ** n],
  },
  {
    id: 'six-none',
    kind: 'dice',
    params: [[2], [3]],
    text: ([n]) => `if ${words(n ?? 0)} dice show no six`,
    odds: ([n = 0]) => [5 ** n, 6 ** n],
  },
  {
    id: 'heads-all',
    kind: 'coins',
    params: range(2, 5).map((n) => [n]),
    text: ([n]) => `if ${words(n ?? 0)} coins all land heads`,
    odds: ([n = 0]) => [1, 2 ** n],
  },
  {
    id: 'heads-some',
    kind: 'coins',
    params: range(2, 4).map((n) => [n]),
    text: ([n]) => `if ${words(n ?? 0)} coins show at least one head`,
    odds: ([n = 0]) => [2 ** n - 1, 2 ** n],
  },
  {
    id: 'heads-exactly',
    kind: 'coins',
    params: range(3, 6).flatMap((n) => range(1, n - 1).map((k) => [n, k])),
    text: ([n, k]) => `if ${words(n ?? 0)} coins show exactly ${k} head${k === 1 ? '' : 's'}`,
    odds: ([n = 0, k = 0]) => [choose(n, k), 2 ** n],
  },
  {
    id: 'heads-at-least',
    kind: 'coins',
    params: range(4, 6).flatMap((n) => range(2, n - 1).map((k) => [n, k])),
    text: ([n, k]) => `if ${words(n ?? 0)} coins show ${k} or more heads`,
    odds: ([n = 0, k = 0]) => [range(k, n).reduce((a, j) => a + choose(n, j), 0), 2 ** n],
  },
  {
    id: 'card',
    kind: 'cards',
    params: CARD_EVENTS.map((_, i) => [i]),
    text: ([i = 0]) => CARD_EVENTS[i]?.text ?? '',
    odds: ([i = 0]) => [CARD_EVENTS[i]?.hits ?? 0, 52],
  },
  {
    id: 'two-cards',
    kind: 'cards',
    params: TWO_CARD_EVENTS.map((_, i) => [i]),
    text: ([i = 0]) => TWO_CARD_EVENTS[i]?.text ?? '',
    odds: ([i = 0]) => [TWO_CARD_EVENTS[i]?.hits ?? 0, 52 * 51],
  },
];

/** Every chance of every template, in lowest terms. */
export const CHANCES: readonly Chance[] = CHANCE_TEMPLATES.flatMap((t) =>
  t.params.map((params) => {
    const [hits, total] = t.odds(params);
    const g = gcd(hits, total);
    return {
      key: `${t.id}:${params.join(',')}`,
      template: t.id,
      params,
      kind: t.kind,
      text: t.text(params),
      num: hits / g,
      den: total / g,
    };
  }),
);

export const CHANCES_BY_KIND: Record<ChanceKind, readonly Chance[]> = {
  percent: CHANCES.filter((c) => c.kind === 'percent'),
  odds: CHANCES.filter((c) => c.kind === 'odds'),
  dice: CHANCES.filter((c) => c.kind === 'dice'),
  coins: CHANCES.filter((c) => c.kind === 'coins'),
  cards: CHANCES.filter((c) => c.kind === 'cards'),
};
