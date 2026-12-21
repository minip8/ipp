import {
  INTERCEPT_COVER_LEAD_MS,
  INTERCEPT_COVERS,
  INTERCEPT_FEEDBACK_MS,
  INTERCEPT_FULL_MS,
  INTERCEPT_IDEAL_MAX_MS,
  INTERCEPT_IDEAL_MIN_MS,
  INTERCEPT_PER_SPEED,
  INTERCEPT_READY_GAP_MS,
  INTERCEPT_SHOT_MAX_MS,
  INTERCEPT_SHOT_MIN_MS,
  INTERCEPT_SIGHT_MIN_MS,
  INTERCEPT_SPEEDS,
  type InterceptCover,
  type InterceptResult,
  type InterceptTrial,
  interceptCoverOf,
  interceptCredit,
  interceptErrorMs,
  interceptScore,
} from '@ipp/contracts';
import { COUNTDOWN_MS, countdownDigit } from '../shell/logic';
import { Rng, shuffled } from '../shell/rng';

export const FIELD_W = 560;
export const FIELD_H = 270;
const BALL_SPEEDS = [50, 80, 120] as const;
export const BALL_R = 14;
export const SHOT_R = 8;
const EDGE = 16;
const CROSS_X: readonly [number, number] = [170, 390];
const CROSS_Y: readonly [number, number] = [60, 120];
export const LAUNCHER_Y = FIELD_H - 24;
const LAUNCHER_REACH = 220;
const LAUNCHER_X: readonly [number, number] = [40, FIELD_W - 40];
const MAX_TRACK = FIELD_W - EDGE - CROSS_X[0];
const PREVIEW_LEAD_MS = 300;

export interface InterceptBall {
  speed: number;
  ballMs: number;
  shotMs: number;
  hiddenMs: number;
  dir: 1 | -1;
  cx: number;
  cy: number;
  lx: number;
}

const ballSpeed = (b: Pick<InterceptBall, 'speed'>) => BALL_SPEEDS[b.speed] ?? BALL_SPEEDS[0];
const trackLength = (b: InterceptBall) => (ballSpeed(b) * b.ballMs) / 1000;
const coverLength = (b: InterceptBall) => (ballSpeed(b) * b.hiddenMs) / 1000;
export const idealMs = (b: Pick<InterceptBall, 'ballMs' | 'shotMs'>) => b.ballMs - b.shotMs;

const mix = (seed: number, salt: number) => (seed ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0;

function drawBall(
  rng: Rng,
  mode: string,
  speed: number,
  cover: InterceptCover | null,
  seen: Set<string>,
): InterceptBall {
  const v = BALL_SPEEDS[speed] ?? BALL_SPEEDS[0];
  for (let attempt = 0; attempt < 1000; attempt++) {
    const fallback = attempt >= 300;
    const nudge = attempt - 300;
    const shotMs = fallback
      ? INTERCEPT_SHOT_MIN_MS
      : rng.int(INTERCEPT_SHOT_MIN_MS, INTERCEPT_SHOT_MAX_MS);
    const ideal = fallback
      ? INTERCEPT_IDEAL_MIN_MS + nudge
      : rng.int(INTERCEPT_IDEAL_MIN_MS, INTERCEPT_IDEAL_MAX_MS);
    const ballMs = ideal + shotMs;
    let hiddenMs = 0;
    if (mode === 'covered' && cover) {
      // The ball goes out of sight `lead` before the moment to fire, after at least the sight
      // the contract asks for (a long cover cannot come with the earliest moments).
      const [lo, hi] = INTERCEPT_COVER_LEAD_MS[cover];
      const top = Math.min(hi, ideal - INTERCEPT_SIGHT_MIN_MS);
      if (top < lo) continue;
      hiddenMs = shotMs + rng.int(lo, top);
    }
    const d = (v * ballMs) / 1000;
    if (d > MAX_TRACK) continue;
    const key = `${speed}:${ballMs}:${shotMs}:${hiddenMs}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const dir: 1 | -1 = rng.chance(0.5) ? 1 : -1;
    // The start, `d` before the crossing, must be inside the field.
    const cx =
      dir === 1
        ? rng.int(Math.ceil(Math.max(CROSS_X[0], EDGE + d)), CROSS_X[1])
        : rng.int(CROSS_X[0], Math.floor(Math.min(CROSS_X[1], FIELD_W - EDGE - d)));
    const cy = rng.int(CROSS_Y[0], CROSS_Y[1]);
    const lx = rng.int(
      Math.max(LAUNCHER_X[0], cx - LAUNCHER_REACH),
      Math.min(LAUNCHER_X[1], cx + LAUNCHER_REACH),
    );
    return { speed, ballMs, shotMs, hiddenMs, dir, cx, cy, lx };
  }
  throw new Error('no ball fits the field');
}

/**
 * The balls of a run, a function of the seed and mode alone: six of each speed in a shuffled
 * order, and in `covered` nine short covers and nine long ones, dealt so that each speed has
 * three of each. No two balls have the same times.
 */
export function interceptBalls(seed: number, mode: string): InterceptBall[] {
  const rng = new Rng(mix(seed, 0x1ce));
  const deck: [number, InterceptCover | null][] = [];
  for (let speed = 0; speed < INTERCEPT_SPEEDS.length; speed++)
    for (let i = 0; i < INTERCEPT_PER_SPEED; i++)
      deck.push([speed, mode === 'covered' ? (INTERCEPT_COVERS[i % 2] ?? 'short') : null]);
  const seen = new Set<string>();
  return shuffled(deck, rng).map(([speed, cover]) => drawBall(rng, mode, speed, cover, seen));
}

export interface Point {
  x: number;
  y: number;
}
const launcherOf = (b: InterceptBall): Point => ({ x: b.lx, y: LAUNCHER_Y });
export const ballStartOf = (b: InterceptBall): Point => ({
  x: b.cx - b.dir * trackLength(b),
  y: b.cy,
});

export function ballAt(b: InterceptBall, t: number): Point {
  const s = (ballSpeed(b) * Math.max(0, t)) / 1000;
  return { x: b.cx - b.dir * (trackLength(b) - s), y: b.cy };
}

export function shotAt(b: InterceptBall, t: number): Point {
  const f = Math.max(0, t) / b.shotMs;
  const l = launcherOf(b);
  return { x: l.x + (b.cx - l.x) * f, y: l.y + (b.cy - l.y) * f };
}

export function coverSpan(b: InterceptBall): [number, number] | null {
  if (b.hiddenMs <= 0) return null;
  const near = b.cx - b.dir * (coverLength(b) + BALL_R);
  return b.dir === 1 ? [near, b.cx] : [b.cx, near];
}

export type Phase = 'countdown' | 'ready' | 'moving' | 'result' | 'over';

export interface RunState {
  mode: string;
  seed: number;
  balls: InterceptBall[];
  phase: Phase;
  phaseAt: number;
  frame: number;
  index: number;
  motionAt: number;
  fireMs: number | null;
  trials: InterceptTrial[];
}

type RunAction = { type: 'tick'; now: number } | { type: 'fire'; now: number } | { type: 'stop' };

export const initRun = (mode: string, seed: number, now: number): RunState => ({
  mode,
  seed,
  balls: interceptBalls(seed, mode),
  phase: 'countdown',
  phaseAt: now,
  frame: 3,
  index: 0,
  motionAt: now + COUNTDOWN_MS,
  fireMs: null,
  trials: [],
});

export const currentBall = (s: RunState): InterceptBall | null => s.balls[s.index] ?? null;

const resolveMs = (b: InterceptBall, fireMs: number | null) =>
  fireMs === null ? b.ballMs : fireMs + b.shotMs;

export const runScore = (s: RunState) => interceptScore(s.trials);

function ready(s: RunState, index: number, at: number): RunState {
  const ball = s.balls[index];
  if (!ball) return { ...s, phase: 'over', phaseAt: at };
  return {
    ...s,
    phase: 'ready',
    phaseAt: at,
    index,
    motionAt: at + ball.shotMs + INTERCEPT_READY_GAP_MS,
    fireMs: null,
  };
}

function tick(s0: RunState, now: number): RunState {
  let s = s0;
  if (s.phase === 'countdown') {
    const digit = countdownDigit(now - s.phaseAt);
    if (digit !== null) return digit === s.frame ? s : { ...s, frame: digit };
    s = ready(s, 0, s.phaseAt + COUNTDOWN_MS);
  }
  for (;;) {
    if (s.phase === 'over') return s;
    const ball = currentBall(s);
    if (!ball) return { ...s, phase: 'over' };
    if (s.phase === 'ready') {
      if (now < s.motionAt) return s;
      s = { ...s, phase: 'moving', phaseAt: s.motionAt };
    } else if (s.phase === 'moving') {
      const due = s.motionAt + resolveMs(ball, s.fireMs);
      if (now < due) return s;
      const trial: InterceptTrial = {
        speed: ball.speed,
        ballMs: ball.ballMs,
        shotMs: ball.shotMs,
        hiddenMs: ball.hiddenMs,
        fireMs: s.fireMs,
      };
      s = { ...s, phase: 'result', phaseAt: due, trials: [...s.trials, trial] };
    } else {
      const due = s.phaseAt + INTERCEPT_FEEDBACK_MS;
      if (now < due) return s;
      s = ready(s, s.index + 1, due);
    }
  }
}

export function runReducer(s: RunState, a: RunAction): RunState {
  if (s.phase === 'over') return s;
  switch (a.type) {
    case 'tick':
      return tick(s, a.now);
    case 'fire': {
      const at = tick(s, a.now);
      const ball = currentBall(at);
      if (at.phase !== 'moving' || at.fireMs !== null || !ball) return at;
      const fireMs = Math.min(Math.max(0, Math.round(a.now - at.motionAt)), ball.ballMs - 1);
      return { ...at, fireMs };
    }
    case 'stop':
      return { ...s, phase: 'over' };
  }
}

export const resultOf = (s: RunState): InterceptResult | null =>
  s.trials.length > 0 ? { trials: s.trials } : null;

export interface Scene {
  ball: Point;
  shot: Point | null;
  preview: Point | null;
  hidden: boolean;
  frozen: boolean;
}

/**
 * What is drawn at `now`. While the ball moves the time is clamped to its settling, so a frame
 * that comes a little late never draws past what the reducer will record; once settled the scene
 * stands still at that instant (the shot at the crossing, the ball where it was).
 */
export function sceneAt(s: RunState, now: number): Scene | null {
  const ball = currentBall(s);
  if (!ball || s.phase === 'countdown' || s.phase === 'over') return null;
  if (s.phase === 'ready') {
    const t = now - (s.phaseAt + PREVIEW_LEAD_MS);
    return {
      ball: ballAt(ball, 0),
      shot: null,
      preview: t >= 0 && t <= ball.shotMs ? shotAt(ball, t) : null,
      hidden: false,
      frozen: false,
    };
  }
  const settled = s.phase === 'result';
  const fireMs = settled ? (s.trials.at(-1)?.fireMs ?? null) : s.fireMs;
  const end = resolveMs(ball, fireMs);
  const t = settled ? end : Math.min(now - s.motionAt, end);
  return {
    ball: ballAt(ball, t),
    shot: fireMs === null || t < fireMs ? null : shotAt(ball, t - fireMs),
    preview: null,
    hidden: ball.hiddenMs > 0 && t >= ball.ballMs - ball.hiddenMs && t < ball.ballMs,
    frozen: settled,
  };
}

export const SPEED_LABELS = ['Slow', 'Medium', 'Fast'] as const;
export const COVER_LABELS: Record<InterceptCover, string> = {
  short: 'Short cover',
  long: 'Long cover',
};

export function errorText(errorMs: number | null): string {
  if (errorMs === null) return 'No shot';
  if (Math.abs(errorMs) <= INTERCEPT_FULL_MS)
    return errorMs === 0
      ? 'Direct hit'
      : `Direct hit · ${Math.abs(errorMs)} ms ${errorMs < 0 ? 'early' : 'late'}`;
  return `${Math.abs(errorMs)} ms ${errorMs < 0 ? 'early' : 'late'}`;
}

export function outcomeOf(errorMs: number | null): 'right' | 'wrong' | 'skipped' {
  if (errorMs === null) return 'skipped';
  return interceptCredit(errorMs) >= 50 ? 'right' : 'wrong';
}

const mean = (xs: readonly number[]) =>
  xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;

export interface InterceptTally {
  total: number;
  fired: number;
  meanCredit: number | null;
  meanAbsMs: number | null;
  biasMs: number | null;
}

function tally(trials: readonly InterceptTrial[]): InterceptTally {
  const errors = trials.map(interceptErrorMs).filter((e): e is number => e !== null);
  const round = (v: number | null) => (v === null ? null : Math.round(v));
  return {
    total: trials.length,
    fired: errors.length,
    meanCredit: round(mean(trials.map((t) => interceptCredit(interceptErrorMs(t))))),
    meanAbsMs: round(mean(errors.map(Math.abs))),
    biasMs: round(mean(errors)),
  };
}

export interface InterceptReview {
  all: InterceptTally;
  spreadMs: number | null;
  hits: number;
  noShots: number;
  speeds: InterceptTally[];
  covers: Record<InterceptCover, InterceptTally> | null;
  rows: {
    index: number;
    trial: InterceptTrial;
    errorMs: number | null;
    credit: number;
    cover: InterceptCover | null;
  }[];
}

export function reviewOf(r: InterceptResult, mode: string): InterceptReview {
  const errors = r.trials.map(interceptErrorMs).filter((e): e is number => e !== null);
  const m = mean(errors);
  const spread =
    m === null || errors.length < 2
      ? null
      : Math.round(Math.sqrt(errors.reduce((s, e) => s + (e - m) ** 2, 0) / errors.length));
  return {
    all: tally(r.trials),
    spreadMs: spread,
    hits: errors.filter((e) => Math.abs(e) <= INTERCEPT_FULL_MS).length,
    noShots: r.trials.length - errors.length,
    speeds: INTERCEPT_SPEEDS.map((_, i) => tally(r.trials.filter((t) => t.speed === i))),
    covers:
      mode === 'covered'
        ? {
            short: tally(r.trials.filter((t) => interceptCoverOf(t) === 'short')),
            long: tally(r.trials.filter((t) => interceptCoverOf(t) === 'long')),
          }
        : null,
    rows: r.trials.map((trial, index) => {
      const errorMs = interceptErrorMs(trial);
      return {
        index,
        trial,
        errorMs,
        credit: interceptCredit(errorMs),
        cover: mode === 'covered' ? interceptCoverOf(trial) : null,
      };
    }),
  };
}

const LARGE_BIAS_MS = 40;

const lateness = (ms: number) => `${Math.abs(ms)} ms ${ms < 0 ? 'early' : 'late'}`;

export function adviceOf(rv: InterceptReview): string[] {
  const out: string[] = [];
  const bias = rv.all.biasMs;
  if (rv.all.fired >= 3 && bias !== null && Math.abs(bias) >= LARGE_BIAS_MS)
    out.push(
      bias > 0
        ? `Your shots landed ${lateness(bias)} on average: you waited too long. The shot needs its whole flight, so fire while the ball still looks some way off.`
        : `Your shots landed ${lateness(bias)} on average: you fired too soon. Let the ball come a little closer before you fire.`,
    );
  const [slow, , fast] = rv.speeds;
  if (
    slow &&
    fast &&
    slow.biasMs !== null &&
    fast.biasMs !== null &&
    slow.fired >= 2 &&
    fast.fired >= 2 &&
    fast.biasMs - slow.biasMs >= LARGE_BIAS_MS
  )
    out.push(
      `Fast balls caught you late (${lateness(fast.biasMs)} on average) and slow ones early (${lateness(slow.biasMs)}). That is the usual pull towards an average pace: judge each ball's speed from its first half-second, and trust it.`,
    );
  if (rv.covers) {
    const { short, long } = rv.covers;
    if (
      short.meanAbsMs !== null &&
      long.meanAbsMs !== null &&
      long.meanAbsMs - short.meanAbsMs >= 30
    )
      out.push(
        `Behind a long cover your error grew from ${short.meanAbsMs} to ${long.meanAbsMs} ms. Count the ball's pace while you can see it (a beat for each stretch of track) and keep counting once it is hidden.`,
      );
    if (long.biasMs !== null && long.fired >= 2 && Math.abs(long.biasMs) >= LARGE_BIAS_MS)
      out.push(
        long.biasMs > 0
          ? 'Behind the long cover you tended to fire late: a hidden ball is easy to imagine slowing down. It keeps its speed.'
          : 'Behind the long cover you tended to fire early: a hidden ball is easy to imagine speeding up. It keeps its speed.',
      );
  }
  if (rv.noShots >= 2)
    out.push(
      `${rv.noShots} balls went by without a shot. A shot that is late still has a chance; no shot scores nothing.`,
    );
  if (out.length === 0)
    out.push(
      rv.spreadMs !== null && rv.spreadMs <= 50
        ? 'Steady timing with no lean either way. The points now come from tightening the spread: aim to land inside the 20 ms of a direct hit.'
        : 'No single habit stands out: your misses fell both early and late. Watch the practice shot each time, and fire on the ball’s pace, not on a count you learned from the last ball.',
    );
  return out;
}

export const TYPICAL =
  'With the ball in sight, a practised player usually lands within 30 to 60 ms; behind a cover, errors of 80 to 150 ms are common.';
