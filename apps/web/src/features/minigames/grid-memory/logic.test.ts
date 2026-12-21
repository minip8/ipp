import {
  GRID_MEMORY_MAX,
  GRID_MEMORY_START,
  type GridMemoryResult,
  gridMemory,
  gridMemoryDecoyCount,
  gridMemorySide,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  BLANK_MS,
  FEEDBACK_MS,
  type GridRound,
  initRun,
  type RunAction,
  type RunState,
  resultOf,
  roundAt,
  runReducer,
  showMs,
  spanSoFar,
} from './logic';

const MODES = ['pattern', 'sequence'];
const play = (s: RunState, ...actions: RunAction[]) => actions.reduce(runReducer, s);
const tick = (now: number): RunAction => ({ type: 'tick', now });
const taps = (cells: number[], now: number): RunAction[] =>
  cells.map((cell) => ({ type: 'tap', cell, now }));

function valid(result: GridMemoryResult | null, mode: string) {
  expect(gridMemory.result.safeParse(result).success).toBe(true);
  expect(gridMemory.check?.(result as GridMemoryResult, mode, 0)).toEqual([]);
}

type Answer = (r: GridRound, i: number) => number[] | 'give-up';

function runThrough(mode: string, seed: number, answer: Answer, rounds = 100) {
  let now = 500;
  let s = initRun(mode, seed, now);
  now += COUNTDOWN_MS;
  s = runReducer(s, tick(now));
  for (let i = 0; s.phase !== 'over' && i < rounds; i++) {
    expect(s.phase).toBe('showing');
    const r = s.round as GridRound;
    expect(r).toEqual(roundAt(seed, i, r.targets.length, mode));
    now += showMs(r, mode) + BLANK_MS;
    s = runReducer(s, tick(now));
    expect(s.phase).toBe('recall');
    const a = answer(r, i);
    s = a === 'give-up' ? runReducer(s, { type: 'giveUp', now }) : play(s, ...taps(a, now));
    expect(s.phase).toBe('feedback');
    now += FEEDBACK_MS;
    s = runReducer(s, tick(now));
  }
  return s;
}

describe('rounds', () => {
  it('are distinct cells in range, of the right counts, and the same for the same seed', () => {
    const problems: string[] = [];
    const fail = (what: string) => {
      if (problems.length < 10) problems.push(what);
    };
    for (const mode of MODES)
      for (let seed = 1; seed <= 250; seed++)
        for (let size = GRID_MEMORY_START; size <= GRID_MEMORY_MAX; size++) {
          const r = roundAt(seed, size, size, mode);
          const at = `${mode} seed ${seed} size ${size}`;
          const cells = r.side * r.side;
          if (r.side !== gridMemorySide(size)) fail(`${at}: side ${r.side}`);
          if (r.targets.length !== size) fail(`${at}: ${r.targets.length} targets`);
          const all = [...r.targets, ...r.decoys];
          if (new Set(all).size !== all.length) fail(`${at}: a cell twice`);
          if (all.some((c) => !Number.isInteger(c) || c < 0 || c >= cells)) fail(`${at}: off grid`);
          const decoys = mode === 'sequence' || size < 5 ? 0 : gridMemoryDecoyCount(size);
          if (r.decoys.length !== 0 && r.decoys.length !== decoys)
            fail(`${at}: ${r.decoys.length} decoys`);
          const again = roundAt(seed, size, size, mode);
          if (JSON.stringify(again) !== JSON.stringify(r)) fail(`${at}: not deterministic`);
        }
    expect(problems).toEqual([]);
  });
});

describe('the run', () => {
  for (const mode of MODES)
    it(`${mode}: a perfect run climbs to ${GRID_MEMORY_MAX} cells and ends`, () => {
      const s = runThrough(mode, 9, (r) =>
        mode === 'pattern' ? [...r.targets].reverse() : r.targets,
      );
      expect(s.phase).toBe('over');
      const result = resultOf(s);
      expect(result?.rounds.map((t) => t.targets.length)).toEqual(
        Array.from({ length: GRID_MEMORY_MAX - GRID_MEMORY_START + 1 }, (_, i) => i + 3),
      );
      expect(result?.rounds.map((t) => t.side)).toEqual(
        result?.rounds.map((t) => gridMemorySide(t.targets.length)),
      );
      valid(result, mode);
      expect(gridMemory.score(result as GridMemoryResult, mode)).toBe(GRID_MEMORY_MAX);
      expect(spanSoFar(s)).toBe(GRID_MEMORY_MAX);
    });
});
