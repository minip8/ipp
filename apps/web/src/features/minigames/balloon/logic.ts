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

export const BURST_MS = 900;
export const BANK_MS = 600;

const mix = (seed: number, salt: number) => (seed ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0;

export function balloonKinds(mode: string, seed: number): number[] {
  const ranges = balloonRanges(mode);
  if (ranges.length === 1) return Array.from({ length: balloonCount(mode) }, () => 0);
  const deck = ranges.flatMap((_, kind) => Array.from({ length: BALLOON_PER_KIND }, () => kind));
  return shuffled(deck, new Rng(mix(seed, 0x5eed)));
}

export function balloonLooks(mode: string, seed: number): number[] {
  const ranges = balloonRanges(mode);
  if (ranges.length === 1) return [0];
  return shuffled(
    ranges.map((_, i) => i),
    new Rng(mix(seed, 0x100c)),
  );
}

export function burstPointAt(seed: number, index: number, n: number): number {
  return new Rng(mix(seed, 1000 + index)).int(1, n);
}

type Phase = 'countdown' | 'pumping' | 'burst' | 'banked' | 'over';

interface RunState {
  mode: string;
  seed: number;
  phase: Phase;
  phaseAt: number;
  frame: number;
  kinds: number[];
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

export const resultOf = (s: RunState): BalloonResult | null =>
  s.balloons.length > 0 ? { balloons: s.balloons } : null;

export const bankedOf = (s: RunState) => balloonScore({ balloons: s.balloons });

export const balloonScale = (pumps: number) => 0.4 + 0.6 * Math.min(1, pumps / 32);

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
  average: number | null;
  averageExpected: number | null;
}

interface BalloonReview {
  points: number;
  balloons: number;
  burst: number;
  average: number | null;
  bestExpected: number;
  share: number;
  kinds: KindReview[];
  afterBurst: number | null;
  afterBank: number | null;
  relative: number | null;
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

export const oneDecimal = (x: number) => String(Math.round(x * 10) / 10);

export function kindSentence(k: KindReview): string {
  if (k.average === null || k.averageExpected === null)
    return `You banked none of these. Stopping at ${k.best} earns ${oneDecimal(k.bestExpected)} points a balloon on average.`;
  const at = Math.round(k.average);
  const best = `Stopping at ${k.best} earns ${oneDecimal(k.bestExpected)} points a balloon on average`;
  if (at === k.best)
    return `You banked at about ${at} pumps on average, right at the best stopping point. ${best}.`;
  return `You banked at about ${at} pumps on average. ${best}; stopping at ${at} earns about ${oneDecimal(balloonExpected(k.n, at))}.`;
}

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
