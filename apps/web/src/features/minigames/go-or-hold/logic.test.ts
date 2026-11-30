import {
  GO_OR_HOLD_MAX_BLOCK,
  GO_OR_HOLD_MIN_BLOCK,
  type GoOrHoldResult,
  type GoOrHoldTrial,
  goOrHold,
  goOrHoldBlocks,
  goOrHoldHolds,
  goOrHoldIsTarget,
  goOrHoldScore,
  goOrHoldTiming,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  advice,
  currentItem,
  FRESH,
  goOrHoldItems,
  type Item,
  initRun,
  isTarget,
  nextEventAt,
  type RunState,
  resultOf,
  runReducer,
  runScore,
  summarize,
} from './logic';

const MODES = ['standard', 'fast'] as const;
const tick = (s: RunState, now: number) => runReducer(s, { type: 'tick', now });
const press = (s: RunState, now: number) => runReducer(s, { type: 'press', now });

/** A started run (its clock at 0 is `COUNTDOWN_MS`), the first blank up. */
function started(mode: string, seed: number): RunState {
  const s = tick(initRun(mode, seed, 0), COUNTDOWN_MS);
  expect(s.phase).toBe('gap');
  return s;
}

/** Wait out the blank (ticking 10 ms past it): the shape is up. Returns when it appeared. */
function waitShape(s: RunState, now: number): [RunState, number] {
  const item = s.items[s.index];
  if (!item) throw new Error('no shape');
  const shownAt = now + item.gapMs;
  const out = tick(s, shownAt + 10);
  expect([out.phase, out.phaseAt]).toEqual(['shape', shownAt]);
  return [out, shownAt];
}

/**
 * Plays a whole run: `respond(item, i)` says how long after each shape to press, or null to let
 * it go. Returns the final state and when it ended.
 */
function playAll(
  mode: string,
  seed: number,
  respond: (item: Item, i: number) => number | null,
): [RunState, number] {
  const { windowMs } = goOrHoldTiming(mode);
  let s = tick(initRun(mode, seed, 0), COUNTDOWN_MS);
  let now = COUNTDOWN_MS;
  while (s.phase !== 'over') {
    const item = s.items[s.index] as Item;
    const rt = respond(item, s.index);
    now += item.gapMs;
    if (rt === null) {
      now += windowMs;
      s = tick(s, now);
    } else {
      now += rt;
      s = press(s, now);
    }
  }
  return [s, now];
}

const trialOf = (x: Item, ms: number | null): GoOrHoldTrial => ({
  rule: x.rule,
  shape: x.shape,
  fill: x.fill,
  ms,
});

describe('the shapes', () => {
  it('are a function of the seed and mode', () => {
    expect(goOrHoldItems(7, 'standard')).toEqual(goOrHoldItems(7, 'standard'));
    expect(goOrHoldItems(7, 'standard')).not.toEqual(goOrHoldItems(8, 'standard'));
    expect(goOrHoldItems(7, 'standard')).toHaveLength(goOrHoldTiming('standard').count);
    expect(goOrHoldItems(7, 'fast')).toHaveLength(goOrHoldTiming('fast').count);
  });

  it('deal rules of every length, their share to hold, lures after a change, and no long runs', () => {
    // Plain comparisons in the loops, one assertion at the end (expect per shape is slow).
    const problems: string[] = [];
    const bad = (what: string) => {
      if (problems.length < 10) problems.push(what);
    };
    for (const mode of MODES) {
      const { count, gapMinMs, gapMaxMs } = goOrHoldTiming(mode);
      let repeats = 0;
      let goShare = 0;
      for (let seed = 1; seed <= 300; seed++) {
        const items = goOrHoldItems(seed * 7919, mode);
        const at = `${mode} seed ${seed}`;
        const blocks = goOrHoldBlocks(items);
        let goes = 0;
        let goRun = 0;
        let longest = 0;
        blocks.forEach((b, k) => {
          const last = k === blocks.length - 1;
          const mine = items.slice(b.start, b.start + b.length);
          const holds = mine.flatMap((x, i) => (isTarget(x) ? [] : [i]));
          if (b.length > GO_OR_HOLD_MAX_BLOCK || (!last && b.length < GO_OR_HOLD_MIN_BLOCK))
            bad(`${at} rule ${k}: ${b.length} shapes`);
          if (!last && holds.length !== goOrHoldHolds(b.length))
            bad(`${at} rule ${k}: ${holds.length} holds in ${b.length}`);
          if (b.length >= FRESH && !(holds[0] !== undefined && holds[0] < FRESH))
            bad(`${at} rule ${k}: no hold in its first ${FRESH} shapes`);
          const before = blocks[k - 1]?.rule;
          mine.forEach((x, i) => {
            if (x.ruleChange !== (i === 0 && k > 0)) bad(`${at} rule ${k} shape ${i}: ruleChange`);
            // Just after a change, every shape to hold is one the rule before wanted.
            if (
              before !== undefined &&
              i < FRESH &&
              !isTarget(x) &&
              !goOrHoldIsTarget(before, x.shape, x.fill)
            )
              bad(`${at} rule ${k} shape ${i}: a hold that is no lure`);
          });
        });
        items.forEach((x, i) => {
          if (isTarget(x)) {
            goes++;
            goRun++;
            longest = Math.max(longest, goRun);
          } else goRun = 0;
          const prev = items[i - 1];
          if (prev && prev.shape === x.shape && prev.fill === x.fill) repeats++;
          if (!Number.isInteger(x.gapMs) || x.gapMs < gapMinMs || x.gapMs > gapMaxMs)
            bad(`${at} shape ${i}: gap ${x.gapMs}`);
        });
        if (longest > 7) bad(`${at}: ${longest} targets in a row`);
        if (goes / count < 0.66 || goes / count > 0.78) bad(`${at}: ${goes} of ${count} targets`);
        goShare += goes / count;
        // Played perfectly, the run is one the spec accepts and scores above zero; pressing
        // on everything as fast as allowed, or on nothing, scores below.
        const perfect = items.map((x) => trialOf(x, isTarget(x) ? 400 : null));
        const refused = goOrHold.check?.({ trials: perfect }, mode, goOrHold.maxElapsedMs(mode));
        if (refused?.length) bad(`${at}: ${refused.join('; ')}`);
        if (goOrHoldScore(perfect, mode) <= 0) bad(`${at}: a perfect run scores nothing`);
        if (
          goOrHoldScore(
            items.map((x) => trialOf(x, 100)),
            mode,
          ) >= 0
        )
          bad(`${at}: pressing on everything scores`);
        if (
          goOrHoldScore(
            items.map((x) => trialOf(x, null)),
            mode,
          ) >= 0
        )
          bad(`${at}: pressing on nothing scores`);
      }
      if (Math.abs(goShare / 300 - 0.715) > 0.02) bad(`${mode}: ${goShare / 300} targets`);
      // A shape repeats the one before only when nothing else would do.
      if (repeats > 300 * 0.5) bad(`${mode}: ${repeats} repeated shapes`);
    }
    expect(problems).toEqual([]);
  });
});

describe('the run', () => {
  it('counts down, then shows the blank and the shape at their own times', () => {
    let s = initRun('standard', 5, 0);
    expect([s.phase, s.frame]).toEqual(['countdown', 3]);
    expect(nextEventAt(s)).toBe(COUNTDOWN_MS);
    s = tick(s, 1500);
    expect(s.frame).toBe(2);
    expect(tick(s, 1600)).toBe(s);
    s = tick(s, COUNTDOWN_MS + 50);
    expect([s.phase, s.phaseAt, s.index]).toEqual(['gap', COUNTDOWN_MS, 0]);
    expect(currentItem(s)).toBeNull();
    // A tick that changes nothing returns the same state.
    expect(tick(s, COUNTDOWN_MS + 60)).toBe(s);
    const shownAt = COUNTDOWN_MS + (s.items[0]?.gapMs ?? 0);
    expect(nextEventAt(s)).toBe(shownAt);
    s = tick(s, shownAt + 250);
    expect([s.phase, s.phaseAt]).toEqual(['shape', shownAt]);
    expect(currentItem(s)).toBe(s.items[0]);
    expect(nextEventAt(s)).toBe(shownAt + 1000);
  });

  it('marks hits, false alarms, misses and holds, and ignores presses in a blank or too soon', () => {
    const seed = 11;
    const items = goOrHoldItems(seed, 'standard');
    // The first target and the first shape to hold.
    const firstGo = items.findIndex(isTarget);
    const firstHold = items.findIndex((x) => !isTarget(x));
    expect(firstHold).toBeLessThan(FRESH);
    let s = started('standard', seed);
    let now = COUNTDOWN_MS;
    // A press in the blank (and the countdown) changes nothing.
    expect(press(s, now + 100)).toBe(s);
    expect(press(initRun('standard', seed, 0), 500).trials).toEqual([]);

    const plan = new Map<number, number | null>([
      [firstGo, 420.7],
      [firstHold, 300],
    ]);
    for (let i = 0; i < Math.max(firstGo, firstHold) + 2; i++) {
      let shownAt: number;
      [s, shownAt] = waitShape(s, now);
      // Too soon to have seen it: ignored.
      expect(press(s, shownAt + 50).trials).toHaveLength(i);
      const rt = plan.has(i) ? plan.get(i) : null;
      if (rt) {
        now = shownAt + rt;
        s = press(s, now);
      } else {
        now = shownAt + 1000;
        s = tick(s, now);
      }
      expect([s.phase, s.index, s.phaseAt]).toEqual(['gap', i + 1, now]);
    }
    const trials = s.trials;
    expect(trials[firstGo]).toEqual(trialOf(items[firstGo] as Item, 420));
    expect(trials[firstHold]).toEqual(trialOf(items[firstHold] as Item, 300));
    const others = trials.filter((_, i) => !plan.has(i));
    expect(others.every((t) => t.ms === null)).toBe(true);
    expect(runScore(s)).toBe(goOrHoldScore(trials, 'standard'));

    s = runReducer(s, { type: 'stop' });
    expect(s.phase).toBe('over');
    expect(tick(s, 999_999)).toBe(s);
    const r = resultOf(s) as GoOrHoldResult;
    expect(goOrHold.result.safeParse(r).success).toBe(true);
    expect(goOrHold.check?.(r, 'standard', now)).toEqual([]);
    expect(goOrHold.score(r, 'standard')).toBe(runScore(s));
  });

  it('ends after its last shape, one late tick catching up as ticks every 100 ms do', () => {
    for (const mode of MODES) {
      const { count, windowMs } = goOrHoldTiming(mode);
      const s0 = started(mode, 21);
      const total = s0.items.reduce((t, x) => t + x.gapMs + windowMs, 0);
      const late = tick(s0, COUNTDOWN_MS + total + 3000);
      expect(late.phase).toBe('over');
      expect(late.trials).toHaveLength(count);
      expect(late.trials.every((t) => t.ms === null)).toBe(true);
      let ticked = s0;
      for (let now = COUNTDOWN_MS; ticked.phase !== 'over'; now += 100) ticked = tick(ticked, now);
      expect(ticked.trials).toEqual(late.trials);
      expect(goOrHold.check?.(resultOf(late) as GoOrHoldResult, mode, total + 3000)).toEqual([]);
    }
  });

  it('a whole run played through the reducer is one the spec accepts and scores the same', () => {
    const problems: string[] = [];
    const bad = (what: string) => {
      if (problems.length < 10) problems.push(what);
    };
    for (const mode of MODES) {
      for (let seed = 1; seed <= 100; seed++) {
        // Mostly right at 250 to 600 ms; every ninth shape the wrong way round.
        const [s, end] = playAll(mode, seed, (x, i) => {
          const right = i % 9 !== 8;
          const rt = 250 + ((seed * 37 + i * 101) % 350);
          return isTarget(x) === right ? Math.min(rt, goOrHoldTiming(mode).windowMs - 1) : null;
        });
        const r = resultOf(s);
        const at = `${mode} seed ${seed}`;
        if (!r) {
          bad(`${at}: no result`);
          continue;
        }
        if (!goOrHold.result.safeParse(r).success) bad(`${at}: the schema refuses the result`);
        const refused = goOrHold.check?.(r, mode, end) ?? [];
        if (refused.length > 0) bad(`${at}: ${refused.join('; ')}`);
        if (end > goOrHold.maxElapsedMs(mode)) bad(`${at}: ${end} ms, past the longest`);
        if (r.trials.length !== goOrHoldTiming(mode).count) bad(`${at}: ${r.trials.length}`);
        if (goOrHold.score(r, mode) !== runScore(s)) bad(`${at}: the score differs`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('reports nothing when stopped before a shape was over', () => {
    let s = runReducer(initRun('standard', 5, 0), { type: 'stop' });
    expect([s.phase, resultOf(s)]).toEqual(['over', null]);
    s = started('fast', 5);
    [s] = waitShape(s, COUNTDOWN_MS);
    s = runReducer(s, { type: 'stop' });
    expect(resultOf(s)).toBeNull();
  });
});

describe('the review', () => {
  // Rule 0 (circles) for five shapes, then rule 3 (solid) for five.
  const circleRule = [
    { shape: 1, fill: 0, ms: null }, // held
    { shape: 0, fill: 0, ms: 400 }, // hit
    { shape: 0, fill: 1, ms: 500 }, // hit
    { shape: 0, fill: 0, ms: null }, // miss
    { shape: 0, fill: 1, ms: 300 }, // hit
  ].map((t) => ({ ...t, rule: 0 }) as GoOrHoldTrial);
  const solidRule = [
    { shape: 0, fill: 1, ms: 250 }, // false alarm on a circle: a lure, just after the change
    { shape: 2, fill: 0, ms: 450 }, // hit
    { shape: 1, fill: 0, ms: 350 }, // hit
    { shape: 2, fill: 1, ms: null }, // held, later
    { shape: 1, fill: 1, ms: 380 }, // false alarm, later, no lure
  ].map((t) => ({ ...t, rule: 3 }) as GoOrHoldTrial);
  const result = { trials: [...circleRule, ...solidRule] };

  it('reads hit and false-alarm rates, after a change against the rest, and the times', () => {
    const s = summarize(result, 'standard');
    expect([s.total, s.targets, s.hits, s.misses]).toEqual([10, 6, 5, 1]);
    expect(s.holds).toEqual({ n: 4, falseAlarms: 2, rate: 0.5 });
    expect(s.afterChange).toEqual({ n: 1, falseAlarms: 1, rate: 1 });
    expect(s.later).toEqual({ n: 3, falseAlarms: 1, rate: 1 / 3 });
    expect(s.lures).toEqual({ n: 1, falseAlarms: 1, rate: 1 });
    expect(s.hitMs).toBe(Math.round((400 + 500 + 300 + 450 + 350) / 5));
    expect(s.falseAlarmMs).toBe(315);
    expect(s.mistakes.map((m) => [m.n, m.outcome, m.sinceChange, m.lure])).toEqual([
      [4, 'miss', null, false],
      [6, 'false-alarm', 0, true],
      [10, 'false-alarm', 4, false],
    ]);
    expect(s.score).toBe(goOrHold.score(result, 'standard'));
  });

  it('gives advice that depends on the run', () => {
    const right = circleRule.map((t) => ({ ...t, ms: t.shape === 0 ? 400 : null }));
    const short = advice(summarize({ trials: right }, 'standard'), 'standard');
    expect(short[0]).toMatch(/too short/);
    const clean = summarize({ trials: Array.from({ length: 5 }, () => right).flat() }, 'standard');
    expect(advice(clean, 'standard')[0]).toMatch(/^No mistakes/);

    // Every shape to hold pressed just after each change, none later.
    const trials: GoOrHoldTrial[] = [];
    for (let k = 0; k < 6; k++) {
      const rule = k % 2 === 0 ? 0 : 3;
      const lure = k % 2 === 0 ? { shape: 1, fill: 0 as const } : { shape: 0, fill: 1 as const };
      trials.push({ rule, ...lure, ms: k === 0 ? null : 200 });
      for (let i = 0; i < 6; i++)
        trials.push({ rule, shape: k % 2 === 0 ? 0 : 2, fill: 0, ms: 380 });
    }
    const a = advice(summarize({ trials }, 'standard'), 'standard').join(' ');
    expect(a).toMatch(/just after the rule changed \(5 of 5/);
    expect(a).toMatch(/the rule before wanted/);
    expect(a).toMatch(/You pressed fast/);
    expect(a).not.toMatch(/let .* targets go by/);
  });
});
