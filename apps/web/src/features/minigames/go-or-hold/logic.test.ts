import {
  GO_OR_HOLD_MAX_BLOCK,
  GO_OR_HOLD_MIN_BLOCK,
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
  FRESH,
  goOrHoldItems,
  type Item,
  initRun,
  isTarget,
  type RunState,
  resultOf,
  runReducer,
  runScore,
} from './logic';

const MODES = ['standard', 'fast'] as const;
const tick = (s: RunState, now: number) => runReducer(s, { type: 'tick', now });
const press = (s: RunState, now: number) => runReducer(s, { type: 'press', now });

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
  it('deal rules of every length, their share to hold, lures after a change, and no long runs', () => {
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
      if (repeats > 300 * 0.5) bad(`${mode}: ${repeats} repeated shapes`);
    }
    expect(problems).toEqual([]);
  });
});

describe('the run', () => {
  it('a whole run played through the reducer is one the spec accepts and scores the same', () => {
    const problems: string[] = [];
    const bad = (what: string) => {
      if (problems.length < 10) problems.push(what);
    };
    for (const mode of MODES) {
      for (let seed = 1; seed <= 100; seed++) {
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
});
