/**
 * Fair stake, in the browser: the bets of a run (from its seed), marking, the run as a pure
 * reducer, and what the review says.
 *
 * A bet is an event from a fixed catalog over one or two fair dice, one or two cards from a
 * shuffled 52-card deck, and a fair coin, with its probability counted exactly here (by formula:
 * the tests count the same events by enumerating their outcomes), and a payout. The fair stake is
 * payout × p / (1 − p): the payout times the favourable outcomes over the unfavourable ones. Each
 * payout is drawn among those that make that a whole number of cents, mostly a whole number of
 * dollars, so the answer is exact and the marking can be too. Events with p = 1/2 are left out
 * (the stake is the payout: nothing to work out), and no event comes up twice in a run.
 */
import {
  FAIR_STAKE_ANSWER_MAX,
  FAIR_STAKE_FAMILIES,
  type FairStakeBet,
  type FairStakeFamily,
  type FairStakeResult,
  fairStakeCents,
  fairStakeMark,
  fairStakeMode,
  fairStakeParse,
  fairStakeProbability,
  fairStakeScore,
  fairStakeText,
  fairStakeTotals,
} from '@ipp/contracts';
import { NOT_A_NUMBER, type Verdict } from '@/features/drill/logic';
import { COUNTDOWN_MS, countdownDigit } from '../shell/logic';
import { Rng } from '../shell/rng';

// ---------------------------------------------------------------- the events

/**
 * What an event says, in a form the tests can check by enumeration: the face of one die; the two
 * faces of two dice; one card or an unordered pair of cards; heads among n flips; the flip of the
 * first head.
 */
export type StakeRule =
  | { on: 'die'; test: 'face'; k: number }
  | { on: 'die'; test: 'at-least' | 'at-most'; k: number }
  | { on: 'dice'; test: 'sum' | 'sum-at-least' | 'sum-at-most' | 'higher' | 'differ'; k: number }
  | { on: 'dice'; test: 'double' | 'a-six' | 'no-six' | 'both-odd' }
  | {
      on: 'card';
      test:
        | 'heart'
        | 'ace'
        | 'face'
        | 'red-king'
        | 'ace-of-spades'
        | 'heart-or-king'
        | 'red-face'
        | 'number'
        | 'king-or-queen'
        | 'not-heart'
        | 'ten-or-higher';
    }
  | {
      on: 'cards';
      test:
        | 'both-hearts'
        | 'both-aces'
        | 'pair'
        | 'same-suit'
        | 'both-red'
        | 'one-each'
        | 'both-face'
        | 'an-ace'
        | 'no-face';
    }
  | { on: 'coins'; n: number; test: 'exactly' | 'at-least'; k: number }
  | { on: 'coins'; n: number; test: 'all-heads' | 'all-same' }
  | { on: 'until-heads'; k: number };

export interface StakeEvent {
  family: FairStakeFamily;
  rule: StakeRule;
  /** What is done, above the event: `Two dice are rolled`. */
  setup: string;
  /** The event, the question's large line: `The sum is 7`. */
  text: string;
  /** Both in one line, for the result and the review: `Two dice: the sum is 7`. */
  line: string;
  /** The probability, in lowest terms. */
  num: number;
  den: number;
}

export const FAMILY_LABEL: Record<FairStakeFamily, string> = {
  'one-die': 'One die',
  'two-dice': 'Two dice',
  'one-card': 'One card',
  'two-cards': 'Two cards',
  coins: 'Coins',
};

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
const choose = (n: number, k: number): number => {
  let c = 1;
  for (let i = 1; i <= k; i++) c = (c * (n - k + i)) / i;
  return c;
};
/** Ways two dice make a sum of s. */
const sumWays = (s: number) => Math.max(0, 6 - Math.abs(s - 7));

/** The event's favourable outcomes over all of them, by counting (not reduced). */
function counted(rule: StakeRule): [number, number] {
  switch (rule.on) {
    case 'die':
      if (rule.test === 'face') return [1, 6];
      return [rule.test === 'at-least' ? 7 - rule.k : rule.k, 6];
    case 'dice':
      switch (rule.test) {
        case 'sum':
          return [sumWays(rule.k), 36];
        case 'sum-at-least': {
          let w = 0;
          for (let s = rule.k; s <= 12; s++) w += sumWays(s);
          return [w, 36];
        }
        case 'sum-at-most': {
          let w = 0;
          for (let s = 2; s <= rule.k; s++) w += sumWays(s);
          return [w, 36];
        }
        // The higher is k: both at most k, less both at most k − 1.
        case 'higher':
          return [rule.k * rule.k - (rule.k - 1) * (rule.k - 1), 36];
        // (1, 1 + d) to (6 − d, 6), either way round.
        case 'differ':
          return [2 * (6 - rule.k), 36];
        case 'double':
          return [6, 36];
        case 'a-six':
          return [36 - 25, 36];
        case 'no-six':
          return [25, 36];
        case 'both-odd':
          return [9, 36];
      }
      break;
    case 'card': {
      const ways: Record<typeof rule.test, number> = {
        heart: 13,
        ace: 4,
        face: 12,
        'red-king': 2,
        'ace-of-spades': 1,
        'heart-or-king': 13 + 4 - 1,
        'red-face': 6,
        number: 9 * 4,
        'king-or-queen': 8,
        'not-heart': 39,
        'ten-or-higher': 5 * 4,
      };
      return [ways[rule.test], 52];
    }
    case 'cards': {
      const all = choose(52, 2);
      const ways: Record<typeof rule.test, number> = {
        'both-hearts': choose(13, 2),
        'both-aces': choose(4, 2),
        pair: 13 * choose(4, 2),
        'same-suit': 4 * choose(13, 2),
        'both-red': choose(26, 2),
        'one-each': 26 * 26,
        'both-face': choose(12, 2),
        'an-ace': all - choose(48, 2),
        'no-face': choose(40, 2),
      };
      return [ways[rule.test], all];
    }
    case 'coins': {
      const all = 2 ** rule.n;
      if (rule.test === 'exactly') return [choose(rule.n, rule.k), all];
      if (rule.test === 'at-least') {
        let w = 0;
        for (let h = rule.k; h <= rule.n; h++) w += choose(rule.n, h);
        return [w, all];
      }
      return [rule.test === 'all-heads' ? 1 : 2, all];
    }
    case 'until-heads':
      return [1, 2 ** rule.k];
  }
  throw new Error('unreachable');
}

const DIE = 'A die is rolled';
const DICE = 'Two dice are rolled';
const CARD = 'A card is drawn from a shuffled 52-card deck';
const CARDS = 'Two cards are drawn from a shuffled 52-card deck';
const flips = (n: number) => `A fair coin is flipped ${n} times`;
const UNTIL = 'A fair coin is flipped until it lands heads';

const CARD_TEXT: Record<Extract<StakeRule, { on: 'card' }>['test'], string> = {
  heart: 'It is a heart',
  ace: 'It is an ace',
  face: 'It is a jack, queen or king',
  'red-king': 'It is a red king',
  'ace-of-spades': 'It is the ace of spades',
  'heart-or-king': 'It is a heart or a king',
  'red-face': 'It is a red jack, queen or king',
  number: 'It is a 2, 3, … or 10',
  'king-or-queen': 'It is a king or a queen',
  'not-heart': 'It is not a heart',
  'ten-or-higher': 'It is a 10, jack, queen, king or ace',
};

const CARDS_TEXT: Record<Extract<StakeRule, { on: 'cards' }>['test'], string> = {
  'both-hearts': 'Both are hearts',
  'both-aces': 'Both are aces',
  pair: 'They are the same rank',
  'same-suit': 'They are the same suit',
  'both-red': 'Both are red',
  'one-each': 'One is red and one is black',
  'both-face': 'Both are jacks, queens or kings',
  'an-ace': 'At least one is an ace',
  'no-face': 'Neither is a jack, queen or king',
};

function eventOf(
  family: FairStakeFamily,
  rule: StakeRule,
  setup: string,
  text: string,
): StakeEvent {
  const [w, all] = counted(rule);
  const g = gcd(w, all);
  const short =
    rule.on === 'coins'
      ? `${rule.n} flips`
      : rule.on === 'until-heads'
        ? 'Flips until heads'
        : FAMILY_LABEL[family];
  return {
    family,
    rule,
    setup,
    text,
    line: `${short}: ${text.charAt(0).toLowerCase()}${text.slice(1)}`,
    num: w / g,
    den: all / g,
  };
}

/** Every event a bet can be on; p = 1/2 left out. */
export function stakeCatalog(): StakeEvent[] {
  const out: StakeEvent[] = [];
  const add = (family: FairStakeFamily, rule: StakeRule, setup: string, text: string) =>
    out.push(eventOf(family, rule, setup, text));

  for (const k of [1, 6]) add('one-die', { on: 'die', test: 'face', k }, DIE, `It shows a ${k}`);
  add('one-die', { on: 'die', test: 'at-least', k: 3 }, DIE, 'It shows 3 or more');
  add('one-die', { on: 'die', test: 'at-least', k: 5 }, DIE, 'It shows 5 or 6');
  add('one-die', { on: 'die', test: 'at-most', k: 2 }, DIE, 'It shows 1 or 2');
  add('one-die', { on: 'die', test: 'at-most', k: 4 }, DIE, 'It shows 4 or less');

  for (let s = 2; s <= 12; s++)
    add('two-dice', { on: 'dice', test: 'sum', k: s }, DICE, `The sum is ${s}`);
  for (const s of [8, 9, 10, 11])
    add('two-dice', { on: 'dice', test: 'sum-at-least', k: s }, DICE, `The sum is ${s} or more`);
  for (const s of [3, 4, 5, 6])
    add('two-dice', { on: 'dice', test: 'sum-at-most', k: s }, DICE, `The sum is ${s} or less`);
  for (let k = 2; k <= 6; k++)
    add('two-dice', { on: 'dice', test: 'higher', k }, DICE, `The higher of the two is ${k}`);
  for (let d = 1; d <= 5; d++)
    add('two-dice', { on: 'dice', test: 'differ', k: d }, DICE, `They differ by exactly ${d}`);
  add('two-dice', { on: 'dice', test: 'double' }, DICE, 'Both show the same number');
  add('two-dice', { on: 'dice', test: 'a-six' }, DICE, 'At least one shows a 6');
  add('two-dice', { on: 'dice', test: 'no-six' }, DICE, 'Neither shows a 6');
  add('two-dice', { on: 'dice', test: 'both-odd' }, DICE, 'Both show odd numbers');

  for (const test of Object.keys(CARD_TEXT) as (keyof typeof CARD_TEXT)[])
    add('one-card', { on: 'card', test }, CARD, CARD_TEXT[test]);
  for (const test of Object.keys(CARDS_TEXT) as (keyof typeof CARDS_TEXT)[])
    add('two-cards', { on: 'cards', test }, CARDS, CARDS_TEXT[test]);

  for (let n = 2; n <= 6; n++) {
    for (let k = 1; k < n; k++)
      add(
        'coins',
        { on: 'coins', n, test: 'exactly', k },
        flips(n),
        k === 1 ? 'Exactly one head' : `Exactly ${k} heads`,
      );
    for (let k = 1; k < n && n <= 5; k++)
      add(
        'coins',
        { on: 'coins', n, test: 'at-least', k },
        flips(n),
        k === 1 ? 'At least one head' : `At least ${k} heads`,
      );
    add(
      'coins',
      { on: 'coins', n, test: 'all-heads' },
      flips(n),
      n === 2 ? 'Both land heads' : `All ${n} land heads`,
    );
    if (n >= 3 && n <= 5)
      add('coins', { on: 'coins', n, test: 'all-same' }, flips(n), `All ${n} land the same way`);
  }
  for (let k = 2; k <= 5; k++)
    add('coins', { on: 'until-heads', k }, UNTIL, `The first head is on flip ${k}`);

  return out.filter((e) => !(e.num === 1 && e.den === 2));
}

/** Built once: the catalog is the same for every run. */
export const STAKE_EVENTS: readonly StakeEvent[] = stakeCatalog();

// ---------------------------------------------------------------- the bets

export interface StakeBet {
  index: number;
  event: StakeEvent;
  /** Won when the event happens, whole dollars. */
  payout: number;
  /** The fair stake in cents, and as written (`6`, `7.50`). */
  cents: number;
  stake: string;
}

/** How often a run draws from each family (two dice and coins have the most events). */
export const FAMILY_WEIGHTS: readonly (readonly [FairStakeFamily, number])[] = [
  ['one-die', 1],
  ['two-dice', 3],
  ['one-card', 2],
  ['two-cards', 2],
  ['coins', 3],
];
/** A family is not drawn more than this many times running. */
export const MAX_FAMILY_STREAK = 2;
/** Payouts a bet offers, whole dollars. */
export const PAYOUT_MIN = 2;
export const PAYOUT_MAX = 400;
/** Fair stakes a bet may have, in cents. */
export const STAKE_MIN_CENTS = 50;
export const STAKE_MAX_CENTS = 1_500_00;
/** Share of bets whose stake is a whole number of dollars, where the event allows one. */
export const WHOLE_SHARE = 0.75;

/** The payouts that give the event a clean stake in bounds, and which of them a whole one. */
export function payoutsFor(e: Pick<StakeEvent, 'num' | 'den'>): { all: number[]; whole: number[] } {
  const all: number[] = [];
  const whole: number[] = [];
  for (let p = PAYOUT_MIN; p <= PAYOUT_MAX; p++) {
    const cents = fairStakeCents(p, e.num, e.den);
    if (cents === null || cents < STAKE_MIN_CENTS || cents > STAKE_MAX_CENTS) continue;
    all.push(p);
    if (cents % 100 === 0) whole.push(p);
  }
  return { all, whole };
}

const PAYOUTS = new Map(STAKE_EVENTS.map((e) => [e, payoutsFor(e)]));

/** The bets of a run: a function of the mode and the seed alone. */
export function buildBets(mode: string, seed: number): StakeBet[] {
  const m = fairStakeMode(mode);
  const rng = new Rng(seed);
  const used = new Set<StakeEvent>();
  const out: StakeBet[] = [];
  for (let index = 0; index < m.bets; index++) {
    const prev = out.slice(-MAX_FAMILY_STREAK).map((b) => b.event.family);
    const streak =
      prev.length === MAX_FAMILY_STREAK && prev.every((f) => f === prev[0]) ? prev[0] : null;
    const left = (f: FairStakeFamily) => STAKE_EVENTS.some((e) => e.family === f && !used.has(e));
    const family = rng.weighted(FAMILY_WEIGHTS.filter(([f]) => f !== streak && left(f)));
    const event = rng.pick(STAKE_EVENTS.filter((e) => e.family === family && !used.has(e)));
    used.add(event);
    const { all, whole } = PAYOUTS.get(event) ?? { all: [], whole: [] };
    const payout = rng.pick(whole.length > 0 && rng.chance(WHOLE_SHARE) ? whole : all);
    const cents = fairStakeCents(payout, event.num, event.den) ?? 0;
    out.push({ index, event, payout, cents, stake: fairStakeText(cents) });
  }
  return out;
}

// ---------------------------------------------------------------- marking

const PERCENT = 'An amount, not a percentage';

/** The contract's marking, and why text that is not a stake is not taken. */
export function markStake(bet: StakeBet, typed: string): Verdict {
  const s = typed.trim();
  if (!s) return { outcome: 'empty' };
  if (fairStakeParse(s) === null)
    return { outcome: 'invalid', note: s.includes('%') ? PERCENT : NOT_A_NUMBER };
  return { outcome: fairStakeMark({ stake: bet.stake, given: s }) === 'right' ? 'right' : 'wrong' };
}

/** Dollars as the screen writes them: `$30`, `$7.50`. */
export const dollars = (text: string) => `$${text}`;

/** p/(1 − p) of a probability written `n/d`, in lowest terms: `1/5`, `31`. */
export function oddsOf(p: string): string {
  const [n, d] = fairStakeProbability(p);
  const g = gcd(n, d - n);
  const a = n / g;
  const b = (d - n) / g;
  return b === 1 ? String(a) : `${a}/${b}`;
}

/** The working of a bet: `p = 1/6, p/(1 − p) = 1/5, $30 × 1/5 = $6`. */
export function workedStake(b: Pick<FairStakeBet, 'p' | 'payout' | 'stake'>): string {
  const odds = oddsOf(b.p);
  return `p = ${b.p}, p/(1 − p) = ${odds}, ${dollars(String(b.payout))} × ${odds} = ${dollars(b.stake)}`;
}

// ---------------------------------------------------------------- the run

export type Outcome = 'right' | 'wrong' | 'skipped';

export interface StakeAnswer {
  index: number;
  outcome: Outcome;
  /** The text typed; null for a skip. */
  given: string | null;
  /** Time on the bet, ms. */
  ms: number;
}

export interface RunState {
  mode: string;
  seed: number;
  bets: StakeBet[];
  clockMs: number;
  phase: 'countdown' | 'running' | 'over';
  /** When the countdown began. */
  phaseAt: number;
  /** The countdown's digit. */
  frame: number;
  /** When the first bet was shown (the end of the countdown). */
  startedAt: number | null;
  shownAt: number;
  /** The whole seconds the clock shows; a tick that leaves them returns the same state. */
  seconds: number;
  index: number;
  draft: string;
  /** Why the last Enter was not taken; `count` grows so the field shakes again each time. */
  invalid: { note: string; count: number } | null;
  answers: StakeAnswer[];
  endedBy: 'done' | 'time' | 'stop' | null;
  playedMs: number;
}

export type RunAction =
  | { type: 'tick'; now: number }
  | { type: 'edit'; text: string }
  | { type: 'submit'; now: number }
  | { type: 'skip'; now: number }
  | { type: 'stop'; now: number };

/** What the field holds at most (the result keeps no more of it). */
export const DRAFT_MAX = FAIR_STAKE_ANSWER_MAX;

export function initRun(mode: string, seed: number, now: number): RunState {
  const m = fairStakeMode(mode);
  return {
    mode,
    seed,
    bets: buildBets(mode, seed),
    clockMs: m.clockMs,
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

export const currentBet = (s: RunState): StakeBet | null =>
  s.phase === 'running' ? (s.bets[s.index] ?? null) : null;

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
  return next.index >= s.bets.length ? over(next, 'done', now - (s.startedAt ?? now)) : next;
}

export function runReducer(s: RunState, a: RunAction): RunState {
  if (s.phase === 'over') return s;
  if (a.type === 'edit') {
    if (s.phase !== 'running') return s;
    return { ...s, draft: a.text.slice(0, DRAFT_MAX), invalid: null };
  }
  const t = clock(s, a.now);
  if (t.phase === 'over') return t;
  if (t.phase === 'countdown') {
    if (a.type === 'stop') return over(t, 'stop', 0);
    const digit = countdownDigit(a.now - t.phaseAt) ?? 1;
    return digit === t.frame ? t : { ...t, frame: digit };
  }
  const bet = t.bets[t.index];
  if (!bet) return t;
  switch (a.type) {
    case 'tick': {
      const seconds = Math.ceil(remainingMs(t, a.now) / 1000);
      return seconds === t.seconds && t === s ? s : { ...t, seconds };
    }
    case 'stop':
      return over(t, 'stop', a.now - (t.startedAt ?? a.now));
    case 'skip':
      return advance(t, 'skipped', null, a.now);
    case 'submit': {
      const v = markStake(bet, t.draft);
      if (v.outcome === 'empty') return t;
      if (v.outcome === 'invalid')
        return { ...t, invalid: { note: v.note, count: (t.invalid?.count ?? 0) + 1 } };
      return advance(t, v.outcome, t.draft.trim(), a.now);
    }
  }
}

export const runCounts = (s: Pick<RunState, 'answers'>) => ({
  right: s.answers.filter((x) => x.outcome === 'right').length,
  wrong: s.answers.filter((x) => x.outcome === 'wrong').length,
  skipped: s.answers.filter((x) => x.outcome === 'skipped').length,
});

/** The score the screen shows: the contract's, of the answers so far. */
export const runScore = (s: Pick<RunState, 'answers'>) => fairStakeScore(runCounts(s));

/** What the run reports: null when it ended before a bet was answered or skipped. */
export function resultOf(s: RunState): FairStakeResult | null {
  if (s.answers.length === 0 || s.endedBy === null) return null;
  const bets: FairStakeBet[] = [];
  for (const x of s.answers) {
    const b = s.bets[x.index];
    if (!b) continue;
    bets.push({
      family: b.event.family,
      event: b.event.line,
      p: `${b.event.num}/${b.event.den}`,
      payout: b.payout,
      stake: b.stake,
      given: x.given,
      ms: x.ms,
    });
  }
  return { bets, endedBy: s.endedBy, playedMs: s.playedMs };
}

// ---------------------------------------------------------------- the review

const ODDS_TIP =
  'The fair stake is the payout times p/(1 − p), which is the favourable outcomes over the unfavourable ones: a sum of 7 has 6 ways in 36, so a $30 payout is worth 30 × 6/30 = $6.';

const FAMILY_TIP: Record<FairStakeFamily, string> = {
  'one-die': 'One die has six faces: 5 or 6 is 2 ways to 4, so the stake is half the payout.',
  'two-dice':
    'Two dice have 36 outcomes: a sum of s has 6 − |s − 7| of them, at least one 6 has 11, a double 6.',
  'one-card':
    'Count cards out of 52: 13 to a suit, 4 to a rank, 12 jacks, queens and kings; a heart or a king is 13 + 4 − 1 = 16.',
  'two-cards':
    'Two cards without replacement: the second is out of 51, so both hearts is 13/52 × 12/51 = 1/17, and the same rank is 3/51.',
  coins:
    'n flips have 2ⁿ outcomes and exactly k heads takes C(n, k) of them: 2 heads in 4 flips is 6 of 16, so the odds are 6/10.',
};

export interface FamilyReview {
  family: FairStakeFamily;
  right: number;
  wrong: number;
  skipped: number;
  total: number;
  /** Mean seconds a bet. */
  meanSec: number;
  /** right / (right + wrong); null when none was answered. */
  accuracy: number | null;
}

export interface MissedBet extends FairStakeBet {
  mark: 'wrong' | 'skipped';
  /** p/(1 − p) in lowest terms. */
  odds: string;
  worked: string;
}

export interface StakeReview {
  right: number;
  wrong: number;
  skipped: number;
  score: number;
  bets: number;
  /** Bets answered or skipped. */
  reached: number;
  /** Seconds a bet reached; null before any. */
  paceSec: number | null;
  /** The pace that finishes the test on the clock. */
  targetSec: number;
  byFamily: FamilyReview[];
  missed: MissedBet[];
  standing: string;
  advice: string[];
}

const secs = (x: number) => `${x.toFixed(1)} s`;

export function reviewOf(r: FairStakeResult, mode: string): StakeReview {
  const m = fairStakeMode(mode);
  const t = fairStakeTotals(r);
  const score = fairStakeScore(t);
  const byFamily: FamilyReview[] = [];
  for (const family of FAIR_STAKE_FAMILIES) {
    const xs = r.bets.filter((b) => b.family === family);
    if (xs.length === 0) continue;
    const c = fairStakeTotals({ bets: xs });
    byFamily.push({
      family,
      right: c.right,
      wrong: c.wrong,
      skipped: c.skipped,
      total: c.total,
      meanSec: xs.reduce((s, b) => s + b.ms, 0) / 1000 / xs.length,
      accuracy: c.right + c.wrong > 0 ? c.right / (c.right + c.wrong) : null,
    });
  }
  const missed: MissedBet[] = [];
  for (const b of r.bets) {
    const mark = fairStakeMark(b);
    if (mark === 'right') continue;
    missed.push({ ...b, mark, odds: oddsOf(b.p), worked: workedStake(b) });
  }
  const paceSec = t.total > 0 ? r.playedMs / 1000 / t.total : null;
  const targetSec = m.clockMs / 1000 / m.bets;
  const left = m.bets - t.total;
  const standing = `${score} of ${m.bets}. A good practice target is two thirds of the test (${Math.round((m.bets * 2) / 3)}) with only a few wrong.`;

  const advice: string[] = [];
  const answered = t.right + t.wrong;
  if (t.wrong >= 2 && t.wrong / Math.max(1, answered) > 0.2)
    advice.push(
      `${t.wrong} wrong answers took ${t.wrong} points off. ${ODDS_TIP} When the count is not clear within a few seconds, skip: a skip costs nothing.`,
    );
  const timed = byFamily.filter((f) => f.total >= 2).sort((a, b) => b.meanSec - a.meanSec);
  const slowest = timed.length > 1 ? timed[0] : undefined;
  if (r.endedBy === 'time' && left > 0)
    advice.push(
      `The clock ran out with ${left} of ${m.bets} bets left: finishing takes ${secs(targetSec)} a bet, and you averaged ${secs(paceSec ?? 0)}.${slowest ? ` ${FAMILY_LABEL[slowest.family]} took longest, ${secs(slowest.meanSec)} each.` : ''}`,
    );
  const weak = byFamily
    .filter((f) => f.accuracy !== null && f.right + f.wrong >= 2 && f.accuracy < 0.75)
    .sort((a, b) => (a.accuracy ?? 0) - (b.accuracy ?? 0))[0];
  if (weak)
    advice.push(`${FAMILY_LABEL[weak.family]} went wrong most often. ${FAMILY_TIP[weak.family]}`);
  else if (slowest && r.endedBy === 'time') advice.push(FAMILY_TIP[slowest.family]);
  if (t.total > 0 && t.skipped / t.total > 0.25)
    advice.push(
      `You skipped ${t.skipped} of ${t.total}. A skip is cheaper than a wrong answer, but it earns nothing: learn the counts (36 for two dice, 52 and 1,326 for cards, 2ⁿ for coins) so the odds come quickly.`,
    );
  if (advice.length === 0) {
    if (r.endedBy === 'done')
      advice.push(
        'Every bet reached with few mistakes. Hold that accuracy and aim to finish with time to spare.',
      );
    else if (r.endedBy === 'stop')
      advice.push('Stopped early: a full run against the clock shows where the time goes.');
    else
      advice.push(
        'Few mistakes: the next step is pace. Count favourable against unfavourable outcomes directly, without going through p.',
      );
  }
  return {
    ...t,
    score,
    bets: m.bets,
    reached: t.total,
    paceSec,
    targetSec,
    byFamily,
    missed,
    standing,
    advice,
  };
}
