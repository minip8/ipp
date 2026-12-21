import {
  TOWER_CLOCK_MS,
  TOWER_DEPTHS,
  TOWER_PUZZLES,
  type TowerMove,
  type TowerResult,
  tower,
  towerDepthAt,
  towerIsArrangement,
  towerOptimal,
  towerSame,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  FEEDBACK_MS,
  initRun,
  puzzleAt,
  type RunAction,
  type RunState,
  resultOf,
  runReducer,
  scoreOf,
  shortestPath,
} from './logic';

const MODES = ['classic', 'tall'] as const;
const play = (s: RunState, ...actions: RunAction[]) => actions.reduce(runReducer, s);
const tick = (now: number): RunAction => ({ type: 'tick', now });
const peg = (p: number, now: number): RunAction => ({ type: 'peg', peg: p, now });
const move = ([from, to]: TowerMove, now: number): RunAction[] => [peg(from, now), peg(to, now)];

function accepted(s: RunState, elapsed: number) {
  const result = resultOf(s) as TowerResult;
  expect(tower.result.safeParse(result).success).toBe(true);
  expect(tower.check?.(result, s.mode, elapsed)).toEqual([]);
  expect(tower.score(result, s.mode)).toBe(scoreOf(s));
  return result;
}

const started = (mode: string, seed: number) =>
  runReducer(initRun(mode, seed, 0), tick(COUNTDOWN_MS));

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
      now = s.phaseAt + TOWER_CLOCK_MS;
      s = runReducer(s, tick(now));
    }
    expect(s.phase).toBe('feedback');
    now = s.phaseAt + FEEDBACK_MS;
    s = runReducer(s, tick(now));
  }
  return { s, elapsed: now };
}

describe('the search and the puzzles', () => {
  it('are sound over many seeds: the depth stated, never solved, rising through the run', () => {
    const problems: string[] = [];
    const fail = (what: string) => {
      if (problems.length < 10) problems.push(what);
    };
    for (const mode of MODES)
      for (let seed = 0; seed < 200; seed++) {
        let last = 0;
        for (let i = 0; i < TOWER_PUZZLES; i++) {
          const p = puzzleAt(mode, seed * 7919 + 13, i);
          const at = `${mode} seed ${seed} puzzle ${i + 1}`;
          if (!towerIsArrangement(p.start, mode) || !towerIsArrangement(p.target, mode))
            fail(`${at}: not an arrangement`);
          if (p.optimum !== towerDepthAt(mode, i)) fail(`${at}: ${p.optimum} deep`);
          if (towerOptimal(p.start, p.target, mode) !== p.optimum) fail(`${at}: wrong optimum`);
          if (towerSame(p.start, p.target)) fail(`${at}: starts solved`);
          if (p.optimum < last) fail(`${at}: shallower than the one before`);
          last = p.optimum;
        }
        if (last !== TOWER_DEPTHS[mode][1]) fail(`${mode} seed ${seed}: ends at ${last}`);
      }
    expect(problems).toEqual([]);
  });
});

describe('the run', () => {
  it('every reducer result over many seeds passes the spec', () => {
    for (const mode of MODES)
      for (let seed = 0; seed < 12; seed++) {
        const { s, elapsed } = runThrough(
          mode,
          seed,
          (st, at, i) => {
            const path = shortestPath(st.puzzle.start, st.puzzle.target, mode);
            if (i % 4 === 3) return [{ type: 'skip', now: at }];
            return path.slice(0, i % 3 === 2 ? 1 : undefined).flatMap((m) => move(m, at));
          },
          (i) => 500 + ((seed * 31 + i * 17) % 9000),
        );
        accepted(s, elapsed);
      }
  });
});
