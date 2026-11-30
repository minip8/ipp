import {
  INTERCEPT_FEEDBACK_MS,
  INTERCEPT_IDEAL_MAX_MS,
  INTERCEPT_IDEAL_MIN_MS,
  INTERCEPT_READY_GAP_MS,
  INTERCEPT_TRIALS,
  type InterceptResult,
  type InterceptTrial,
  intercept,
  interceptCoverOf,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  adviceOf,
  BALL_R,
  ballAt,
  ballStartOf,
  coverSpan,
  currentBall,
  errorText,
  FIELD_W,
  idealMs,
  initRun,
  interceptBalls,
  outcomeOf,
  PREVIEW_LEAD_MS,
  type RunState,
  resultOf,
  reviewOf,
  runReducer,
  runScore,
  sceneAt,
  shotAt,
} from './logic';

const tick = (s: RunState, now: number) => runReducer(s, { type: 'tick', now });
const fire = (s: RunState, now: number) => runReducer(s, { type: 'fire', now });
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;

/** A started run: the countdown over, the first ball waiting at its start. */
function started(mode: string, seed: number): RunState {
  const s = tick(initRun(mode, seed, 0), COUNTDOWN_MS);
  expect([s.phase, s.phaseAt, s.index]).toEqual(['ready', COUNTDOWN_MS, 0]);
  return s;
}

/**
 * Plays a whole run, firing each ball `offset(ball, i)` ms after its ideal moment (null: never),
 * ticking every `stepMs` in between. Returns the final state and when it ended.
 */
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
    // On to the next ball's wait.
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
  it('are a function of the seed and mode', () => {
    expect(interceptBalls(7, 'covered')).toEqual(interceptBalls(7, 'covered'));
    expect(interceptBalls(7, 'covered')).not.toEqual(interceptBalls(8, 'covered'));
    expect(interceptBalls(7, 'open')).toHaveLength(INTERCEPT_TRIALS);
  });

  it('balance the speeds and covers, differ, fit the field, and give the contract’s times', () => {
    // Plain comparisons in the loops, one assertion at the end (expect per ball is slow).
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
            // The cover starts after the ball's start and ends at the crossing.
            const [lo, hi] = span ?? [0, 0];
            const startOk = b.dir === 1 ? lo > start.x + BALL_R : hi < start.x - BALL_R;
            const endOk = b.dir === 1 ? hi === b.cx : lo === b.cx;
            if (!span || !startOk || !endOk) bad(`${at} ball ${i}: cover ${span} from ${start.x}`);
            // Hidden from its time before the crossing: the centre is a radius inside the cover.
            const hideX = ballAt(b, b.ballMs - b.hiddenMs).x;
            if (!near(Math.abs(hideX - (b.dir === 1 ? lo : hi)), BALL_R))
              bad(`${at} ball ${i}: hidden at ${hideX}, cover ${span}`);
          } else if (coverSpan(b) !== null) bad(`${at} ball ${i}: a cover in open`);
          // What a perfect shot of it reports, the contract accepts.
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
    // The moment to fire spreads over its range, so it has to be judged, not counted.
    const lo = Math.min(...ideals);
    const hi = Math.max(...ideals);
    if (lo > INTERCEPT_IDEAL_MIN_MS + 50 || hi < INTERCEPT_IDEAL_MAX_MS - 50)
      bad(`open: ideal moments from ${lo} to ${hi}`);
    expect(problems).toEqual([]);
  });
});

describe('the run', () => {
  it('waits with a practice shot, moves the ball, and settles a shot at its own time', () => {
    let s = initRun('open', 5, 0);
    expect([s.phase, s.frame]).toEqual(['countdown', 3]);
    expect(tick(s, 1500).frame).toBe(2);
    expect(sceneAt(s, 100)).toBeNull();
    s = started('open', 5);
    const b = currentBall(s);
    if (!b) throw new Error();
    expect(s.motionAt).toBe(COUNTDOWN_MS + b.shotMs + INTERCEPT_READY_GAP_MS);
    // A tick that changes nothing returns the same state.
    expect(tick(s, COUNTDOWN_MS + 10)).toBe(s);
    // The ball waits at its start; the practice shot flies its path at the shot's speed.
    expect(sceneAt(s, COUNTDOWN_MS + 100)?.preview).toBeNull();
    const half = sceneAt(s, COUNTDOWN_MS + PREVIEW_LEAD_MS + b.shotMs / 2);
    expect(half?.ball).toEqual(ballStartOf(b));
    expect(half?.preview).toEqual(shotAt(b, b.shotMs / 2));
    // A press while the ball waits is ignored.
    expect(fire(s, COUNTDOWN_MS + 500)).toBe(s);

    s = tick(s, s.motionAt);
    expect([s.phase, s.phaseAt]).toEqual(['moving', s.motionAt]);
    expect(sceneAt(s, s.motionAt + 500)?.ball).toEqual(ballAt(b, 500));
    // Fired 30 ms late: the shot lands at its own time, and a second press changes nothing.
    const at = s.motionAt + idealMs(b) + 30.4;
    s = fire(s, at);
    expect(s.fireMs).toBe(idealMs(b) + 30);
    expect(fire(s, at + 10)).toBe(s);
    const mid = sceneAt(s, s.motionAt + idealMs(b) + 30 + b.shotMs / 2)?.shot;
    expect(mid?.x).toBeCloseTo(shotAt(b, b.shotMs / 2).x);
    expect(mid?.y).toBeCloseTo(shotAt(b, b.shotMs / 2).y);
    expect(tick(s, s.motionAt + b.ballMs + 29).phase).toBe('moving');
    // A late frame draws no further than the moment the shot lands.
    expect(sceneAt(s, s.motionAt + b.ballMs + 500)?.ball).toEqual(ballAt(b, b.ballMs + 30));
    const landed = s.motionAt + b.ballMs + 30;
    s = tick(s, landed + 200);
    expect([s.phase, s.phaseAt]).toEqual(['result', landed]);
    expect(s.trials).toEqual([
      { speed: b.speed, ballMs: b.ballMs, shotMs: b.shotMs, hiddenMs: 0, fireMs: idealMs(b) + 30 },
    ]);
    const frozen = sceneAt(s, landed + 999);
    expect(frozen?.frozen).toBe(true);
    expect(frozen?.ball).toEqual(ballAt(b, b.ballMs + 30));
    expect(frozen?.shot?.x).toBeCloseTo(b.cx);
    expect(runScore(s)).toBe(intercept.score({ trials: s.trials }, 'open'));
    expect(fire(s, landed + 300)).toBe(s);

    // The next ball's wait starts when the meeting has been on screen long enough.
    s = tick(s, landed + INTERCEPT_FEEDBACK_MS);
    expect([s.phase, s.index, s.phaseAt, s.fireMs]).toEqual([
      'ready',
      1,
      landed + INTERCEPT_FEEDBACK_MS,
      null,
    ]);
  });

  it('settles an early shot when it lands and an unshot ball when it arrives', () => {
    let s = tick(started('covered', 9), 200_000);
    // One late tick catches up through every ball: none was fired at.
    expect(s.phase).toBe('over');
    expect(s.trials).toHaveLength(INTERCEPT_TRIALS);
    expect(s.trials.every((t) => t.fireMs === null)).toBe(true);
    expect(runScore(s)).toBe(0);

    s = started('covered', 9);
    const b = currentBall(s);
    if (!b) throw new Error();
    s = tick(s, s.motionAt);
    // Fired 200 ms early: settled when the shot lands, before the ball gets there.
    s = fire(s, s.motionAt + idealMs(b) - 200);
    const landed = s.motionAt + b.ballMs - 200;
    s = tick(s, landed);
    expect([s.phase, s.phaseAt]).toEqual(['result', landed]);
    const scene = sceneAt(s, landed + 50);
    expect(scene?.ball).toEqual(ballAt(b, b.ballMs - 200));
    // Behind the cover at that moment; the review draws it there all the same.
    expect(scene?.hidden).toBe(true);
    // A ball moving behind the cover is hidden from its time, and only until the crossing.
    const m = tick(started('covered', 9), COUNTDOWN_MS + b.shotMs + INTERCEPT_READY_GAP_MS);
    expect(sceneAt(m, m.motionAt + b.ballMs - b.hiddenMs - 1)?.hidden).toBe(false);
    expect(sceneAt(m, m.motionAt + b.ballMs - b.hiddenMs)?.hidden).toBe(true);
  });

  it('a perfect run scores full marks, firing at once or at a fixed delay scores little', () => {
    const problems: string[] = [];
    const bad = (what: string) => {
      if (problems.length < 10) problems.push(what);
    };
    for (const mode of ['open', 'covered']) {
      // The points of firing the same count after the start, every ball, summed over the seeds.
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
        // Within 20 ms either way is still full marks; the ticks do not matter.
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
      // The same count from the start every time earns a sixth of the points at most (about
      // an eighth in practice: the moments to fire spread over nearly two seconds).
      const best = Math.max(...counted.values()) / seeds;
      if (best > (100 * INTERCEPT_TRIALS) / 6) bad(`${mode}: a fixed count scores ${best}`);
    }
    expect(problems).toEqual([]);
  });

  it('reports nothing when stopped before a ball was settled', () => {
    let s = runReducer(initRun('open', 5, 0), { type: 'stop' });
    expect([s.phase, resultOf(s)]).toEqual(['over', null]);
    s = started('open', 5);
    s = tick(s, s.motionAt + 100);
    s = fire(s, s.motionAt + 200);
    s = runReducer(s, { type: 'stop' });
    expect(resultOf(s)).toBeNull();
    expect(tick(s, 999_999)).toBe(s);
  });
});

describe('the review', () => {
  const t = (errorMs: number | null, speed = 0, lead = 0): InterceptTrial => ({
    speed,
    ballMs: 2000,
    shotMs: 500,
    hiddenMs: lead ? 500 + lead : 0,
    fireMs: errorMs === null ? null : 1500 + errorMs,
  });
  const rv = (trials: InterceptTrial[], mode = 'open') =>
    reviewOf({ trials } as InterceptResult, mode);

  it('measures bias, spread and accuracy by speed and cover', () => {
    const r = rv(
      [
        t(-40, 0, 300),
        t(-20, 0, 300),
        t(60, 2, 700),
        t(100, 2, 700),
        t(null, 1, 300),
        t(0, 1, 700),
      ],
      'covered',
    );
    expect(r.all).toMatchObject({ total: 6, fired: 5, meanAbsMs: 44, biasMs: 20 });
    expect(r.hits).toBe(2);
    expect(r.noShots).toBe(1);
    expect(r.spreadMs).toBe(52);
    expect(r.speeds.map((x) => x.biasMs)).toEqual([-30, 0, 80]);
    expect(r.speeds[1]).toMatchObject({ total: 2, fired: 1 });
    expect(r.covers?.short).toMatchObject({ total: 3, fired: 2, meanAbsMs: 30 });
    expect(r.covers?.long).toMatchObject({ total: 3, fired: 3, meanAbsMs: 53, biasMs: 53 });
    expect(r.rows.map((x) => x.cover)).toEqual(['short', 'short', 'long', 'long', 'short', 'long']);
    expect(rv([t(5)]).covers).toBeNull();
  });

  it('words a shot and marks it', () => {
    expect(errorText(0)).toBe('Direct hit');
    expect(errorText(-12)).toBe('Direct hit · 12 ms early');
    expect(errorText(84)).toBe('84 ms late');
    expect(errorText(-150)).toBe('150 ms early');
    expect(errorText(null)).toBe('No shot');
    expect([outcomeOf(30), outcomeOf(-200), outcomeOf(null)]).toEqual([
      'right',
      'wrong',
      'skipped',
    ]);
  });

  it('gives advice that depends on the run', () => {
    expect(adviceOf(rv([t(5), t(-10), t(12)]))).toEqual([expect.stringMatching(/^Steady timing/)]);
    expect(adviceOf(rv([t(90), t(-30), t(160), t(-120), t(200)]))[0]).toMatch(
      /^Your shots landed 60 ms late on average/,
    );
    expect(adviceOf(rv([t(-80), t(-60), t(-70)]))[0]).toMatch(/fired too soon/);
    const pace = adviceOf(rv([t(-60, 0), t(-50, 0), t(70, 2), t(50, 2)]));
    expect(pace.join(' ')).toMatch(/Fast balls caught you late \(60 ms late on average\)/);
    const cover = adviceOf(
      rv([t(10, 0, 300), t(-20, 1, 300), t(150, 0, 700), t(90, 1, 700)], 'covered'),
    );
    expect(cover.join(' ')).toMatch(/long cover your error grew from 15 to 120 ms/);
    expect(cover.join(' ')).toMatch(/tended to fire late/);
    expect(adviceOf(rv([t(null), t(null), t(5)])).join(' ')).toMatch(/^2 balls went by/);
  });
});
