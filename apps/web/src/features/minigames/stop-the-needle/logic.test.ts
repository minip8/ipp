import {
  STOP_THE_NEEDLE_MIN_BEHIND,
  STOP_THE_NEEDLE_MIN_CLEAR,
  STOP_THE_NEEDLE_READY_MS,
  STOP_THE_NEEDLE_RESULT_MS,
  STOP_THE_NEEDLE_SPEED_GAP,
  stopTheNeedle,
  stopTheNeedleDialMs,
  stopTheNeedleLead,
  stopTheNeedleLevel,
  stopTheNeedleRounds,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  centreMs,
  currentDials,
  initRun,
  MAX_DIR_RUN,
  MIN_APPROACH_MS,
  needleRounds,
  type RunState,
  resultOf,
  runReducer,
  runScore,
  zoneMs,
} from './logic';

const tick = (s: RunState, now: number) => runReducer(s, { type: 'tick', now });
const press = (s: RunState, dial: number, now: number) =>
  runReducer(s, { type: 'press', dial, now });

describe('dials', () => {
  it('fit their levels, start well clear of the zone, and never repeat', () => {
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
});

describe('the run', () => {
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
});
