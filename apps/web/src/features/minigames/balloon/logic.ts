/**
 * Balloon risk, in the browser: the balloons of a run (their kinds, looks and burst points, from
 * the seed), the run as a pure reducer, and the numbers of the review. The rules (ranges, counts,
 * the score and the expected value of a stopping point) are the contract's.
 */
import {
  BALLOON_PER_KIND,
  type BalloonEntry,
  type BalloonResult,
  balloonBestExpected,
  balloonBestStop,
  balloonCount,
  balloonExpected,
  balloonRanges,
  balloonScore,
} from '@ipp/contracts';
import { COUNTDOWN_MS, countdownDigit } from '../shell/logic';
import { Rng, shuffled } from '../shell/rng';

/** How long a burst stays on screen before the next balloon. */
export const BURST_MS = 900;
/** How long "+7 banked" stays on screen. */
export const BANK_MS = 600;

const mix = (seed: number, salt: number) => (seed ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0;

/** The kinds of a run's balloons in order: all 0 in `classic`, eight of each shuffled in `colours`. */
export function balloonKinds(mode: string, seed: number): number[] {
  const ranges = balloonRanges(mode);
  if (ranges.length === 1) return Array.from({ length: balloonCount(mode) }, () => 0);
  const deck = ranges.flatMap((_, kind) => Array.from({ length: BALLOON_PER_KIND }, () => kind));
  return shuffled(deck, new Rng(mix(seed, 0x5eed)));
}

/**
 * Which look each range wears in a run: `looks[kind]` is an index into `BALLOON_LOOKS`. In
 * `classic` the one kind wears the first look.
 */
export function balloonLooks(mode: string, seed: number): number[] {
  const ranges = balloonRanges(mode);
  if (ranges.length === 1) return [0];
  return shuffled(
    ranges.map((_, i) => i),
    new Rng(mix(seed, 0x100c)),
  );
}

/** The hidden burst point of the `index`-th balloon, uniform in 1..n: the pump that reaches it bursts. */
export function burstPointAt(seed: number, index: number, n: number): number {
  return new Rng(mix(seed, 1000 + index)).int(1, n);
}

export type Phase = 'countdown' | 'pumping' | 'burst' | 'banked' | 'over';

export interface RunState {
  mode: string;
  seed: number;
  phase: Phase;
  phaseAt: number;
  /** The countdown's digit (only used in the countdown). */
  frame: number;
  kinds: number[];
  /** The balloon being pumped (or the one just finished, in `burst` and `banked`). */
  index: number;
  pumps: number;
  balloons: BalloonEntry[];
}

export type RunAction =
  | { type: 'tick'; now: number }
  | { type: 'pump'; now: number }
  | { type: 'bank'; now: number }
  | { type: 'stop' };

export const initRun = (mode: string, seed: number, now: number): RunState => ({
  mode,
  seed,
  phase: 'countdown',
  phaseAt: now,
  frame: 3,
  kinds: balloonKinds(mode, seed),
  index: 0,
  pumps: 0,
  balloons: [],
});

export const rangeOf = (s: RunState, index = s.index) =>
  balloonRanges(s.mode)[s.kinds[index] ?? 0] ?? 32;

function next(s: RunState, at: number): RunState {
  if (s.balloons.length >= s.kinds.length) return { ...s, phase: 'over', phaseAt: at };
  return { ...s, phase: 'pumping', phaseAt: at, index: s.balloons.length, pumps: 0 };
}

function tick(s: RunState, now: number): RunState {
  const t = now - s.phaseAt;
  if (s.phase === 'countdown') {
    const digit = countdownDigit(t);
    if (digit === null) return next(s, s.phaseAt + COUNTDOWN_MS);
    return digit === s.frame ? s : { ...s, frame: digit };
  }
  if (s.phase === 'burst' && t >= BURST_MS) return next(s, s.phaseAt + BURST_MS);
  if (s.phase === 'banked' && t >= BANK_MS) return next(s, s.phaseAt + BANK_MS);
  return s;
}

export function runReducer(s: RunState, a: RunAction): RunState {
  if (s.phase === 'over') return s;
  switch (a.type) {
    case 'tick':
      return tick(s, a.now);
    case 'pump': {
      if (s.phase !== 'pumping') return s;
      const pumps = s.pumps + 1;
      const kind = s.kinds[s.index] ?? 0;
      if (pumps >= burstPointAt(s.seed, s.index, rangeOf(s)))
        return {
          ...s,
          phase: 'burst',
          phaseAt: a.now,
          pumps,
          balloons: [...s.balloons, { kind, pumps, burst: true }],
        };
      return { ...s, pumps };
    }
    case 'bank':
      if (s.phase !== 'pumping' || s.pumps < 1) return s;
      return {
        ...s,
        phase: 'banked',
        phaseAt: a.now,
        balloons: [...s.balloons, { kind: s.kinds[s.index] ?? 0, pumps: s.pumps, burst: false }],
      };
    case 'stop':
      return { ...s, phase: 'over' };
  }
}

/** What the run reports: the balloons finished, null when none was. */
export const resultOf = (s: RunState): BalloonResult | null =>
  s.balloons.length > 0 ? { balloons: s.balloons } : null;

/** The banked total, the same number the API will score. */
export const bankedOf = (s: RunState) => balloonScore({ balloons: s.balloons });

/** The balloon's size on screen, 0 to 1 of the stage, for `pumps` pumps (32 still fits). */
export const balloonScale = (pumps: number) => 0.4 + 0.6 * Math.min(1, pumps / 32);

// ---------------------------------------------------------------- the review

const mean = (xs: readonly number[]) =>
  xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;

export interface KindReview {
  kind: number;
  n: number;
  best: number;
  bestExpected: number;
  balloons: number;
  burst: number;
  banked: number;
  /** Average pumps on banked balloons, null when none was banked. */
  average: number | null;
  /** What a plan of stopping at `average` earns a balloon on average. */
  averageExpected: number | null;
}

export interface BalloonReview {
  points: number;
  balloons: number;
  burst: number;
  /** Average pumps on banked balloons over the run (the adjusted average). */
  average: number | null;
  /** The best plan's expected score over the balloons played. */
  bestExpected: number;
  /** points / bestExpected. */
  share: number;
  kinds: KindReview[];
  /**
   * Pumps on a banked balloon as a share of its best stopping point, averaged over balloons that
   * follow a burst and over those that follow a bank (null with fewer than two of either).
   */
  afterBurst: number | null;
  afterBank: number | null;
  /** The banked averages of all of the run's banked balloons, as a share of the best stop. */
  relative: number | null;
  /** In `colours`: whether the averages rise with the ranges (null without one of each banked). */
  toldApart: boolean | null;
}

export function reviewOf(r: BalloonResult, mode: string): BalloonReview {
  const ranges = balloonRanges(mode);
  const kinds = ranges.map((n, kind): KindReview => {
    const mine = r.balloons.filter((b) => b.kind === kind);
    const banked = mine.filter((b) => !b.burst).map((b) => b.pumps);
    const average = mean(banked);
    return {
      kind,
      n,
      best: balloonBestStop(n),
      bestExpected: balloonBestExpected(n),
      balloons: mine.length,
      burst: mine.length - banked.length,
      banked: banked.length,
      average,
      averageExpected: average === null ? null : balloonExpected(n, average),
    };
  });
  const bankedAll = r.balloons.filter((b) => !b.burst);
  const rel = (b: BalloonEntry) => b.pumps / balloonBestStop(ranges[b.kind] ?? 32);
  const after = (burst: boolean) => {
    const xs = r.balloons
      .slice(1)
      .filter((b, i) => !b.burst && r.balloons[i]?.burst === burst)
      .map(rel);
    return xs.length >= 2 ? mean(xs) : null;
  };
  const bestExpected = r.balloons.reduce(
    (sum, b) => sum + balloonBestExpected(ranges[b.kind] ?? 32),
    0,
  );
  const points = balloonScore(r);
  const averages = kinds.map((k) => k.average);
  return {
    points,
    balloons: r.balloons.length,
    burst: r.balloons.length - bankedAll.length,
    average: mean(bankedAll.map((b) => b.pumps)),
    bestExpected,
    share: bestExpected > 0 ? points / bestExpected : 0,
    kinds: kinds.filter((k) => k.balloons > 0),
    afterBurst: after(true),
    afterBank: after(false),
    relative: mean(bankedAll.map(rel)),
    toldApart:
      ranges.length < 2 || averages.some((a) => a === null)
        ? null
        : averages.every((a, i) => i === 0 || (a ?? 0) > (averages[i - 1] ?? 0)),
  };
}

/** One decimal, dropping ".0": 6.5, 8. */
export const oneDecimal = (x: number) => String(Math.round(x * 10) / 10);

/** "You banked at about 9 pumps on average. Stopping at 16 earns 8 …; stopping at 9 earns about 6.5." */
export function kindSentence(k: KindReview): string {
  if (k.average === null || k.averageExpected === null)
    return `You banked none of these. Stopping at ${k.best} earns ${oneDecimal(k.bestExpected)} points a balloon on average.`;
  const at = Math.round(k.average);
  const best = `Stopping at ${k.best} earns ${oneDecimal(k.bestExpected)} points a balloon on average`;
  if (at === k.best)
    return `You banked at about ${at} pumps on average, right at the best stopping point. ${best}.`;
  return `You banked at about ${at} pumps on average. ${best}; stopping at ${at} earns about ${oneDecimal(balloonExpected(k.n, at))}.`;
}

/** The advice of the run, a few short paragraphs. */
export function adviceOf(rv: BalloonReview, mode: string): string[] {
  const out: string[] = [];
  const r = rv.relative;
  if (r === null)
    out.push(
      'Every balloon burst before you banked it. Bank somewhere: half of the range is the plan that earns most.',
    );
  else if (r < 0.8)
    out.push(
      'You stopped well short of half the range, as most people do. That leaves expected points on the table: a burst costs only that balloon, so pumping on to about half earns more over a run.',
    );
  else if (r > 1.2)
    out.push(
      'You pumped past half the range. Beyond that point each extra pump risks more than it adds: the chance of losing everything grows faster than the point it gains.',
    );
  else
    out.push(
      'Your stopping point was close to half the range, the plan that earns most on average.',
    );
  if (rv.afterBurst !== null && rv.afterBank !== null && rv.afterBurst < rv.afterBank * 0.85) {
    const less = Math.round((1 - rv.afterBurst / rv.afterBank) * 100);
    out.push(
      `After a burst you pumped about ${less}% less on the next balloon than after a bank. The balloons are independent: a burst says nothing about the next one.`,
    );
  }
  if (mode === 'colours' && rv.toldApart !== null)
    out.push(
      rv.toldApart
        ? 'You told the three kinds apart: your stopping points rose with their ranges.'
        : 'Your stopping points did not rise with the ranges: watch how far each look goes before it bursts and set a stopping point for each.',
    );
  out.push(
    'With luck involved, one run’s score is noisy. Judge a run by its stopping points, not its points.',
  );
  return out;
}
