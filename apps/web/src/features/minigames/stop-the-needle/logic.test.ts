import {
  STOP_THE_NEEDLE_MIN_BEHIND,
  STOP_THE_NEEDLE_MIN_CLEAR,
  STOP_THE_NEEDLE_READY_MS,
  STOP_THE_NEEDLE_RESULT_MS,
  STOP_THE_NEEDLE_SPEED_GAP,
  type StopTheNeedleDial,
  type StopTheNeedleResult,
  stopTheNeedle,
  stopTheNeedleAngle,
  stopTheNeedleDialMs,
  stopTheNeedleLead,
  stopTheNeedleLevel,
  stopTheNeedleOffset,
  stopTheNeedleRounds,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  advice,
  bandOf,
  centreMs,
  currentDials,
  initRun,
  MAX_DIR_RUN,
  MIN_APPROACH_MS,
  needleAngle,
  needleRounds,
  type RunState,
  resultOf,
  reviewDial,
  runReducer,
  runScore,
  summarize,
  sweepAt,
  timingWords,
  zoneMs,
} from './logic';

const tick = (s: RunState, now: number) => runReducer(s, { type: 'tick', now });
const press = (s: RunState, dial: number, now: number) =>
  runReducer(s, { type: 'press', dial, now });

/** A run whose first round has just appeared (at `COUNTDOWN_MS`). */
function started(mode: string, seed: number): RunState {
  const s = tick(initRun(mode, seed, 0), COUNTDOWN_MS);
  expect([s.phase, s.phaseAt, s.index]).toEqual(['ready', COUNTDOWN_MS, 0]);
  return s;
}

const valid = (r: StopTheNeedleResult | null, mode: string, elapsedMs: number) => {
  expect(r).not.toBeNull();
  expect(stopTheNeedle.result.safeParse(r).success).toBe(true);
  expect(stopTheNeedle.check?.(r as StopTheNeedleResult, mode, elapsedMs)).toEqual([]);
};

describe('dials', () => {
  it('are a function of the seed and mode', () => {
    expect(needleRounds(7, 'multi')).toEqual(needleRounds(7, 'multi'));
    expect(needleRounds(7, 'single')).not.toEqual(needleRounds(8, 'single'));
    expect(needleRounds(7, 'single')).toHaveLength(20);
    expect(needleRounds(7, 'multi').map((r) => r.length)).toEqual([2, 2, 2, 2, 2, 3, 3, 3, 3, 3]);
  });

  it('fit their levels, start well clear of the zone, and never repeat', () => {
    // Plain comparisons in the loops, one assertion at the end (expect per dial is slow).
    const problems: string[] = [];
    const bad = (what: string) => {
      if (problems.length < 10) problems.push(what);
    };
    for (const mode of ['single', 'multi']) {
      let clockwise = 0;
      let total = 0;
      for (let seed = 1; seed <= 300; seed++) {
        const rounds = needleRounds(seed * 7919, mode);
        const at = `${mode} seed ${seed}`;
        const seen = new Set<string>();
        let run = 0;
        let last = 0;
        rounds.forEach((round, i) => {
          const level = stopTheNeedleLevel(mode, i);
          if (round.length !== level.size) bad(`${at} round ${i}: ${round.length} dials`);
          round.forEach((d, k) => {
            const where = `${at} round ${i} dial ${k}`;
            const key = JSON.stringify(d);
            if (seen.has(key)) bad(`${where}: a repeat`);
            seen.add(key);
            if (d.speed < level.speed[0] || d.speed > level.speed[1]) bad(`${where}: speed`);
            if (d.width < level.width[0] || d.width > level.width[1]) bad(`${where}: width`);
            const lead = stopTheNeedleLead(d);
            if (lead - d.width / 2 < STOP_THE_NEEDLE_MIN_CLEAR) bad(`${where}: zone too near`);
            if (lead + d.width / 2 > 360 - STOP_THE_NEEDLE_MIN_BEHIND)
              bad(`${where}: start in zone`);
            // The near edge is reached no sooner than MIN_APPROACH_MS after the sweep starts.
            if (centreMs(d) - zoneMs(d) / 2 < MIN_APPROACH_MS - 5) bad(`${where}: approach`);
            if (!Number.isInteger(d.zone) || d.zone < 0 || d.zone > 359) bad(`${where}: zone`);
            for (const o of round.slice(k + 1))
              if (Math.abs(o.speed - d.speed) < STOP_THE_NEEDLE_SPEED_GAP) bad(`${where}: speeds`);
            if (d.dir === 1) clockwise++;
            total++;
            if (mode === 'single') {
              run = d.dir === last ? run + 1 : 1;
              last = d.dir;
              if (run > MAX_DIR_RUN) bad(`${where}: ${run} the same way`);
            }
          });
        });
        // The contract accepts every dial of the run, never stopped.
        const result = {
          rounds: rounds.map((r) => ({ dials: r.map((d) => ({ ...d, pressMs: null })) })),
        };
        const refused = stopTheNeedle.check?.(result, mode, stopTheNeedle.maxElapsedMs(mode)) ?? [];
        if (refused.length > 0) bad(`${at}: ${refused.join('; ')}`);
      }
      if (Math.abs(clockwise / total - 0.5) > 0.05)
        bad(`${mode}: ${clockwise} of ${total} clockwise`);
    }
    expect(problems).toEqual([]);
  });

  it('can be stopped: every pass through a zone lasts long enough to time', () => {
    let tightest = Number.POSITIVE_INFINITY;
    for (let seed = 1; seed <= 50; seed++)
      for (const mode of ['single', 'multi'])
        for (const d of needleRounds(seed, mode).flat()) tightest = Math.min(tightest, zoneMs(d));
    expect(tightest).toBeGreaterThan(85);
  });
});

describe('the run', () => {
  it('counts down, shows the round still, then sweeps from its scheduled time', () => {
    let s = initRun('single', 5, 0);
    expect([s.phase, s.frame]).toEqual(['countdown', 3]);
    s = tick(s, 1500);
    expect(s.frame).toBe(2);
    expect(tick(s, 1600)).toBe(s);
    s = tick(s, COUNTDOWN_MS + 50);
    expect([s.phase, s.phaseAt]).toEqual(['ready', COUNTDOWN_MS]);
    expect(sweepAt(s)).toBe(COUNTDOWN_MS + STOP_THE_NEEDLE_READY_MS);
    expect(tick(s, COUNTDOWN_MS + 60)).toBe(s);
    const go = COUNTDOWN_MS + STOP_THE_NEEDLE_READY_MS;
    s = tick(s, go + 230);
    expect([s.phase, s.phaseAt, sweepAt(s)]).toEqual(['sweep', go, go]);
    // A tick that changes nothing returns the same state.
    expect(tick(s, go + 260)).toBe(s);
  });

  it('marks a press at the zone’s middle, ignores early and repeated presses', () => {
    let s = started('single', 11);
    const d = currentDials(s)[0] as StopTheNeedleDial;
    const go = COUNTDOWN_MS + STOP_THE_NEEDLE_READY_MS;
    // Before the needle moves: ignored.
    expect(press(s, 0, go - 10).stops).toEqual([null]);
    expect(press(initRun('single', 11, 0), 0, 500).done).toEqual([]);
    const at = go + Math.round(centreMs(d));
    s = press(s, 0, at + 0.3);
    expect(s.phase).toBe('result');
    expect(s.phaseAt).toBe(at);
    expect(s.done).toEqual([{ dials: [{ ...d, pressMs: Math.round(centreMs(d)) }] }]);
    expect(runScore(s)).toBe(100);
    // The needle is held where it was stopped.
    const held = needleAngle(d, 'single', 99_999, s.stops[0] ?? null);
    expect(Math.abs(stopTheNeedleOffset(d, held))).toBeLessThan(0.5);
    // A second press changes nothing; the next dial appears after the marks.
    expect(press(s, 0, at + 100)).toBe(s);
    s = tick(s, at + STOP_THE_NEEDLE_RESULT_MS);
    expect([s.phase, s.phaseAt, s.index, s.stops]).toEqual([
      'ready',
      at + STOP_THE_NEEDLE_RESULT_MS,
      1,
      [null],
    ]);
  });

  it('times out a needle left alone, and costs it', () => {
    let s = started('single', 3);
    const d = currentDials(s)[0] as StopTheNeedleDial;
    const go = COUNTDOWN_MS + STOP_THE_NEEDLE_READY_MS;
    const limit = stopTheNeedleDialMs(d.speed, 'single');
    expect(tick(s, go + limit - 1).phase).toBe('sweep');
    s = tick(s, go + limit + 40);
    expect([s.phase, s.phaseAt]).toEqual(['result', go + limit]);
    expect(s.done[0]?.dials[0]?.pressMs).toBeNull();
    expect(runScore(s)).toBe(-25);
    // A press after the time ran out is not taken.
    const late = press(started('single', 3), 0, go + limit + 1);
    expect(late.done[0]?.dials[0]?.pressMs).toBeNull();
  });

  it('runs several dials at once: each stops on its own, the round ends with the last', () => {
    let s = started('multi', 9);
    const [a, b] = currentDials(s) as [StopTheNeedleDial, StopTheNeedleDial];
    const go = COUNTDOWN_MS + STOP_THE_NEEDLE_READY_MS;
    s = press(s, 1, go + Math.round(centreMs(b)));
    expect(s.phase).toBe('sweep');
    expect(s.stops[0]).toBeNull();
    expect(runScore(s)).toBe(100);
    // Dial 1 is left to run out its three turns.
    const limit = stopTheNeedleDialMs(a.speed, 'multi');
    s = tick(s, go + limit);
    expect([s.phase, s.phaseAt]).toEqual(['result', go + limit]);
    expect(s.done[0]?.dials.map((d) => d.pressMs)).toEqual([null, Math.round(centreMs(b))]);
    expect(runScore(s)).toBe(75);
    // One late tick catches up with the marks and the next round's ready.
    s = tick(s, go + limit + STOP_THE_NEEDLE_RESULT_MS + STOP_THE_NEEDLE_READY_MS + 10);
    expect([s.phase, s.index]).toEqual(['sweep', 1]);
  });

  it('whole runs fit the clock and are accepted, scored as the reducer scored them', () => {
    const problems: string[] = [];
    const bad = (what: string) => {
      if (problems.length < 10) problems.push(what);
    };
    for (const mode of ['single', 'multi']) {
      for (let seed = 1; seed <= 150; seed++) {
        const at = `${mode} seed ${seed}`;
        let s = tick(initRun(mode, seed, 0), COUNTDOWN_MS);
        let t = COUNTDOWN_MS;
        let i = 0;
        while (s.phase !== 'over') {
          const go = t + STOP_THE_NEEDLE_READY_MS;
          const dials = currentDials(s);
          // Each dial pressed near its first centre, up to 60 ms either way; one in nine left alone.
          const plan = dials.map((d, k) =>
            (i + k) % 9 === 8
              ? null
              : Math.round(centreMs(d)) + (((seed * 31 + i * 17 + k * 7) % 121) - 60),
          );
          const order = plan
            .map((p, k) => [p, k] as const)
            .filter((x): x is readonly [number, number] => x[0] !== null)
            .sort((x, y) => x[0] - y[0]);
          for (const [p, k] of order) s = press(s, k, go + p);
          const end = Math.max(
            ...dials.map((d, k) => plan[k] ?? stopTheNeedleDialMs(d.speed, mode)),
          );
          t = go + end + STOP_THE_NEEDLE_RESULT_MS;
          s = tick(s, t);
          i++;
        }
        const r = resultOf(s);
        if (!r) {
          bad(`${at}: no result`);
          continue;
        }
        if (r.rounds.length !== stopTheNeedleRounds(mode)) bad(`${at}: ${r.rounds.length} rounds`);
        if (!stopTheNeedle.result.safeParse(r).success) bad(`${at}: the schema refuses the result`);
        const refused = stopTheNeedle.check?.(r, mode, t) ?? [];
        if (refused.length > 0) bad(`${at}: ${refused.join('; ')}`);
        if (stopTheNeedle.score(r, mode) !== runScore(s)) bad(`${at}: the score differs`);
        if (t > stopTheNeedle.maxElapsedMs(mode)) bad(`${at}: ${t} ms, past the longest`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('reports nothing when stopped before a round was finished', () => {
    let s = runReducer(initRun('single', 5, 0), { type: 'stop' });
    expect([s.phase, resultOf(s)]).toEqual(['over', null]);
    s = started('multi', 5);
    const d = currentDials(s)[0] as StopTheNeedleDial;
    s = press(s, 0, COUNTDOWN_MS + STOP_THE_NEEDLE_READY_MS + centreMs(d));
    s = runReducer(s, { type: 'stop' });
    expect(resultOf(s)).toBeNull();
    valid(
      resultOf(press(started('single', 5), 0, COUNTDOWN_MS + 2000)),
      'single',
      COUNTDOWN_MS + 2000,
    );
  });
});

describe('the review', () => {
  const dial = (over: Partial<StopTheNeedleDial> = {}): StopTheNeedleDial => ({
    speed: 100,
    dir: 1,
    start: 0,
    zone: 180,
    width: 50,
    pressMs: 1800,
    ...over,
  });

  it('measures early and late in ms, leaving out stops far from the zone', () => {
    expect(reviewDial(dial({ pressMs: 1830 }))).toMatchObject({ outcome: 'hit', offsetMs: 30 });
    expect(reviewDial(dial({ pressMs: 1700 })).offsetMs).toBe(-100);
    expect(reviewDial(dial({ pressMs: 900 }))).toMatchObject({
      outcome: 'outside',
      offsetMs: null,
    });
    expect(reviewDial(dial({ pressMs: null }))).toMatchObject({ outcome: 'miss', angle: null });
    expect(stopTheNeedleAngle(dial(), 1830)).toBeCloseTo(183, 6);
    expect([timingWords(-12), timingWords(0), timingWords(40), timingWords(null)]).toEqual([
      '12 ms early',
      'on time',
      '40 ms late',
      '–',
    ]);
    expect([bandOf(129), bandOf(130), bandOf(199), bandOf(200)]).toEqual([
      'slow',
      'medium',
      'medium',
      'fast',
    ]);
  });

  it('tallies by speed and by round size, and gives advice that depends on the run', () => {
    const late = summarize({
      rounds: [
        { dials: [dial({ pressMs: 1840 })] },
        { dials: [dial({ pressMs: 1830 })] },
        { dials: [dial({ speed: 240, start: 0, zone: 180, width: 26, pressMs: 755 })] },
        { dials: [dial({ speed: 240, start: 0, zone: 180, width: 26, pressMs: null })] },
      ],
    });
    expect(late.all).toMatchObject({ total: 4, hits: 3, misses: 1, biasMs: 25 });
    expect(late.bands.map((b) => [b.id, b.tally.total, b.tally.hits])).toEqual([
      ['slow', 2, 2],
      ['fast', 2, 1],
    ]);
    const a = advice(late, 'single');
    expect(a[0]).toMatch(/^You stopped 25 ms late/);
    expect(a[1]).toMatch(/^Fast dials cost you most \(50% .* 100%/);
    expect(a[2]).toMatch(/^1 needle was never stopped/);
    expect(advice(late, 'multi').join(' ')).toMatch(/three turns/);

    const clean = summarize({ rounds: [{ dials: [dial(), dial({ speed: 150, pressMs: 1200 })] }] });
    expect(clean.bySize).toEqual([{ size: 2, tally: clean.all }]);
    expect(advice(clean, 'multi')).toEqual([expect.stringMatching(/^Every needle stopped/)]);
  });
});
