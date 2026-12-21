import { DEDUCTION_MODE_ROUNDS, deduction } from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  consistentWith,
  initRun,
  possibleFigures,
  type RunAction,
  type RunState,
  resultOf,
  reviewRun,
  roundLine,
  runReducer,
  type Scored,
  scoredGuesses,
  scoreOf,
  solverGuess,
} from './logic';

const MODES = Object.keys(DEDUCTION_MODE_ROUNDS);
const play = (s: RunState, ...actions: RunAction[]) => actions.reduce(runReducer, s);
const tick = (now: number): RunAction => ({ type: 'tick', now });

const choose = (f: readonly number[]): RunAction[] =>
  f.map((value, attribute) => ({ type: 'choose', attribute, value }));

const started = (mode: string, seed: number) =>
  runReducer(initRun(mode, seed, 0), tick(COUNTDOWN_MS));

function solveRound(s: RunState): RunState {
  let state = s;
  while (state.phase === 'guessing') {
    const g = solverGuess(state.hidden.length, scoredGuesses(state.guesses, state.hidden));
    state = play(state, ...choose(g), { type: 'guess' });
  }
  return state;
}

describe('what the feedback leaves', () => {
  it('counts the figures still possible, worked by hand', () => {
    expect(possibleFigures(2, [{ guess: [0, 0], feedback: 0 }])).toHaveLength(9);
    expect(possibleFigures(2, [{ guess: [0, 0], feedback: 1 }])).toHaveLength(6);
    expect(possibleFigures(2, [{ guess: [0, 0], feedback: 2 }])).toEqual([[0, 0]]);
    const h: Scored[] = [{ guess: [0, 0, 0], feedback: 1 }];
    expect(possibleFigures(3, h)).toHaveLength(27);
    expect(possibleFigures(3, [...h, { guess: [1, 0, 0], feedback: 0 }])).toHaveLength(9);
    expect(possibleFigures(3, [...h, { guess: [1, 0, 0], feedback: 1 }])).toHaveLength(12);
    expect(consistentWith([2, 0, 1], [...h, { guess: [1, 0, 0], feedback: 1 }])).toBe(true);
    expect(consistentWith([0, 1, 1], [...h, { guess: [1, 0, 0], feedback: 1 }])).toBe(false);
  });
});

describe('the run', () => {
  it('plays a whole run with the solver in every mode, over many seeds', () => {
    const problems: string[] = [];
    const fail = (what: string) => problems.length < 10 && problems.push(what);
    for (const mode of MODES)
      for (let seed = 0; seed < 200; seed++) {
        const at = `${mode} ${seed}`;
        let s = started(mode, seed);
        const plan = DEDUCTION_MODE_ROUNDS[mode] ?? [];
        for (let i = 0; i < plan.length; i++) {
          if (s.phase !== 'guessing' || s.index !== i || s.choice.length !== plan[i])
            fail(`${at}: round ${i + 1} did not start`);
          s = solveRound(s);
          const done = s.rounds.at(-1);
          if (s.phase !== 'between' || done?.guesses.at(-1)?.join() !== s.hidden.join())
            fail(`${at}: round ${i + 1} not found`);
          if (done && !roundLine(done).startsWith('Found in ')) fail(`${at}: ${roundLine(done)}`);
          if (runReducer(s, { type: 'guess' }) !== s) fail(`${at}: a guess between rounds`);
          s = runReducer(s, { type: 'next' });
        }
        const result = resultOf(s);
        if (s.phase !== 'over' || !result) {
          fail(`${at}: not over`);
          continue;
        }
        if (!deduction.result.safeParse(result).success) fail(`${at}: refused by the schema`);
        const checked = deduction.check?.(result, mode, 60_000) ?? [];
        if (checked.length > 0) fail(`${at}: ${checked.join('; ')}`);
        if (result.rounds.map((r) => r.attributes).join() !== plan.join())
          fail(`${at}: attributes`);
        if (deduction.score(result, mode) !== scoreOf(s)) fail(`${at}: score`);
        if (seed % 20 === 0 && reviewRun(result).solved !== plan.length) fail(`${at}: review`);
      }
    expect(problems).toEqual([]);
  });
});
