import {
  INTERCEPT_IDEAL_MAX_MS,
  INTERCEPT_IDEAL_MIN_MS,
  INTERCEPT_TRIALS,
  type InterceptTrial,
  intercept,
  interceptCoverOf,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  BALL_R,
  ballAt,
  ballStartOf,
  coverSpan,
  currentBall,
  FIELD_W,
  idealMs,
  initRun,
  interceptBalls,
  type RunState,
  resultOf,
  runReducer,
  runScore,
  shotAt,
} from './logic';

const tick = (s: RunState, now: number) => runReducer(s, { type: 'tick', now });
const fire = (s: RunState, now: number) => runReducer(s, { type: 'fire', now });
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;

function started(mode: string, seed: number): RunState {
  const s = tick(initRun(mode, seed, 0), COUNTDOWN_MS);
  expect([s.phase, s.phaseAt, s.index]).toEqual(['ready', COUNTDOWN_MS, 0]);
  return s;
}

function play(
  mode: string,
  seed: number,
  offset: (i: number) => number | null,
  stepMs = 16,
): [RunState, number] {
  let s = started(mode, seed);
  let now = COUNTDOWN_MS;
  let i = 0;
  while (s.phase !== 'over') {
    const ball = currentBall(s);
    if (!ball) throw new Error('no ball');
    const off = offset(i);
    if (off !== null) {
      const at = s.motionAt + Math.max(0, idealMs(ball) + off);
      while (now + stepMs < at) {
        now += stepMs;
        s = tick(s, now);
      }
      now = at;
      s = fire(s, now);
    }
    const index = s.index;
    while (s.phase !== 'over' && s.index === index) {
      now += stepMs;
      s = tick(s, now);
    }
    i++;
  }
  return [s, now];
}

describe('balls', () => {
  it('balance the speeds and covers, differ, fit the field, and give the contract’s times', () => {
    const problems: string[] = [];
    const bad = (what: string) => {
      if (problems.length < 10) problems.push(what);
    };
    const ideals: number[] = [];
    for (const mode of ['open', 'covered']) {
      for (let seed = 1; seed <= 300; seed++) {
        const at = `${mode} seed ${seed}`;
        const balls = interceptBalls(seed * 7919, mode);
        const perSpeed = [0, 0, 0];
        const perCover = new Map<string, number>();
        const keys = new Set<string>();
        let right = 0;
        for (const [i, b] of balls.entries()) {
          perSpeed[b.speed] = (perSpeed[b.speed] ?? 0) + 1;
          if (b.dir === 1) right++;
          keys.add(`${b.speed}:${b.ballMs}:${b.shotMs}:${b.hiddenMs}`);
          const start = ballStartOf(b);
          if (start.x < BALL_R || start.x > FIELD_W - BALL_R)
            bad(`${at} ball ${i}: starts at ${start.x}`);
          if (!near(ballAt(b, b.ballMs).x, b.cx)) bad(`${at} ball ${i}: misses the crossing`);
          const s = shotAt(b, b.shotMs);
          if (!near(s.x, b.cx) || !near(s.y, b.cy))
            bad(`${at} ball ${i}: the shot misses the crossing`);
          if (mode === 'open') ideals.push(idealMs(b));
          if (mode === 'covered') {
            const c = interceptCoverOf(b);
            perCover.set(`${b.speed}:${c}`, (perCover.get(`${b.speed}:${c}`) ?? 0) + 1);
            const span = coverSpan(b);
            const [lo, hi] = span ?? [0, 0];
            const startOk = b.dir === 1 ? lo > start.x + BALL_R : hi < start.x - BALL_R;
            const endOk = b.dir === 1 ? hi === b.cx : lo === b.cx;
            if (!span || !startOk || !endOk) bad(`${at} ball ${i}: cover ${span} from ${start.x}`);
            const hideX = ballAt(b, b.ballMs - b.hiddenMs).x;
            if (!near(Math.abs(hideX - (b.dir === 1 ? lo : hi)), BALL_R))
              bad(`${at} ball ${i}: hidden at ${hideX}, cover ${span}`);
          } else if (coverSpan(b) !== null) bad(`${at} ball ${i}: a cover in open`);
        }
        const trials: InterceptTrial[] = balls.map((b) => ({
          speed: b.speed,
          ballMs: b.ballMs,
          shotMs: b.shotMs,
          hiddenMs: b.hiddenMs,
          fireMs: idealMs(b),
        }));
        const refused = intercept.check?.({ trials }, mode, 120_000) ?? [];
        if (refused.length > 0) bad(`${at}: ${refused.join('; ')}`);
        if (perSpeed.some((n) => n !== 6)) bad(`${at}: speeds ${perSpeed}`);
        if (mode === 'covered' && [...perCover.values()].some((n) => n !== 3))
          bad(`${at}: covers ${[...perCover.entries()]}`);
        if (keys.size !== balls.length) bad(`${at}: two balls alike`);
        if (right < 3 || right > 15) bad(`${at}: ${right} of 18 run right`);
      }
    }
    const lo = Math.min(...ideals);
    const hi = Math.max(...ideals);
    if (lo > INTERCEPT_IDEAL_MIN_MS + 50 || hi < INTERCEPT_IDEAL_MAX_MS - 50)
      bad(`open: ideal moments from ${lo} to ${hi}`);
    expect(problems).toEqual([]);
  });
});

describe('the run', () => {
  it('a perfect run scores full marks, firing at once or at a fixed delay scores little', () => {
    const problems: string[] = [];
    const bad = (what: string) => {
      if (problems.length < 10) problems.push(what);
    };
    for (const mode of ['open', 'covered']) {
      const counted = new Map<number, number>();
      const seeds = 12;
      for (let seed = 1; seed <= seeds; seed++) {
        const at = `${mode} seed ${seed}`;
        const [perfect, end] = play(mode, seed, () => 0);
        const r = resultOf(perfect);
        if (!r || r.trials.length !== INTERCEPT_TRIALS) {
          bad(`${at}: ${r?.trials.length} balls`);
          continue;
        }
        if (runScore(perfect) !== 100 * INTERCEPT_TRIALS)
          bad(`${at}: perfect scores ${runScore(perfect)}`);
        const refused = intercept.check?.(r, mode, end) ?? [];
        if (refused.length > 0) bad(`${at}: ${refused.join('; ')}`);
        if (end > intercept.maxElapsedMs(mode)) bad(`${at}: ${end} ms, past the longest run`);
        const [close] = play(mode, seed, (i) => (i % 2 ? 20 : -20), 50);
        if (runScore(close) !== 100 * INTERCEPT_TRIALS)
          bad(`${at}: ±20 ms scores ${runScore(close)}`);
        const [mashed] = play(mode, seed, () => -100_000);
        if (runScore(mashed) !== 0) bad(`${at}: firing at once scores ${runScore(mashed)}`);
        const balls = interceptBalls(seed, mode);
        const ideal = (i: number) => {
          const b = balls[i];
          if (!b) throw new Error('no ball');
          return idealMs(b);
        };
        for (const delay of [1300, 1600, 1900]) {
          const [s] = play(mode, seed, (i) => delay - ideal(i), 50);
          counted.set(delay, (counted.get(delay) ?? 0) + runScore(s));
        }
        const [none] = play(mode, seed, () => null, 50);
        if (resultOf(none)?.trials.some((t) => t.fireMs !== null))
          bad(`${at}: a shot from nowhere`);
      }
      const best = Math.max(...counted.values()) / seeds;
      if (best > (100 * INTERCEPT_TRIALS) / 6) bad(`${mode}: a fixed count scores ${best}`);
    }
    expect(problems).toEqual([]);
  });
});
