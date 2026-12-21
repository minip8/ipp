import {
  SLIDING_BLOCKS_CLOCK_MS,
  SLIDING_BLOCKS_DEPTHS,
  SLIDING_BLOCKS_SEARCH_STATES,
  type SlidingBlocksMove,
  type SlidingBlocksResult,
  slidingBlocks,
  slidingBlocksDepthAt,
  slidingBlocksIsStart,
  slidingBlocksOptimal,
  slidingBlocksSolution,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  DEAL_STATES,
  FEEDBACK_MS,
  initRun,
  type RunAction,
  type RunState,
  resultOf,
  runPuzzles,
  runReducer,
  scoreOf,
} from './logic';

const MODES = ['standard', 'expert'] as const;
const play = (s: RunState, ...actions: RunAction[]) => actions.reduce(runReducer, s);
const tick = (now: number): RunAction => ({ type: 'tick', now });
const slide = ([block, by]: SlidingBlocksMove, now: number): RunAction => ({
  type: 'slide',
  block,
  by,
  now,
});
const clock = (mode: string) => SLIDING_BLOCKS_CLOCK_MS[mode === 'expert' ? 'expert' : 'standard'];

function accepted(s: RunState, elapsed: number) {
  const result = resultOf(s) as SlidingBlocksResult;
  expect(slidingBlocks.result.safeParse(result).success).toBe(true);
  expect(slidingBlocks.check?.(result, s.mode, elapsed)).toEqual([]);
  expect(slidingBlocks.score(result, s.mode)).toBe(scoreOf(s));
  return result;
}

const started = (mode: string, seed: number) =>
  runReducer(initRun(mode, seed, 0), tick(COUNTDOWN_MS));

const shortest = (s: RunState) =>
  slidingBlocksSolution(s.puzzle.start, s.puzzle.optimum) as SlidingBlocksMove[];

function runThrough(
  mode: string,
  seed: number,
  solve: (s: RunState, at: number, i: number) => RunAction[],
  thinkMs = (i: number) => 2000 + i * 1000,
) {
  let s = started(mode, seed);
  let now = COUNTDOWN_MS;
  for (let i = 0; s.phase !== 'over' && i < 20; i++) {
    expect(s.phase).toBe('puzzle');
    expect(s.index).toBe(i);
    now += thinkMs(i);
    s = play(s, ...solve(s, now, i));
    if (s.phase === 'puzzle') {
      now = s.phaseAt + clock(mode);
      s = runReducer(s, tick(now));
    }
    expect(s.phase).toBe('feedback');
    now = s.phaseAt + FEEDBACK_MS;
    s = runReducer(s, tick(now));
  }
  return { s, elapsed: now };
}

describe('the deal', () => {
  it.each(MODES)('is sound over many seeds (%s): the depth stated, distinct, rising', (mode) => {
    const problems: string[] = [];
    const fail = (what: string) => {
      if (problems.length < 10) problems.push(what);
    };
    for (let seed = 0; seed < (mode === 'standard' ? 10 : 4); seed++) {
      const run = runPuzzles(mode, seed * 7919 + 13);
      const seen = new Set<string>();
      for (const [i, p] of run.entries()) {
        const at = `${mode} seed ${seed} puzzle ${i + 1}`;
        if (!slidingBlocksIsStart(p.start)) fail(`${at}: not a start`);
        if (p.optimum !== slidingBlocksDepthAt(mode, i)) fail(`${at}: ${p.optimum} deep`);
        if (slidingBlocksOptimal(p.start, p.optimum) !== p.optimum) fail(`${at}: wrong optimum`);
        if (seen.has(p.start)) fail(`${at}: dealt twice`);
        seen.add(p.start);
      }
      if (run.at(-1)?.optimum !== SLIDING_BLOCKS_DEPTHS[mode][1]) fail(`${mode} seed ${seed}`);
    }
    expect(problems).toEqual([]);
    expect(DEAL_STATES).toBeLessThan(SLIDING_BLOCKS_SEARCH_STATES);
  });
});

describe('the run', () => {
  it('every reducer result over a few seeds passes the spec', () => {
    for (const mode of MODES)
      for (let seed = 0; seed < 3; seed++) {
        const { s, elapsed } = runThrough(
          mode,
          seed + 100,
          (st, at, i) => {
            if (i % 4 === 3) return [{ type: 'skip', now: at }];
            return shortest(st)
              .slice(0, i % 3 === 2 ? 1 : undefined)
              .map((m) => slide(m, at));
          },
          (i) => 500 + ((seed * 31 + i * 17) % 9000),
        );
        accepted(s, elapsed);
      }
  });
});
