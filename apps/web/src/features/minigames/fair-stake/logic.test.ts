import { FAIR_STAKE_FAMILIES, fairStake, fairStakeMode } from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  buildBets,
  currentBet,
  initRun,
  MAX_FAMILY_STREAK,
  markStake,
  PAYOUT_MAX,
  PAYOUT_MIN,
  type RunAction,
  type RunState,
  resultOf,
  reviewOf,
  runReducer,
  runScore,
  STAKE_EVENTS,
  STAKE_MAX_CENTS,
  STAKE_MIN_CENTS,
  type StakeBet,
  type StakeRule,
} from './logic';

const MODES = ['standard', 'short'] as const;
const SEEDS = 300;

const note = (problems: string[], what: string) => {
  if (problems.length < 10) problems.push(what);
};

interface Card {
  rank: number;
  suit: 'hearts' | 'diamonds' | 'clubs' | 'spades';
}
const DECK: Card[] = (['hearts', 'diamonds', 'clubs', 'spades'] as const).flatMap((suit) =>
  Array.from({ length: 13 }, (_, i) => ({ rank: i + 1, suit })),
);
const red = (c: Card) => c.suit === 'hearts' || c.suit === 'diamonds';
const face = (c: Card) => c.rank >= 11;

function cardHolds(test: Extract<StakeRule, { on: 'card' }>['test'], c: Card): boolean {
  switch (test) {
    case 'heart':
      return c.suit === 'hearts';
    case 'ace':
      return c.rank === 1;
    case 'face':
      return face(c);
    case 'red-king':
      return red(c) && c.rank === 13;
    case 'ace-of-spades':
      return c.rank === 1 && c.suit === 'spades';
    case 'heart-or-king':
      return c.suit === 'hearts' || c.rank === 13;
    case 'red-face':
      return red(c) && face(c);
    case 'number':
      return c.rank >= 2 && c.rank <= 10;
    case 'king-or-queen':
      return c.rank === 12 || c.rank === 13;
    case 'not-heart':
      return c.suit !== 'hearts';
    case 'ten-or-higher':
      return c.rank === 1 || c.rank >= 10;
  }
}

function cardsHold(test: Extract<StakeRule, { on: 'cards' }>['test'], a: Card, b: Card): boolean {
  switch (test) {
    case 'both-hearts':
      return a.suit === 'hearts' && b.suit === 'hearts';
    case 'both-aces':
      return a.rank === 1 && b.rank === 1;
    case 'pair':
      return a.rank === b.rank;
    case 'same-suit':
      return a.suit === b.suit;
    case 'both-red':
      return red(a) && red(b);
    case 'one-each':
      return red(a) !== red(b);
    case 'both-face':
      return face(a) && face(b);
    case 'an-ace':
      return a.rank === 1 || b.rank === 1;
    case 'no-face':
      return !face(a) && !face(b);
  }
}

const range = (lo: number, hi: number) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
const flipsOf = (n: number): boolean[][] =>
  Array.from({ length: 2 ** n }, (_, m) => range(0, n - 1).map((i) => ((m >> i) & 1) === 1));

function enumerate(rule: StakeRule): [number, number] {
  const count = <T>(xs: T[], ok: (x: T) => boolean): [number, number] => [
    xs.filter(ok).length,
    xs.length,
  ];
  switch (rule.on) {
    case 'die':
      return count(range(1, 6), (f) =>
        rule.test === 'face' ? f === rule.k : rule.test === 'at-least' ? f >= rule.k : f <= rule.k,
      );
    case 'dice': {
      const pairs = range(1, 6).flatMap((a) => range(1, 6).map((b) => [a, b] as const));
      return count(pairs, ([a, b]) => {
        switch (rule.test) {
          case 'sum':
            return a + b === rule.k;
          case 'sum-at-least':
            return a + b >= rule.k;
          case 'sum-at-most':
            return a + b <= rule.k;
          case 'higher':
            return Math.max(a, b) === rule.k;
          case 'differ':
            return Math.abs(a - b) === rule.k;
          case 'double':
            return a === b;
          case 'a-six':
            return a === 6 || b === 6;
          case 'no-six':
            return a !== 6 && b !== 6;
          case 'both-odd':
            return a % 2 === 1 && b % 2 === 1;
        }
      });
    }
    case 'card':
      return count(DECK, (c) => cardHolds(rule.test, c));
    case 'cards': {
      const draws = DECK.flatMap((a, i) => DECK.filter((_, j) => j !== i).map((b) => [a, b]));
      return count(draws, ([a, b]) => cardsHold(rule.test, a as Card, b as Card));
    }
    case 'coins':
      return count(flipsOf(rule.n), (fs) => {
        const heads = fs.filter(Boolean).length;
        if (rule.test === 'exactly') return heads === rule.k;
        if (rule.test === 'at-least') return heads >= rule.k;
        if (rule.test === 'all-heads') return heads === rule.n;
        return heads === 0 || heads === rule.n;
      });
    case 'until-heads':
      return count(flipsOf(8), (fs) => fs.indexOf(true) === rule.k - 1);
  }
}

describe('the events', () => {
  it('have the probability their outcomes give, by enumeration, in lowest terms', () => {
    const problems: string[] = [];
    for (const e of STAKE_EVENTS) {
      const [w, all] = enumerate(e.rule);
      if (w * e.den !== e.num * all)
        note(problems, `${e.line}: ${e.num}/${e.den}, counted ${w}/${all}`);
      const g = (a: number, b: number): number => (b === 0 ? a : g(b, a % b));
      if (g(e.num, e.den) !== 1) note(problems, `${e.line}: not in lowest terms`);
    }
    expect(problems).toEqual([]);
  });
});

const built = new Map<string, StakeBet[][]>();
function runs(mode: string): StakeBet[][] {
  let d = built.get(mode);
  if (!d) {
    d = Array.from({ length: SEEDS }, (_, seed) => buildBets(mode, seed));
    built.set(mode, d);
  }
  return d;
}

describe('the bets', () => {
  for (const mode of MODES) {
    it(`${mode}: distinct events, exact clean stakes, mixed families, over ${SEEDS} seeds`, () => {
      const m = fairStakeMode(mode);
      const problems: string[] = [];
      let bets = 0;
      let whole = 0;
      const families = new Map<string, number>();
      for (const [seed, run] of runs(mode).entries()) {
        if (run.length !== m.bets) note(problems, `seed ${seed}: ${run.length} bets`);
        if (new Set(run.map((b) => b.event)).size !== run.length)
          note(problems, `seed ${seed}: an event twice`);
        for (const [i, b] of run.entries()) {
          bets++;
          const { num, den } = b.event;
          if (b.cents * (den - num) !== b.payout * num * 100)
            note(problems, `seed ${seed} bet ${i}: ${b.stake} is not fair for ${b.payout}`);
          if (b.payout < PAYOUT_MIN || b.payout > PAYOUT_MAX)
            note(problems, `seed ${seed} bet ${i}: payout ${b.payout}`);
          if (b.cents < STAKE_MIN_CENTS || b.cents > STAKE_MAX_CENTS)
            note(problems, `seed ${seed} bet ${i}: stake ${b.stake}`);
          if (b.cents % 100 === 0) whole++;
          if (markStake(b, b.stake).outcome !== 'right')
            note(problems, `seed ${seed} bet ${i}: ${b.stake} is not marked right`);
          families.set(b.event.family, (families.get(b.event.family) ?? 0) + 1);
          const streak = run.slice(Math.max(0, i - MAX_FAMILY_STREAK), i + 1);
          if (
            streak.length > MAX_FAMILY_STREAK &&
            streak.every((x) => x.event.family === b.event.family)
          )
            note(problems, `seed ${seed} bet ${i}: ${b.event.family} too many times running`);
        }
      }
      expect(problems).toEqual([]);
      for (const f of FAIR_STAKE_FAMILIES) expect(families.get(f) ?? 0).toBeGreaterThan(bets / 20);
      expect(whole / bets).toBeGreaterThan(0.6);
      expect(whole / bets).toBeLessThan(0.95);
    });
  }
});

const play = (s: RunState, ...actions: RunAction[]) => actions.reduce(runReducer, s);
const tick = (now: number): RunAction => ({ type: 'tick', now });

const wrongTyped = (b: StakeBet) => ((b.cents + 1) / 100).toFixed(2);

function runThrough(
  mode: string,
  seed: number,
  plan: (b: StakeBet, i: number) => 'right' | 'wrong' | 'skip' | 'stop',
  stepMs = 2000,
) {
  let now = 500;
  let s = initRun(mode, seed, now);
  now += COUNTDOWN_MS;
  s = runReducer(s, tick(now));
  const shown: number[] = [];
  for (let i = 0; s.phase === 'running' && i < 100; i++) {
    const b = currentBet(s);
    if (!b) throw new Error('no bet while running');
    now += stepMs;
    s = runReducer(s, tick(now));
    if (s.phase !== 'running') break;
    const what = plan(b, i);
    if (what === 'stop') s = runReducer(s, { type: 'stop', now });
    else if (what === 'skip') s = runReducer(s, { type: 'skip', now });
    else {
      s = play(s, { type: 'edit', text: what === 'right' ? b.stake : wrongTyped(b) });
      s = runReducer(s, { type: 'submit', now });
    }
    shown.push(runScore(s));
  }
  return { s, now, shown };
}

function accepted(s: RunState, mode: string, elapsedMs: number) {
  const result = resultOf(s);
  expect(result).not.toBeNull();
  if (!result) throw new Error('unreachable');
  const parsed = fairStake.result.safeParse(result);
  expect(parsed.success, JSON.stringify(parsed.error?.issues)).toBe(true);
  expect(fairStake.check?.(result, mode, elapsedMs)).toEqual([]);
  expect(fairStake.score(result, mode)).toBe(runScore(s));
  return result;
}

describe('the run', () => {
  for (const mode of MODES) {
    const m = fairStakeMode(mode);

    it(`${mode}: all right ends on the last bet with a full score`, () => {
      const { s, now } = runThrough(mode, 11, () => 'right');
      expect([s.phase, s.endedBy, s.answers.length]).toEqual(['over', 'done', m.bets]);
      const result = accepted(s, mode, now - 500);
      expect(fairStake.score(result, mode)).toBe(m.bets);
      expect(result.playedMs).toBe(m.bets * 2000);
      expect(reviewOf(result, mode).missed).toEqual([]);
    });
  }
});
