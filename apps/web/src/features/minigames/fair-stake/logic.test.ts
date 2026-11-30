import { FAIR_STAKE_FAMILIES, fairStake, fairStakeMode, fairStakeTotals } from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  buildBets,
  currentBet,
  initRun,
  MAX_FAMILY_STREAK,
  markStake,
  oddsOf,
  PAYOUT_MAX,
  PAYOUT_MIN,
  payoutsFor,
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
  workedStake,
} from './logic';

const MODES = ['standard', 'short'] as const;
const SEEDS = 300;

/** A problem found in a loop, kept to the first ten so a failure stays readable. */
const note = (problems: string[], what: string) => {
  if (problems.length < 10) problems.push(what);
};

// ---- the sample spaces, enumerated: what an event's probability is, independently of the
// counting in the logic.

interface Card {
  /** 1 is the ace, 11 to 13 the jack, queen and king. */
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
/** Every sequence of n flips, true for heads. */
const flipsOf = (n: number): boolean[][] =>
  Array.from({ length: 2 ** n }, (_, m) => range(0, n - 1).map((i) => ((m >> i) & 1) === 1));

/** [favourable, all] by going through every outcome. */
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
      // Ordered draws: the first card, then one of the 51 left.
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
      // Eight flips are enough to see where the first head of up to five falls.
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

  it('are distinct, short enough, never even odds, and each has payouts', () => {
    const lines = STAKE_EVENTS.map((e) => e.line);
    expect(new Set(lines).size).toBe(lines.length);
    const problems: string[] = [];
    for (const e of STAKE_EVENTS) {
      if (e.line.length > 80) note(problems, `${e.line}: too long`);
      if (2 * e.num === e.den) note(problems, `${e.line}: p = 1/2`);
      const pays = payoutsFor(e);
      if (pays.all.length < 3) note(problems, `${e.line}: ${pays.all.length} payouts`);
    }
    expect(problems).toEqual([]);
    for (const f of FAIR_STAKE_FAMILIES)
      expect(STAKE_EVENTS.filter((e) => e.family === f).length).toBeGreaterThanOrEqual(6);
    // Spot checks of the wording against the counts.
    const find = (line: string) => STAKE_EVENTS.find((e) => e.line === line);
    expect(find('Two dice: the sum is 7')).toMatchObject({ num: 1, den: 6 });
    expect(find('Two cards: both are aces')).toMatchObject({ num: 1, den: 221 });
    expect(find('4 flips: exactly 2 heads')).toMatchObject({ num: 3, den: 8 });
    expect(find('5 flips: exactly one head')).toMatchObject({ num: 5, den: 32 });
    expect(find('One card: it is a heart or a king')).toMatchObject({ num: 4, den: 13 });
    expect(find('Flips until heads: the first head is on flip 3')).toMatchObject({
      num: 1,
      den: 8,
    });
  });

  it('works through the odds: favourable over unfavourable', () => {
    expect(oddsOf('1/6')).toBe('1/5');
    expect(oddsOf('31/32')).toBe('31');
    expect(oddsOf('25/102')).toBe('25/77');
    expect(workedStake({ p: '1/6', payout: 30, stake: '6' })).toBe(
      'p = 1/6, p/(1 − p) = 1/5, $30 × 1/5 = $6',
    );
  });
});

/** Each mode's bets for seeds 0 to SEEDS − 1, built once for every test that reads them. */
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
  it('are the same for a seed on every call, and differ between seeds', () => {
    expect(buildBets('standard', 5)).toEqual(buildBets('standard', 5));
    const line = (bs: StakeBet[]) => bs.map((b) => `${b.event.line} ${b.payout}`).join('|');
    expect(line(buildBets('standard', 5))).not.toBe(line(buildBets('standard', 6)));
    expect(buildBets('short', 5)).toHaveLength(10);
    expect(buildBets('standard', 5)).toHaveLength(30);
  });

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
          // stake = payout × p / (1 − p), so stake × (den − num) = payout × num, in cents.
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
      // Mostly whole dollars, some cents.
      expect(whole / bets).toBeGreaterThan(0.6);
      expect(whole / bets).toBeLessThan(0.95);
    });
  }

  it('marks a stake exactly and refuses what is not one', () => {
    const b = buildBets('standard', 1).find((x) => x.cents % 100 !== 0) as StakeBet;
    expect(markStake(b, b.stake)).toEqual({ outcome: 'right' });
    expect(markStake(b, `$${b.stake}`)).toEqual({ outcome: 'right' });
    expect(markStake(b, String(b.cents / 100))).toEqual({ outcome: 'right' });
    expect(markStake(b, String((b.cents + 1) / 100))).toEqual({ outcome: 'wrong' });
    expect(markStake(b, '  ')).toEqual({ outcome: 'empty' });
    expect(markStake(b, 'abc')).toEqual({ outcome: 'invalid', note: 'Not a number' });
    expect(markStake(b, '20%')).toEqual({
      outcome: 'invalid',
      note: 'An amount, not a percentage',
    });
  });
});

// ---- the run

const play = (s: RunState, ...actions: RunAction[]) => actions.reduce(runReducer, s);
const tick = (now: number): RunAction => ({ type: 'tick', now });

/** A wrong stake: a cent more. */
const wrongTyped = (b: StakeBet) => ((b.cents + 1) / 100).toFixed(2);

/**
 * A whole run: each bet answered by `plan(b, i)` ('right', 'wrong' or 'skip') `stepMs` after it
 * was shown, until the plan says 'stop', the run ends, or the clock runs out.
 */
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

/** The result passes the contract, and its score is what the screen showed last. */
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
  it('counts down, starts the clock at the end of the countdown, and holds still between seconds', () => {
    let s = initRun('standard', 7, 1000);
    expect([s.phase, s.frame]).toEqual(['countdown', 3]);
    expect(runReducer(s, tick(1100))).toBe(s);
    s = runReducer(s, tick(2100));
    expect(s.frame).toBe(2);
    // Typing and answers during the countdown are ignored.
    expect(runReducer(s, { type: 'edit', text: '5' })).toBe(s);
    expect(runReducer(s, { type: 'submit', now: 2200 }).answers).toEqual([]);
    s = runReducer(s, tick(1000 + COUNTDOWN_MS + 70));
    expect([s.phase, s.startedAt, s.seconds]).toEqual(['running', 1000 + COUNTDOWN_MS, 720]);
    expect(runReducer(s, tick(1000 + COUNTDOWN_MS + 500))).toBe(s);
    s = runReducer(s, tick(1000 + COUNTDOWN_MS + 1001));
    expect(s.seconds).toBe(719);
  });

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

    it(`${mode}: a mixed run scores right minus wrong and lists what was missed`, () => {
      const plan = (_: StakeBet, i: number) =>
        i % 4 === 1 ? 'wrong' : i % 7 === 3 ? 'skip' : 'right';
      const { s, now, shown } = runThrough(mode, 12, plan);
      const result = accepted(s, mode, now - 500);
      const t = fairStakeTotals(result);
      const want = Array.from({ length: m.bets }, (_, i) => plan(s.bets[0] as StakeBet, i));
      expect(t.wrong).toBe(want.filter((w) => w === 'wrong').length);
      expect(t.skipped).toBe(want.filter((w) => w === 'skip').length);
      expect(shown.at(-1)).toBe(t.right - t.wrong);
      const review = reviewOf(result, mode);
      expect(review.missed).toHaveLength(t.wrong + t.skipped);
      const first = review.missed[0];
      const b1 = s.bets[1] as StakeBet;
      expect(first).toMatchObject({ mark: 'wrong', stake: b1.stake, given: wrongTyped(b1) });
      expect(first?.worked).toContain(`= $${b1.stake}`);
      expect(review.missed.find((x) => x.mark === 'skipped')?.given).toBeNull();
      expect(review.advice.join(' ')).toMatch(/favourable outcomes over the unfavourable/);
    });

    it(`${mode}: the clock runs out part-way`, () => {
      // Forty seconds a bet cannot finish.
      const { s, now } = runThrough(mode, 13, (_, i) => (i % 3 ? 'right' : 'wrong'), 40_000);
      expect([s.phase, s.endedBy, s.playedMs]).toEqual(['over', 'time', m.clockMs]);
      expect(s.answers.length).toBe(m.clockMs / 40_000 - 1);
      const result = accepted(s, mode, now - 500);
      const review = reviewOf(result, mode);
      expect(review.advice.join(' ')).toMatch(/The clock ran out with \d+ of/);
      expect(review.paceSec).toBeCloseTo(m.clockMs / 1000 / review.reached);
    });

    it(`${mode}: stopped part-way, and stopped before anything`, () => {
      const { s, now } = runThrough(mode, 14, (_, i) => (i === 6 ? 'stop' : 'right'), 1500);
      expect([s.endedBy, s.answers.length, s.playedMs]).toEqual(['stop', 6, 7 * 1500]);
      accepted(s, mode, now - 500);

      const early = runReducer(initRun(mode, 14, 0), { type: 'stop', now: 100 });
      expect([early.phase, resultOf(early)]).toEqual(['over', null]);
      expect(runReducer(early, tick(999_999))).toBe(early);
    });
  }

  it('refuses text that is not a stake and keeps it, a skip passes', () => {
    let s = runReducer(initRun('short', 3, 0), tick(COUNTDOWN_MS));
    expect(runReducer(s, { type: 'submit', now: COUNTDOWN_MS + 10 })).toBe(s);
    s = play(s, { type: 'edit', text: 'abc' }, { type: 'submit', now: COUNTDOWN_MS + 10 });
    expect([s.draft, s.invalid?.note, s.answers.length]).toEqual(['abc', 'Not a number', 0]);
    s = runReducer(s, { type: 'submit', now: COUNTDOWN_MS + 20 });
    expect(s.invalid?.count).toBe(2);
    s = runReducer(s, { type: 'edit', text: '1'.repeat(40) });
    expect([s.draft.length, s.invalid]).toEqual([20, null]);
    s = runReducer(s, { type: 'skip', now: COUNTDOWN_MS + 900 });
    expect(s.answers).toEqual([{ index: 0, outcome: 'skipped', given: null, ms: 900 }]);
    expect([s.draft, currentBet(s)?.index]).toEqual(['', 1]);
    // A typed dollar sign is fine, and kept as typed.
    const b = currentBet(s) as StakeBet;
    s = play(
      s,
      { type: 'edit', text: ` $${b.stake} ` },
      { type: 'submit', now: COUNTDOWN_MS + 2000 },
    );
    expect(s.answers[1]).toMatchObject({ outcome: 'right', given: `$${b.stake}` });
  });

  it('an answer sent after the deadline is not counted', () => {
    let s = runReducer(initRun('short', 3, 0), tick(COUNTDOWN_MS));
    const b = currentBet(s) as StakeBet;
    s = play(s, { type: 'edit', text: b.stake }, { type: 'submit', now: COUNTDOWN_MS + 240_000 });
    expect([s.endedBy, s.answers.length, resultOf(s)]).toEqual(['time', 0, null]);
  });
});

describe('the review', () => {
  it('compares the score with the test, and advises by how the run went', () => {
    const { s } = runThrough('standard', 20, () => 'right');
    const clean = reviewOf(resultOf(s) as never, 'standard');
    expect(clean.standing).toBe(
      '30 of 30. A good practice target is two thirds of the test (20) with only a few wrong.',
    );
    expect(clean.advice).toEqual([
      'Every bet reached with few mistakes. Hold that accuracy and aim to finish with time to spare.',
    ]);
    expect(clean.byFamily.map((f) => f.family)).toEqual(
      FAIR_STAKE_FAMILIES.filter((f) => clean.byFamily.some((x) => x.family === f)),
    );

    const skipper = runThrough('short', 21, (_, i) => (i < 5 ? 'skip' : 'right')).s;
    const skipped = reviewOf(resultOf(skipper) as never, 'short');
    expect(skipped.advice.join(' ')).toMatch(/You skipped 5 of 10/);

    // Wrong on every two-card bet: the tip for drawing without replacement.
    const cards = runThrough('standard', 22, (b) =>
      b.event.family === 'two-cards' ? 'wrong' : 'right',
    ).s;
    const r = reviewOf(resultOf(cards) as never, 'standard');
    expect(r.byFamily.find((f) => f.family === 'two-cards')?.wrong).toBeGreaterThanOrEqual(2);
    expect(r.advice.join(' ')).toMatch(/Two cards went wrong most often/);
  });
});
