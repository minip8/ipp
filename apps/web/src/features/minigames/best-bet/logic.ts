/**
 * Best bet, in the browser: the run's twelve rounds of wagers (chances from `./chances.ts`, a
 * stake and a payout fitted to an expected value the dealer aims for, then checked exactly
 * against the mode's rule), the run as a pure reducer driven by the clock, taps and keys, and
 * what the review shows. Marking and scoring are the contract's (`bestBetBest`,
 * `bestBetRoundPoints`), so what this plays is what the API accepts.
 */
import {
  BEST_BET_FEEDBACK_MS,
  BEST_BET_GAPS,
  BEST_BET_PAYOUT_MAX,
  BEST_BET_ROUNDS,
  type BestBetResult,
  type BestBetRound,
  type BestBetTally,
  type BestBetValue,
  type BestBetWager,
  bestBetBest,
  bestBetBestValue,
  bestBetChoiceValue,
  bestBetDollars,
  bestBetEdgesOk,
  bestBetEv,
  bestBetGapOk,
  bestBetRoundMs,
  bestBetRoundPoints,
  bestBetScore,
  bestBetTally,
  bestBetWagerCount,
} from '@ipp/contracts';
import { COUNTDOWN_MS, countdownDigit } from '../shell/logic';
import { Rng, shuffled } from '../shell/rng';
import { CHANCE_KINDS, CHANCES_BY_KIND, type Chance, type ChanceKind } from './chances';

export const FEEDBACK_MS = BEST_BET_FEEDBACK_MS;

/** A wager as dealt: what the result records, and where its chance came from. */
export interface DealtWager extends BestBetWager {
  key: string;
  kind: ChanceKind;
}
export type DealtRound = readonly DealtWager[];

// ---------------------------------------------------------------- dealing the rounds

/** The stakes a wager may ask, in dollars. */
export const STAKES = [5, 10, 15, 20, 25, 30, 40, 50] as const;
/** Pass is right in this many of a run's rounds (drawn from the range, placed at random). */
export const PASS_ROUNDS = { min: 2, max: 4 } as const;
/** How often a round hides a trap: a long shot or a likely win that loses on average. */
const TRAP_SHARE = 0.65;

/**
 * A long shot: a small chance of a payout many times the stake. A favourite: a likely win. Both
 * are the trap when their EV is negative: the payout, or the chance, looks better than it is.
 */
export const isLongShot = (w: Pick<BestBetWager, 'num' | 'den' | 'stake' | 'payout'>) =>
  w.num * 8 <= w.den && w.payout >= 5 * w.stake;
export const isFavourite = (w: Pick<BestBetWager, 'num' | 'den'>) => w.num * 4 >= w.den * 3;

type Trap = 'longshot' | 'favourite';
const fitsTrap = (c: Chance, trap: Trap | null) =>
  trap === 'longshot' ? c.num * 8 <= c.den : trap === 'favourite' ? c.num * 4 >= c.den * 3 : true;

const uniform = (rng: Rng, lo: number, hi: number) => lo + rng.float() * (hi - lo);

/**
 * A stake and a payout on a chance whose EV comes near `ev` dollars, or null. A payout of $200
 * or more is a multiple of 5, as such prizes are; the edge stays within 70% of the stake.
 */
function fitAmounts(rng: Rng, c: Chance, ev: number): { stake: number; payout: number } | null {
  for (const stake of shuffled(STAKES, rng)) {
    if (Math.abs(ev) > 0.7 * stake) continue;
    let payout = Math.round(((stake + ev) * c.den) / c.num);
    if (payout >= 200) payout = Math.round(payout / 5) * 5;
    if (payout > stake && payout <= BEST_BET_PAYOUT_MAX) return { stake, payout };
  }
  return null;
}

/** One wager of a kind aimed at an EV, from chances not yet used in the run. */
function dealWager(
  rng: Rng,
  kind: ChanceKind,
  ev: number,
  trap: Trap | null,
  used: ReadonlySet<string>,
): DealtWager | null {
  const options = CHANCES_BY_KIND[kind].filter((c) => !used.has(c.key) && fitsTrap(c, trap));
  for (const c of shuffled(options, rng).slice(0, 12)) {
    const f = fitAmounts(rng, c, ev);
    if (!f) continue;
    const w = { text: c.text, num: c.num, den: c.den, ...f, key: c.key, kind: c.kind };
    // A long shot must look like one: a payout of five stakes or more.
    if (trap === 'longshot' && !isLongShot(w)) continue;
    return w;
  }
  return null;
}

/** An EV at least 0.6 from even, drawn from `[lo, hi]` (null when the range has no room). */
function edge(rng: Rng, lo: number, hi: number): number | null {
  if (hi < lo) return null;
  for (let i = 0; i < 20; i++) {
    const x = uniform(rng, lo, hi);
    if (Math.abs(x) >= 0.6) return x;
  }
  return null;
}

/**
 * The EVs a round aims for, best first, and whether its last is a trap. With a wager worth
 * taking: the best, a runner-up the mode's gap below it, the rest below that (in four-wager
 * rounds one of them close behind). With Pass right: every wager negative, the best of them the
 * gap below 0.
 */
function targets(rng: Rng, mode: string, pass: boolean): { evs: number[]; trap: boolean } | null {
  const count = bestBetWagerCount(mode);
  const gap = BEST_BET_GAPS[mode === 'four-wagers' ? 'four-wagers' : 'standard'];
  const lo = gap.min / 100 + 0.25;
  const hi = gap.max / 100 - 0.25;
  const evs: number[] = [];
  let second: number;
  if (pass) {
    second = -uniform(rng, lo, hi);
    evs.push(second);
  } else {
    const best = uniform(rng, lo + 0.5, 9);
    second = best - uniform(rng, lo, hi);
    evs.push(best, second);
  }
  const trap = rng.chance(TRAP_SHARE);
  while (evs.length < count) {
    const last = evs.length === count - 1;
    const ceiling = second - 0.6;
    const e =
      last && trap
        ? edge(rng, Math.min(ceiling, -0.6) - 5, Math.min(ceiling, -0.6))
        : count === 4 && evs.length === 2
          ? edge(rng, ceiling - 2, ceiling)
          : edge(rng, -9, ceiling);
    if (e === null) return null;
    evs.push(e);
  }
  return { evs, trap };
}

function dealRound(rng: Rng, mode: string, pass: boolean, used: ReadonlySet<string>): DealtRound {
  const count = bestBetWagerCount(mode);
  for (let attempt = 0; attempt < 400; attempt++) {
    const aim = targets(rng, mode, pass);
    if (!aim) continue;
    const kinds = shuffled(CHANCE_KINDS, rng).slice(0, count);
    const trapKind: Trap = rng.chance(0.5) ? 'longshot' : 'favourite';
    const wagers: DealtWager[] = [];
    for (const [i, ev] of aim.evs.entries()) {
      const trap = aim.trap && i === count - 1 ? trapKind : null;
      const w = dealWager(rng, kinds[i] ?? 'percent', ev, trap, used);
      if (!w) break;
      wagers.push(w);
    }
    if (wagers.length !== count) continue;
    // The aim was near; the rule is exact.
    if (!bestBetEdgesOk(wagers) || !bestBetGapOk(wagers, mode)) continue;
    if ((bestBetBest(wagers) === 'pass') !== pass) continue;
    return shuffled(wagers, rng);
  }
  throw new Error(`no round could be dealt for ${mode}`);
}

/** The run's rounds: a function of the seed and the mode alone. */
export function dealRun(seed: number, mode: string): DealtRound[] {
  const rng = new Rng(seed);
  const passes = new Set(
    shuffled(
      Array.from({ length: BEST_BET_ROUNDS }, (_, i) => i),
      rng,
    ).slice(0, rng.int(PASS_ROUNDS.min, PASS_ROUNDS.max)),
  );
  const used = new Set<string>();
  const out: DealtRound[] = [];
  for (let i = 0; i < BEST_BET_ROUNDS; i++) {
    const round = dealRound(rng, mode, passes.has(i), used);
    for (const w of round) used.add(w.key);
    out.push(round);
  }
  return out;
}

/** The best choice of a dealt round: a wager's index, or Pass. */
export const bestOf = (round: readonly BestBetWager[]) => bestBetBest(round);

// ---------------------------------------------------------------- the run

export type Phase = 'countdown' | 'round' | 'feedback' | 'over';
export type Choice = number | 'pass';

export interface RunState {
  mode: string;
  seed: number;
  phase: Phase;
  /** When the phase began (`performance.now()`). */
  phaseAt: number;
  /** The countdown's digit, or the whole seconds left on the round's clock. */
  frame: number;
  rounds: DealtRound[];
  /** The round showing (the one just marked, in feedback). */
  index: number;
  answers: BestBetRound[];
}

export type RunAction =
  | { type: 'tick'; now: number }
  | { type: 'choose'; choice: Choice; now: number }
  | { type: 'stop' };

export const initRun = (mode: string, seed: number, now: number): RunState => ({
  mode,
  seed,
  phase: 'countdown',
  phaseAt: now,
  frame: 3,
  rounds: dealRun(seed, mode),
  index: 0,
  answers: [],
});

const secondsLeft = (mode: string, t: number) =>
  Math.max(0, Math.ceil((bestBetRoundMs(mode) - t) / 1000));

export const remainingMs = (s: RunState) => s.frame * 1000;

const ask = (s: RunState, index: number, at: number): RunState => ({
  ...s,
  phase: 'round',
  phaseAt: at,
  frame: secondsLeft(s.mode, 0),
  index,
});

/** What the result records of a round: the wagers as the contract has them, the choice, the time. */
export function recordOf(
  round: DealtRound,
  choice: BestBetRound['choice'],
  ms: number,
): BestBetRound {
  return {
    wagers: round.map(({ text, num, den, stake, payout }) => ({ text, num, den, stake, payout })),
    choice,
    ms,
  };
}

function answer(s: RunState, choice: BestBetRound['choice'], ms: number, at: number): RunState {
  const round = s.rounds[s.index];
  if (!round) return s;
  return {
    ...s,
    phase: 'feedback',
    phaseAt: at,
    answers: [...s.answers, recordOf(round, choice, ms)],
  };
}

function timeOut(s: RunState): RunState {
  const limit = bestBetRoundMs(s.mode);
  return { ...answer(s, 'timed-out', limit, s.phaseAt + limit), frame: 0 };
}

function tick(s: RunState, now: number): RunState {
  const t = now - s.phaseAt;
  if (s.phase === 'countdown') {
    const digit = countdownDigit(t);
    if (digit === null) return tick(ask(s, 0, s.phaseAt + COUNTDOWN_MS), now);
    return digit === s.frame ? s : { ...s, frame: digit };
  }
  if (s.phase === 'round') {
    if (t >= bestBetRoundMs(s.mode)) return tick(timeOut(s), now);
    const frame = secondsLeft(s.mode, t);
    return frame === s.frame ? s : { ...s, frame };
  }
  if (s.phase === 'feedback' && t >= FEEDBACK_MS) {
    const next = s.index + 1;
    if (next >= s.rounds.length) return { ...s, phase: 'over', phaseAt: s.phaseAt + FEEDBACK_MS };
    return tick(ask(s, next, s.phaseAt + FEEDBACK_MS), now);
  }
  return s;
}

export function runReducer(s: RunState, a: RunAction): RunState {
  if (s.phase === 'over') return s;
  switch (a.type) {
    case 'tick':
      return tick(s, a.now);
    case 'choose': {
      if (s.phase !== 'round') return s;
      const count = s.rounds[s.index]?.length ?? 0;
      if (a.choice !== 'pass' && !(Number.isInteger(a.choice) && a.choice >= 0 && a.choice < count))
        return s;
      const t = a.now - s.phaseAt;
      // The clock ran out before the tick that would have said so.
      if (t >= bestBetRoundMs(s.mode)) return tick(s, a.now);
      return answer(s, a.choice, Math.max(0, Math.round(t)), a.now);
    }
    case 'stop':
      return { ...s, phase: 'over' };
  }
}

/** What the run reports: null when it was stopped before a round was answered. */
export const resultOf = (s: RunState): BestBetResult | null =>
  s.answers.length > 0 ? { rounds: s.answers } : null;

/** The running score, the spec's. */
export const scoreOf = (s: RunState) => bestBetScore(s.answers);

export const lastAnswer = (s: RunState) => s.answers.at(-1) ?? null;

// ---------------------------------------------------------------- showing numbers

/** `$1,250` */
export const money = (dollars: number) => `$${dollars.toLocaleString('en-US')}`;

/** `+$4.17`, `−$2.00`, `$0` */
export function evText(v: BestBetValue | number): string {
  const x = typeof v === 'number' ? v : bestBetDollars(v);
  const cents = Math.round(x * 100);
  if (cents === 0) return '$0';
  return `${cents < 0 ? '−' : '+'}$${(Math.abs(cents) / 100).toFixed(2)}`;
}

/** The chance as the card states it: `35%` for a percentage, else the fraction `5/12`. */
export const chanceText = (w: Pick<BestBetWager, 'text' | 'num' | 'den'>) =>
  w.text.includes('%') ? `${(w.num * 100) / w.den}%` : `${w.num}/${w.den}`;

/** The working of a wager's EV: `5/12 × $40 − $15 = +$1.67`. */
export const workedEv = (w: BestBetWager) =>
  `${chanceText(w)} × ${money(w.payout)} − ${money(w.stake)} = ${evText(bestBetEv(w))}`;

/** The number a wager has on its card and its key: 1 to 4. */
export const wagerLabel = (i: number) => String(i + 1);
export const choiceText = (c: number | 'pass') =>
  c === 'pass' ? 'Pass' : `wager ${wagerLabel(c)}`;

// ---------------------------------------------------------------- the review

export interface RoundReview {
  index: number;
  round: BestBetRound;
  best: number | 'pass';
  points: number;
  isBest: boolean;
}

export interface RunReview {
  tally: BestBetTally;
  score: number;
  /** The most the run could have scored. */
  max: number;
  rounds: RoundReview[];
  /** The EV of the choices made (a timeout 0), and of the best choices, in dollars. */
  captured: number;
  available: number;
  /** Losing wagers taken that were long shots, and that were favourites. */
  longShots: number;
  favourites: number;
  /** The average time to a choice, timeouts included, in ms. */
  meanMs: number;
}

export function reviewOf(r: BestBetResult): RunReview {
  let captured = 0;
  let available = 0;
  let longShots = 0;
  let favourites = 0;
  const rounds = r.rounds.map((round, index) => {
    const best = bestBetBest(round.wagers);
    const value = bestBetChoiceValue(round);
    captured += value ? bestBetDollars(value) : 0;
    available += bestBetDollars(bestBetBestValue(round.wagers));
    const points = bestBetRoundPoints(round);
    if (points < 0 && typeof round.choice === 'number') {
      const w = round.wagers[round.choice];
      if (w && isLongShot(w)) longShots++;
      else if (w && isFavourite(w)) favourites++;
    }
    return { index, round, best, points, isBest: round.choice === best };
  });
  return {
    tally: bestBetTally(r.rounds),
    score: bestBetScore(r.rounds),
    max: r.rounds.length * 100,
    rounds,
    captured,
    available,
    longShots,
    favourites,
    meanMs: r.rounds.reduce((a, x) => a + x.ms, 0) / r.rounds.length,
  };
}
