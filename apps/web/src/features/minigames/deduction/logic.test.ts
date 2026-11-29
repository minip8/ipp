import {
  DEDUCTION_MAX_GUESSES,
  DEDUCTION_MODE_ROUNDS,
  type DeductionResult,
  deduction,
  deductionFeedback,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  allFigures,
  alreadyGuessed,
  codeFeedback,
  consistentWith,
  describeFigure,
  figureCode,
  figureOfCode,
  hiddenAt,
  initRun,
  possibleFigures,
  type RunAction,
  type RunState,
  resultOf,
  reviewRound,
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

/** Set the choice to `f` by tapping each attribute's value. */
const choose = (f: readonly number[]): RunAction[] =>
  f.map((value, attribute) => ({ type: 'choose', attribute, value }));

const started = (mode: string, seed: number) =>
  runReducer(initRun(mode, seed, 0), tick(COUNTDOWN_MS));

/** Play a round with the solver until it ends. */
function solveRound(s: RunState): RunState {
  let state = s;
  while (state.phase === 'guessing') {
    const g = solverGuess(state.hidden.length, scoredGuesses(state.guesses, state.hidden));
    state = play(state, ...choose(g), { type: 'guess' });
  }
  return state;
}

function valid(result: DeductionResult | null, mode: string) {
  expect(result).not.toBeNull();
  expect(deduction.result.safeParse(result).success).toBe(true);
  expect(deduction.check?.(result as DeductionResult, mode, 60_000)).toEqual([]);
}

describe('figures', () => {
  it('lists every figure once, in order', () => {
    expect(allFigures(2)).toHaveLength(16);
    expect(allFigures(2)[0]).toEqual([0, 0]);
    expect(allFigures(2)[1]).toEqual([0, 1]);
    expect(allFigures(2)[15]).toEqual([3, 3]);
    expect(new Set(allFigures(6).map((f) => f.join(''))).size).toBe(4096);
  });

  it('are named in words', () => {
    expect(describeFigure([2, 3, 1])).toBe('Triangle, red, striped');
  });

  it('hides a figure that is a function of the seed and round, every value turning up', () => {
    for (const mode of MODES)
      for (let seed = 0; seed < 200; seed++) {
        const s = started(mode, seed);
        expect(s.hidden).toEqual(hiddenAt(seed, 0, DEDUCTION_MODE_ROUNDS[mode]?.[0] ?? 0));
      }
    expect(hiddenAt(7, 2, 6)).toEqual(hiddenAt(7, 2, 6));
    // Over many seeds each value of each attribute turns up about a quarter of the time.
    const counts = Array.from({ length: 6 }, () => [0, 0, 0, 0]);
    const N = 2000;
    for (let seed = 0; seed < N; seed++)
      hiddenAt(seed, seed % 5, 6).forEach((v, i) => {
        const row = counts[i] as number[];
        row[v] = (row[v] ?? 0) + 1;
      });
    for (const row of counts) for (const c of row) expect(c).toBeGreaterThan(N * 0.2);
    const distinct = new Set(Array.from({ length: 50 }, (_, s) => hiddenAt(s, 0, 4).join('')));
    expect(distinct.size).toBeGreaterThan(30);
  });
});

describe('what the feedback leaves', () => {
  it('counts the figures still possible, worked by hand', () => {
    // Two attributes. [0,0] scoring 0: neither value 0, so 3 × 3 = 9 figures left.
    expect(possibleFigures(2, [{ guess: [0, 0], feedback: 0 }])).toHaveLength(9);
    // Scoring 1: one right and the other wrong, 2 × 3 = 6.
    expect(possibleFigures(2, [{ guess: [0, 0], feedback: 1 }])).toHaveLength(6);
    // Scoring 2: only itself.
    expect(possibleFigures(2, [{ guess: [0, 0], feedback: 2 }])).toEqual([[0, 0]]);
    // Three attributes, [0,0,0] scoring 1: one of three is 0, the others one of three: 27.
    const h: Scored[] = [{ guess: [0, 0, 0], feedback: 1 }];
    expect(possibleFigures(3, h)).toHaveLength(27);
    // Then [1,0,0] scoring 0: no 0 in attributes 2 and 3, so the 0 is attribute 1 and the
    // others are any of 1, 2, 3: 9.
    expect(possibleFigures(3, [...h, { guess: [1, 0, 0], feedback: 0 }])).toHaveLength(9);
    // Scoring 1 instead: the 0 is not attribute 1 (that would score 0) but attribute 2 or 3,
    // and attribute 1 is then 2 or 3 (a 1 would score 2): 2 places × 2 × 3 values = 12.
    expect(possibleFigures(3, [...h, { guess: [1, 0, 0], feedback: 1 }])).toHaveLength(12);
    expect(consistentWith([2, 0, 1], [...h, { guess: [1, 0, 0], feedback: 1 }])).toBe(true);
    expect(consistentWith([0, 1, 1], [...h, { guess: [1, 0, 0], feedback: 1 }])).toBe(false);
  });

  it('reviews a round: the figures left after each guess and the guesses already ruled out', () => {
    const r = reviewRound({
      attributes: 2,
      hidden: [2, 3],
      guesses: [
        [0, 0],
        [0, 1],
        [2, 3],
      ],
    });
    expect(r.guesses.map((g) => g.feedback)).toEqual([0, 0, 2]);
    expect(r.guesses.map((g) => g.possible)).toEqual([9, 6, 1]);
    // [0,1] keeps the 0 the first guess ruled out: it could not have been right.
    expect(r.guesses.map((g) => g.ruledOut)).toEqual([false, true, false]);
    expect(r.guesses.map((g) => g.changed)).toEqual([null, 1, 2]);
    expect([r.solved, r.points]).toEqual([true, 3]);
  });
});

describe('the solver', () => {
  it('codes figures as integers with the same feedback', () => {
    const figures = allFigures(3);
    const problems: string[] = [];
    for (const [i, a] of figures.entries()) {
      if (figureCode(a) !== i || figureOfCode(i, 3).join() !== a.join())
        problems.push(`code of ${a}`);
      for (const [j, b] of figures.entries())
        if (codeFeedback(i, j, 3) !== deductionFeedback(a, b)) problems.push(`${a} against ${b}`);
    }
    for (let i = 0; i < 4096; i += 37)
      for (let j = 0; j < 4096; j += 41)
        if (codeFeedback(i, j, 6) !== deductionFeedback(figureOfCode(i, 6), figureOfCode(j, 6)))
          problems.push(`${i} against ${j} at 6`);
    expect(problems.slice(0, 10)).toEqual([]);
  });

  it('always guesses a figure the feedback allows, and finds every figure within 12', () => {
    // Every figure of 2 to 4 attributes; a fixed sample of 5 and 6.
    const stride: Record<number, number> = { 2: 1, 3: 1, 4: 1, 5: 5, 6: 29 };
    const problems: string[] = [];
    let worst = 0;
    for (const n of [2, 3, 4, 5, 6]) {
      const figures = allFigures(n);
      for (let i = 0; i < figures.length; i += stride[n] ?? 1) {
        const hidden = figures[i] as number[];
        const history: Scored[] = [];
        for (;;) {
          const g = solverGuess(n, history);
          if (!consistentWith(g, history)) problems.push(`${hidden}: ${g} is ruled out`);
          history.push({ guess: g, feedback: deductionFeedback(g, hidden) });
          if (history.at(-1)?.feedback === n || history.length >= DEDUCTION_MAX_GUESSES) break;
        }
        if (history.at(-1)?.feedback !== n) problems.push(`${hidden} not found in 12`);
        worst = Math.max(worst, history.length);
      }
    }
    expect(problems.slice(0, 10)).toEqual([]);
    expect(worst).toBeLessThanOrEqual(11);
  });
});

describe('the run', () => {
  it('counts down, then starts round 1 with the first values chosen', () => {
    let s = initRun('standard', 3, 0);
    expect([s.phase, s.frame]).toEqual(['countdown', 3]);
    s = runReducer(s, tick(1500));
    expect(s.frame).toBe(2);
    expect(runReducer(s, tick(1600))).toBe(s);
    expect(play(s, { type: 'guess' }, ...choose([1, 1]))).toBe(s);
    s = runReducer(s, tick(COUNTDOWN_MS + 70));
    expect([s.phase, s.phaseAt, s.choice, s.cursor]).toEqual(['guessing', COUNTDOWN_MS, [0, 0], 0]);
    expect(runReducer(s, tick(99_999))).toBe(s);
  });

  it('changes choices by tap and by keys, keeping them for the next guess', () => {
    let s = started('deep', 11);
    s = play(s, { type: 'cycle', by: 1 }, { type: 'move', by: 1 }, { type: 'cycle', by: -1 });
    expect([s.choice, s.cursor]).toEqual([[1, 3, 0], 1]);
    expect(runReducer(s, { type: 'move', by: -5 }).cursor).toBe(0);
    expect(runReducer(s, { type: 'move', by: 9 }).cursor).toBe(2);
    expect(runReducer({ ...s, cursor: 2 }, { type: 'move', by: 1 }).cursor).toBe(2);
    s = runReducer(s, { type: 'choose', attribute: 2, value: 2 });
    expect([s.choice, s.cursor]).toEqual([[1, 3, 2], 2]);
    expect(runReducer(s, { type: 'choose', attribute: 3, value: 0 })).toBe(s);
    expect(runReducer(s, { type: 'choose', attribute: 0, value: 4 })).toBe(s);
    if (s.hidden.join() === '1,3,2') return;
    s = runReducer(s, { type: 'guess' });
    expect(s.guesses).toEqual([[1, 3, 2]]);
    expect(s.choice).toEqual([1, 3, 2]);
    expect(alreadyGuessed(s)).toBe(0);
    expect(alreadyGuessed(runReducer(s, { type: 'cycle', by: 1 }))).toBe(-1);
  });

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

  it('ends a round after 12 wrong guesses, revealing it, and the run goes on', () => {
    let s = started('standard', 5);
    // Always a figure off in every attribute: 0 right every time.
    const wrong = s.hidden.map((v) => (v + 1) % 4);
    s = play(s, ...choose(wrong));
    for (let i = 0; i < DEDUCTION_MAX_GUESSES; i++) {
      expect(s.phase).toBe('guessing');
      s = runReducer(s, { type: 'guess' });
    }
    expect(s.phase).toBe('between');
    expect(s.rounds[0]?.guesses).toHaveLength(12);
    expect(roundLine(s.rounds[0] as never)).toBe('Not found in 12 guesses, 0 points');
    expect(scoreOf(s)).toBe(0);
    s = runReducer(s, { type: 'next' });
    expect([s.phase, s.index, s.guesses]).toEqual(['guessing', 1, []]);
    s = solveRound(s);
    s = play(s, { type: 'next' }, { type: 'stop' });
    const result = resultOf(s) as DeductionResult;
    valid(result, 'standard');
    expect(result.rounds).toHaveLength(2);
    const review = reviewRun(result);
    expect(review.zeros).toBeGreaterThanOrEqual(12);
    // The same figure again and again: every repeat was already ruled out.
    expect(review.ruledOut).toBeGreaterThanOrEqual(11);
    expect(review.advice[0]).toMatch(/could not have been right/);
    expect(deduction.score(result, 'standard')).toBe(scoreOf(s));
  });

  it('keeps an unfinished round when stopped after a guess, and nothing before one', () => {
    let s = started('deep', 9);
    expect(resultOf(runReducer(s, { type: 'stop' }))).toBeNull();
    expect(resultOf(runReducer(initRun('deep', 9, 0), { type: 'stop' }))).toBeNull();
    s = solveRound(s);
    s = runReducer(s, { type: 'next' });
    // Stopped at the start of round 2: only round 1.
    expect(resultOf(runReducer(s, { type: 'stop' }))?.rounds).toHaveLength(1);
    const g = solverGuess(s.hidden.length, []);
    s = play(s, ...choose(g), { type: 'guess' });
    if (s.phase === 'guessing') {
      s = runReducer(s, { type: 'stop' });
      const result = resultOf(s) as DeductionResult;
      valid(result, 'deep');
      expect(result.rounds).toHaveLength(2);
      expect(result.rounds[1]?.guesses).toEqual([g]);
      // The unfinished round scores nothing, as the screen showed.
      expect(deduction.score(result, 'deep')).toBe(scoreOf(s));
      expect(runReducer(s, tick(1))).toBe(s);
    }
    // Stopped between rounds: the finished round is not counted twice.
    let t = solveRound(started('standard', 4));
    t = runReducer(t, { type: 'stop' });
    expect(resultOf(t)?.rounds).toHaveLength(1);
  });
});

describe('the advice', () => {
  it('names big opening jumps and praises a clean run', () => {
    const round = (guesses: number[][]): DeductionResult => ({
      rounds: [{ attributes: 4, hidden: [3, 3, 3, 3], guesses }],
    });
    const jumpy = reviewRun(
      round([
        [3, 0, 0, 0],
        [1, 3, 1, 1],
        [2, 2, 3, 2],
        [3, 3, 3, 3],
      ]),
    );
    expect(jumpy.advice.some((a) => /one attribute at a time/.test(a))).toBe(true);
    expect(jumpy.advice[0]).toMatch(/2 of your guesses could not have been right/);
    expect(jumpy.advice.some((a) => /0 right/.test(a))).toBe(true);
    expect([jumpy.score, jumpy.solved, jumpy.guesses, jumpy.ruledOut, jumpy.zeros]).toEqual([
      6, 1, 4, 2, 0,
    ]);
    // After 0 right every attribute has to change: not a jump to warn about.
    const forced = reviewRun(
      round([
        [0, 0, 0, 0],
        [1, 1, 1, 1],
        [2, 2, 2, 2],
        [3, 3, 3, 3],
      ]),
    );
    expect(forced.advice.some((a) => /one attribute at a time/.test(a))).toBe(false);
    expect(forced.advice[0]).toMatch(/Every guess was consistent/);
    expect(forced.zeros).toBe(3);
  });
});
