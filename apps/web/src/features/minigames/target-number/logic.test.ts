import {
  targetNumber,
  targetNumberRanges,
  targetNumberRat,
  targetNumberSolves,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  advice,
  deckFor,
  expressionOf,
  FEEDBACK_MS,
  factorPairs,
  initRun,
  PUZZLE_MS,
  puzzleOf,
  type RunAction,
  type RunState,
  resultOf,
  runReducer,
  SKIP_AFTER_MS,
  scoreOf,
  solutionFor,
  summarize,
  tapsFor,
} from './logic';
import {
  canonical,
  difficulty,
  formatExpr,
  simplest,
  solve,
  summaryOf,
  summaryOfSolved,
} from './solver';

const play = (s: RunState, ...actions: RunAction[]) => actions.reduce(runReducer, s);
const tick = (now: number): RunAction => ({ type: 'tick', now });

/** The actions that tap out the solver's simplest solution of the puzzle on screen at `now`. */
function solveActions(s: RunState, now: number): RunAction[] {
  const p = puzzleOf(s);
  const best = simplest(solve(p.numbers, p.target).solutions);
  if (!best) throw new Error('unsolvable');
  return tapsFor(p.numbers, best).flatMap(({ a, op, b }): RunAction[] => [
    { type: 'tile', position: a, now },
    { type: 'op', op },
    { type: 'tile', position: b, now },
  ]);
}

function started(mode = 'twenty-four', seed = 7): [RunState, number] {
  const now = COUNTDOWN_MS + 1000;
  return [runReducer(initRun(mode, seed, 1000), tick(now)), now];
}

function expectAccepted(s: RunState, mode: string, elapsed: number) {
  const result = resultOf(s);
  expect(result).not.toBeNull();
  expect(targetNumber.result.safeParse(result).success).toBe(true);
  expect(targetNumber.check?.(result as never, mode, elapsed)).toEqual([]);
  expect(targetNumber.score(result as never, mode)).toBe(scoreOf(s));
  return result;
}

describe('the solver', () => {
  it('finds the classic fraction solutions', () => {
    const five = solve([1, 5, 5, 5], 24);
    expect(five.solutions.map((e) => formatExpr(e, true))).toContain('5 × (5 − 1 ÷ 5)');
    expect(five.needsDivision && five.needsFraction).toBe(true);
    const eights = solve([3, 3, 8, 8], 24);
    expect(eights.solutions.map((e) => formatExpr(e))).toEqual(['8 ÷ (3 − 8 ÷ 3)']);
    expect(eights.needsFraction).toBe(true);
  });

  it('reports no solution where there is none, and counts distinct ones once', () => {
    expect(solve([1, 1, 1, 1], 24).solutions).toEqual([]);
    expect(difficulty(summaryOf([1, 1, 1, 1], 24))).toBe(Number.POSITIVE_INFINITY);
    // 1 + 2 + 3 + 4 in every order and grouping is one solution.
    const easy = solve([1, 2, 3, 4], 10);
    expect(easy.solutions.map(canonical).filter((c) => c === '(1+2+3+4-)')).toHaveLength(1);
    expect(easy.needsDivision).toBe(false);
    expect(difficulty(summaryOf([1, 2, 3, 4], 24))).toBeLessThan(
      difficulty(summaryOf([3, 3, 8, 8], 24)),
    );
  });

  it('writes expressions with the brackets they need and no more', () => {
    const show = (numbers: number[], target: number) =>
      solve(numbers, target).solutions.map((e) => formatExpr(e));
    expect(show([8, 2, 7, 3], 24)).toContain('(8 − 2) × (7 − 3)');
    // a − (b − c) keeps its brackets; a − b − c needs none.
    const e = expressionOf(
      [9, 5, 3, 1],
      [
        { a: '5', op: '-', b: '3' },
        { a: '9', op: '-', b: '2' },
        { a: '7', op: '*', b: '1' },
      ],
    );
    expect(e && formatExpr(e)).toBe('(9 − (5 − 3)) × 1');
    const f = expressionOf(
      [9, 5, 3, 1],
      [
        { a: '9', op: '-', b: '5' },
        { a: '4', op: '-', b: '3' },
        { a: '1', op: '/', b: '1' },
      ],
    );
    expect(f && formatExpr(f)).toBe('(9 − 5 − 3) ÷ 1');
    const g = expressionOf(
      [8, 3, 8, 3],
      [
        { a: '8', op: '/', b: '3' },
        { a: '3', op: '-', b: '8/3' },
        { a: '8', op: '/', b: '1/3' },
      ],
    );
    expect(g && formatExpr(g)).toBe('8 ÷ (3 − 8 ÷ 3)');
    const h = expressionOf(
      [2, 5, 3, 4],
      [
        { a: '2', op: '-', b: '5' },
        { a: '3', op: '*', b: '4' },
        { a: '-3', op: '*', b: '12' },
      ],
    );
    expect(h && formatExpr(h)).toBe('(2 − 5) × 3 × 4');
  });
});

describe('the deck', () => {
  for (const mode of ['twenty-four', 'mixed'])
    it(`${mode}: ten solvable puzzles in range, harder as the run goes, over 200 seeds`, () => {
      const {
        numbers: [lo, hi],
        target: [tlo, thi],
      } = targetNumberRanges(mode);
      // Plain checks in the loop, one assertion at the end (expect is slow in a hot loop).
      const problems: string[] = [];
      const fail = (seed: number, what: string) => {
        if (problems.length < 10) problems.push(`seed ${seed}: ${what}`);
      };
      let rising = 0;
      for (let seed = 0; seed < 200; seed++) {
        const deck = deckFor(mode, seed);
        if (deck.length !== 10) fail(seed, `${deck.length} puzzles`);
        let prev = Number.NEGATIVE_INFINITY;
        for (const p of deck) {
          const label = `${p.numbers} -> ${p.target}`;
          if (p.numbers.length !== 4) fail(seed, `${label}: not four numbers`);
          if (p.numbers.some((n) => !Number.isInteger(n) || n < lo || n > hi))
            fail(seed, `${label}: a number out of range`);
          if (p.target < tlo || p.target > thi) fail(seed, `${label}: target out of range`);
          const summary = summaryOf(p.numbers, p.target);
          if (summary.count === 0) fail(seed, `${label}: no solution`);
          if (p.difficulty !== difficulty(summary)) fail(seed, `${label}: wrong grade`);
          if (p.difficulty < prev) fail(seed, `${label}: easier than the one before`);
          prev = p.difficulty;
        }
        if ((deck[9]?.difficulty ?? 0) > (deck[0]?.difficulty ?? 0)) rising++;
      }
      expect(problems).toEqual([]);
      expect(rising).toBeGreaterThan(190);
    });

  it('grades with the memoized summary exactly as with a fresh solve', () => {
    for (const [numbers, target] of [
      [[3, 3, 8, 8], 24],
      [[1, 2, 3, 4], 24],
      [[7, 11, 20, 3], 57],
      [[1, 1, 1, 1], 24],
    ] as const) {
      const fresh = summaryOfSolved(solve(numbers, target));
      expect(summaryOf(numbers, target)).toEqual(fresh);
      expect(summaryOf([...numbers].reverse(), target)).toEqual(fresh);
    }
  });

  it('is the same for the same seed and mode', () => {
    expect(deckFor('mixed', 42)).toEqual(deckFor('mixed', 42));
    expect(deckFor('mixed', 42)).not.toEqual(deckFor('mixed', 43));
    expect(deckFor('twenty-four', 5).every((p) => p.target === 24)).toBe(true);
  });

  it('often ends a run on a puzzle that needs a division', () => {
    let division = 0;
    for (let seed = 0; seed < 100; seed++) {
      const last = deckFor('twenty-four', seed).at(-1);
      if (last && summaryOf(last.numbers, last.target).needsDivision) division++;
    }
    expect(division).toBeGreaterThan(20);
  });
});

describe('the run', () => {
  it('counts down, then starts the first puzzle at the end of the countdown', () => {
    let s = initRun('twenty-four', 7, 0);
    expect([s.phase, s.frame]).toEqual(['countdown', 3]);
    s = runReducer(s, tick(1500));
    expect(s.frame).toBe(2);
    expect(runReducer(s, tick(1600))).toBe(s);
    s = runReducer(s, tick(COUNTDOWN_MS + 40));
    expect([s.phase, s.phaseAt, s.frame]).toEqual(['puzzle', COUNTDOWN_MS, 60]);
    expect(s.board.tiles.map((t) => t.value.n)).toEqual(s.deck[0]?.numbers);
    expect(runReducer(s, tick(COUNTDOWN_MS + 500))).toBe(s);
  });

  it('a perfect run: every puzzle solved by tapping out the solver, all within 20 s', () => {
    for (const mode of ['twenty-four', 'mixed']) {
      let [s, now] = started(mode, 11);
      for (let i = 0; i < 10; i++) {
        now += 4000;
        s = play(s, tick(now), ...solveActions(s, now));
        expect(s.phase).toBe('feedback');
        expect(s.puzzles[i]).toMatchObject({ ending: 'solved', ms: 4000 });
        now += FEEDBACK_MS;
        s = runReducer(s, tick(now));
      }
      expect(s.phase).toBe('over');
      const result = expectAccepted(s, mode, now);
      expect(scoreOf(s)).toBe(30);
      for (const p of result?.puzzles ?? [])
        expect(targetNumberSolves(p.numbers, p.target, p.steps)).toBe(true);
      const sum = summarize(result as never);
      expect([sum.solved, sum.fast, sum.averageMs, sum.missed]).toEqual([10, 10, 4000, 0]);
    }
  });

  it('selects, merges, undoes, resets, and refuses division by zero', () => {
    let [s] = started('twenty-four', 7);
    const [a, b] = s.board.tiles.map((t) => t.value);
    // An operator needs a selected tile first.
    expect(runReducer(s, { type: 'op', op: '+' })).toBe(s);
    s = play(s, { type: 'tile', position: 0, now: 0 });
    expect(s.selected).toBe(0);
    // Tapping another tile without an operator moves the selection; the same one clears it.
    s = play(s, { type: 'tile', position: 1, now: 0 });
    expect(s.selected).toBe(1);
    expect(play(s, { type: 'tile', position: 1, now: 0 }).selected).toBeNull();
    s = play(
      s,
      { type: 'tile', position: 0, now: 0 },
      { type: 'op', op: '+' },
      { type: 'tile', position: 1, now: 0 },
    );
    expect(s.board.tiles).toHaveLength(3);
    expect(s.board.tiles[0]?.value).toEqual(targetNumberRat((a?.n ?? 0) + (b?.n ?? 0)));
    expect(s.selected).toBeNull();
    expect(s.board.steps).toHaveLength(1);
    s = play(
      s,
      { type: 'tile', position: 1, now: 0 },
      { type: 'op', op: '-' },
      { type: 'tile', position: 2, now: 0 },
    );
    expect(s.board.tiles).toHaveLength(2);
    s = runReducer(s, { type: 'undo' });
    expect(s.board.tiles).toHaveLength(3);
    s = runReducer(s, { type: 'undo' });
    expect(s.board.tiles.map((t) => t.value.n)).toEqual(puzzleOf(s).numbers);
    expect(runReducer(s, { type: 'undo' })).toBe(s);
    expect(runReducer(s, { type: 'reset' })).toBe(s);
    s = play(
      s,
      { type: 'tile', position: 0, now: 0 },
      { type: 'op', op: '-' },
      { type: 'tile', position: 1, now: 0 },
    );
    s = play(
      s,
      { type: 'tile', position: 1, now: 0 },
      { type: 'op', op: '*' },
      { type: 'tile', position: 2, now: 0 },
    );
    s = runReducer(s, { type: 'reset' });
    expect(s.board.tiles.map((t) => t.value.n)).toEqual(puzzleOf(s).numbers);
    expect(s.undo).toEqual([]);

    // A zero tile: x − x, then divide by it.
    let z = initRun('twenty-four', 7, 0);
    z = { ...runReducer(z, tick(COUNTDOWN_MS)) };
    z = {
      ...z,
      board: { tiles: [3, 3, 8, 8].map((n, id) => ({ id, value: targetNumberRat(n) })), steps: [] },
    };
    z = play(
      z,
      { type: 'tile', position: 0, now: 0 },
      { type: 'op', op: '-' },
      { type: 'tile', position: 1, now: 0 },
    );
    const before = z.board;
    z = play(
      z,
      { type: 'tile', position: 1, now: 0 },
      { type: 'op', op: '/' },
      { type: 'tile', position: 0, now: 0 },
    );
    expect(z.board).toBe(before);
    expect(z.notice).toMatch(/zero/);
  });

  it('a wrong final tile is not an end: undo and solve', () => {
    let [s, now] = started('twenty-four', 7);
    const p = puzzleOf(s);
    // Add everything up (or multiply, if the sum happens to be 24).
    const op = p.numbers.reduce((x, y) => x + y) === 24 ? '*' : '+';
    for (let i = 0; i < 3; i++)
      s = play(
        s,
        { type: 'tile', position: 0, now },
        { type: 'op', op },
        { type: 'tile', position: 1, now },
      );
    expect(s.phase).toBe('puzzle');
    expect(s.board.tiles).toHaveLength(1);
    expect(s.notice).toMatch(/not 24/);
    s = play(s, { type: 'undo' }, { type: 'undo' }, { type: 'undo' });
    now += 25_000;
    s = play(s, tick(now), ...solveActions(s, now));
    expect(s.puzzles[0]).toMatchObject({ ending: 'solved', ms: 25_000 });
    expect(s.puzzles[0]?.steps).toHaveLength(3);
    expect(scoreOf(s)).toBe(2);
    expectAccepted(s, 'twenty-four', now);
  });

  it('skip is offered only after 15 s and scores nothing', () => {
    let [s, now] = started('twenty-four', 7);
    now += SKIP_AFTER_MS - 1;
    s = runReducer(s, tick(now));
    expect(runReducer(s, { type: 'skip', now })).toBe(s);
    now += 1;
    s = play(s, tick(now), { type: 'skip', now });
    expect(s.phase).toBe('feedback');
    expect(s.puzzles[0]).toMatchObject({ ending: 'skipped', ms: SKIP_AFTER_MS, steps: [] });
    expect(scoreOf(s)).toBe(0);
    s = runReducer(s, tick(now + FEEDBACK_MS));
    expect([s.phase, s.index]).toEqual(['puzzle', 1]);
    expect(runReducer(s, { type: 'skip', now: now + FEEDBACK_MS + 10 })).toBe(s);
    expectAccepted(s, 'twenty-four', now + FEEDBACK_MS);
  });

  it('the clock runs out on each puzzle, and a whole run of timeouts is accepted', () => {
    let [s, now] = started('mixed', 3);
    s = runReducer(s, tick(now + 30_400));
    expect(s.frame).toBe(30);
    // A late tick that crosses the end of the puzzle and of its mark lands on the next puzzle.
    s = runReducer(s, tick(now + PUZZLE_MS + FEEDBACK_MS + 50));
    expect(s.puzzles[0]).toMatchObject({ ending: 'timeout', ms: PUZZLE_MS });
    expect([s.phase, s.index, s.phaseAt]).toEqual(['puzzle', 1, now + PUZZLE_MS + FEEDBACK_MS]);
    for (let i = 1; i < 10; i++) {
      now = s.phaseAt;
      s = runReducer(s, tick(now + PUZZLE_MS));
      expect(s.phase).toBe('feedback');
      s = runReducer(s, tick(now + PUZZLE_MS + FEEDBACK_MS));
    }
    expect(s.phase).toBe('over');
    const result = expectAccepted(s, 'mixed', s.phaseAt);
    expect(result?.puzzles.every((p) => p.ending === 'timeout')).toBe(true);
    expect(scoreOf(s)).toBe(0);
    const sum = summarize(result as never);
    expect(sum.missed).toBe(10);
    for (const p of sum.puzzles) expect(p.expression).toMatch(new RegExp(` = ${p.target}$`));
  });

  it('Stop ends the run from any phase; before a puzzle ends there is nothing to keep', () => {
    let s = runReducer(initRun('twenty-four', 7, 0), { type: 'stop', now: 10 });
    expect([s.phase, resultOf(s)]).toEqual(['over', null]);
    expect(runReducer(s, tick(99_999))).toBe(s);
    let [t, now] = started('twenty-four', 7);
    t = runReducer(t, { type: 'stop', now: now + 500 });
    expect(t.phase).toBe('over');
    expect(resultOf(t)).toBeNull();

    [s, now] = started('twenty-four', 7);
    s = play(s, ...solveActions(s, now + 2000));
    s = play(s, tick(now + 2000 + FEEDBACK_MS), { type: 'stop', now: now + 5000 + FEEDBACK_MS });
    const result = expectAccepted(s, 'twenty-four', now + 6000);
    expect(result?.puzzles.map((p) => [p.ending, p.ms])).toEqual([
      ['solved', 2000],
      ['stopped', 3000],
    ]);
    expect(scoreOf(s)).toBe(3);
    // Stopped in the mark between puzzles: nothing is added.
    [s, now] = started('twenty-four', 7);
    s = play(s, ...solveActions(s, now + 1000), { type: 'stop', now: now + 1100 });
    expect(resultOf(s)?.puzzles).toHaveLength(1);
  });
});

describe('the review', () => {
  it('rebuilds a solve from its steps, writes a solution for a miss, and advises on division', () => {
    const sum = summarize({
      puzzles: [
        {
          numbers: [8, 2, 7, 3],
          target: 24,
          ending: 'solved',
          ms: 9000,
          steps: [
            { a: '8', op: '-', b: '2' },
            { a: '7', op: '-', b: '3' },
            { a: '6', op: '*', b: '4' },
          ],
        },
        { numbers: [3, 3, 8, 8], target: 24, ending: 'timeout', ms: 60_000, steps: [] },
        { numbers: [1, 5, 5, 5], target: 24, ending: 'skipped', ms: 20_000, steps: [] },
      ],
    });
    expect(sum.puzzles.map((p) => p.expression)).toEqual([
      '(8 − 2) × (7 − 3) = 24',
      '8 ÷ (3 − 8 ÷ 3) = 24',
      '5 × (5 − 1 ÷ 5) = 24',
    ]);
    expect([sum.solved, sum.fast, sum.missed, sum.missedDivision, sum.missedFraction]).toEqual([
      1, 1, 2, 2, 2,
    ]);
    const text = advice(sum, 'twenty-four').join(' ');
    expect(text).toMatch(/3 × 8/);
    expect(text).toMatch(/Every puzzle you skipped or ran out of time on needed a division/);
    expect(advice(sum, 'mixed').join(' ')).toMatch(/near multiple/);
    expect(solutionFor([1, 1, 1, 1], 24).text).toBeNull();
    expect(factorPairs(24)).toEqual([
      [2, 12],
      [3, 8],
      [4, 6],
    ]);
  });
});
