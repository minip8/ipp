import {
  TOWER_CLOCK_MS,
  TOWER_DEPTHS,
  TOWER_PUZZLES,
  type TowerMove,
  type TowerResult,
  tower,
  towerApply,
  towerCap,
  towerDepthAt,
  towerIsArrangement,
  towerMoveLegal,
  towerOptimal,
  towerSame,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  clockMs,
  FEEDBACK_MS,
  initRun,
  markOf,
  maxDepth,
  NOTE_MS,
  planningGrows,
  puzzleAt,
  type RunAction,
  type RunState,
  resultOf,
  runReducer,
  scoreOf,
  shortestPath,
  summarize,
} from './logic';

const MODES = ['classic', 'tall'] as const;
const play = (s: RunState, ...actions: RunAction[]) => actions.reduce(runReducer, s);
const tick = (now: number): RunAction => ({ type: 'tick', now });
const peg = (p: number, now: number): RunAction => ({ type: 'peg', peg: p, now });
const move = ([from, to]: TowerMove, now: number): RunAction[] => [peg(from, now), peg(to, now)];

/** Every result must be one the API takes, scored as the screen showed it. */
function accepted(s: RunState, elapsed: number) {
  const result = resultOf(s) as TowerResult;
  expect(tower.result.safeParse(result).success).toBe(true);
  expect(tower.check?.(result, s.mode, elapsed)).toEqual([]);
  expect(tower.score(result, s.mode)).toBe(scoreOf(s));
  return result;
}

/** A started run (countdown over at `COUNTDOWN_MS`). */
const started = (mode: string, seed: number) =>
  runReducer(initRun(mode, seed, 0), tick(COUNTDOWN_MS));

/**
 * Plays each puzzle with `solve(state)`, returning the actions for it (taken `thinkMs` after it
 * appears), then waits out the mark, until the run is over.
 */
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
      // Unfinished: wait out the clock.
      now = s.phaseAt + TOWER_CLOCK_MS;
      s = runReducer(s, tick(now));
    }
    expect(s.phase).toBe('feedback');
    now = s.phaseAt + FEEDBACK_MS;
    s = runReducer(s, tick(now));
  }
  return { s, elapsed: now };
}

const perfect = (s: RunState, at: number) =>
  shortestPath(s.puzzle.start, s.puzzle.target, s.mode).flatMap((m) => move(m, at));

describe('the search and the puzzles', () => {
  it('finds shortest paths as long as the contract’s fewest', () => {
    for (const mode of MODES)
      for (let i = 0; i < 30; i++) {
        const p = puzzleAt(mode, 99, i % TOWER_PUZZLES);
        const path = shortestPath(p.start, p.target, mode);
        expect(path).toHaveLength(p.optimum);
        let a = p.start;
        for (const m of path) {
          expect(towerMoveLegal(a, m, mode)).toBe(true);
          a = towerApply(a, m);
        }
        expect(towerSame(a, p.target)).toBe(true);
      }
  });

  it('uses the whole range of classic, and tall reaches past its last depth', () => {
    expect(maxDepth('classic')).toBe(TOWER_DEPTHS.classic[1]);
    expect(maxDepth('tall')).toBeGreaterThanOrEqual(TOWER_DEPTHS.tall[1]);
  });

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

  it('are a function of the seed and index', () => {
    expect(puzzleAt('tall', 5, 3)).toEqual(puzzleAt('tall', 5, 3));
    const draws = new Set(
      Array.from({ length: 30 }, (_, s) => JSON.stringify(puzzleAt('tall', s, 4))),
    );
    expect(draws.size).toBeGreaterThan(20);
    expect(initRun('classic', 8, 0)).toEqual(initRun('classic', 8, 0));
  });
});

describe('the run', () => {
  it('counts down, then starts the first puzzle on time', () => {
    let s = initRun('classic', 5, 100);
    expect([s.phase, s.frame]).toEqual(['countdown', 3]);
    s = runReducer(s, tick(1700));
    expect(s.frame).toBe(2);
    expect(runReducer(s, tick(1800))).toBe(s);
    s = runReducer(s, tick(COUNTDOWN_MS + 180));
    expect([s.phase, s.phaseAt, s.frame, s.index]).toEqual(['puzzle', COUNTDOWN_MS + 100, 60, 0]);
    expect(s.pegs).toEqual(puzzleAt('classic', 5, 0).start);
    expect(clockMs(s)).toBe(TOWER_CLOCK_MS);
    expect(runReducer(s, tick(COUNTDOWN_MS + 500))).toBe(s);
    expect(runReducer(s, tick(COUNTDOWN_MS + 1200)).frame).toBe(59);
  });

  it('a perfect run scores 30, with every puzzle at the fewest', () => {
    for (const mode of MODES) {
      const { s, elapsed } = runThrough(mode, 42, perfect);
      expect(s.phase).toBe('over');
      const result = accepted(s, elapsed);
      expect(result.puzzles).toHaveLength(TOWER_PUZZLES);
      expect(scoreOf(s)).toBe(30);
      expect(result.puzzles.map((p) => p.optimum)).toEqual(
        Array.from({ length: TOWER_PUZZLES }, (_, i) => towerDepthAt(mode, i)),
      );
      expect(result.puzzles.every((p) => p.end === 'solved')).toBe(true);
      expect(result.puzzles.map((p) => p.planMs)).toEqual(
        Array.from({ length: TOWER_PUZZLES }, (_, i) => 2000 + i * 1000),
      );
      const sum = summarize(result, mode);
      expect([sum.score, sum.fewest, sum.extraMoves]).toEqual([30, 10, 0]);
      expect(markOf(result.puzzles[0] as never)).toBe(
        `Solved in ${towerDepthAt(mode, 0)}, the fewest`,
      );
    }
  });

  it('wasted moves cost points; the cap ends a puzzle', () => {
    const { s, elapsed } = runThrough('classic', 7, (st, at, i) => {
      const path = shortestPath(st.puzzle.start, st.puzzle.target, st.mode);
      if (i >= 3) return []; // the rest run out of time
      // Puzzle 1: 2 wasted moves (2 points); 2: 4 wasted (1 point); 3: back and forth to the cap.
      const [m] = path as [TowerMove];
      const back: TowerMove = [m[1], m[0]];
      if (i === 2) {
        const out: RunAction[] = [];
        let a = st.puzzle.start;
        for (let k = 0; k < towerCap(st.puzzle.optimum); k++) {
          const next = ([0, 1, 2] as const)
            .flatMap((f) => ([0, 1, 2] as const).map((t) => [f, t] as TowerMove))
            .find(
              (mv) =>
                towerMoveLegal(a, mv, 'classic') && !towerSame(towerApply(a, mv), st.puzzle.target),
            ) as TowerMove;
          out.push(...move(next, at));
          a = towerApply(a, next);
        }
        return out;
      }
      const waste = i === 0 ? [m, back] : [m, back, m, back];
      return [...waste, ...path].flatMap((mv) => move(mv, at));
    });
    const result = accepted(s, elapsed);
    expect(result.puzzles.map((p) => p.end)).toEqual([
      'solved',
      'solved',
      'out-of-moves',
      ...Array(7).fill('out-of-time'),
    ]);
    expect(result.puzzles[2]?.moves).toHaveLength(towerCap(result.puzzles[2]?.optimum ?? 0));
    expect(result.puzzles.slice(3).every((p) => p.totalMs === TOWER_CLOCK_MS)).toBe(true);
    expect(result.puzzles.slice(3).every((p) => p.planMs === null)).toBe(true);
    expect(scoreOf(s)).toBe(3);
    const sum = summarize(result, 'classic');
    expect([sum.solved, sum.fewest, sum.extraMoves, sum.outOfTime, sum.outOfMoves]).toEqual([
      2, 0, 6, 7, 1,
    ]);
    expect(markOf(result.puzzles[0] as never)).toMatch(/^Solved in \d+, 2 more than the fewest$/);
    expect(markOf(result.puzzles[2] as never)).toBe('Out of moves');
    expect(sum.advice.join(' ')).toMatch(/ran out of time on 7 puzzles/);
  });

  it('a tap after the clock ran out is too late', () => {
    let s = started('tall', 3);
    const [m] = shortestPath(s.puzzle.start, s.puzzle.target, 'tall') as [TowerMove];
    s = play(s, peg(m[0], COUNTDOWN_MS + 5000));
    s = runReducer(s, peg(m[1], COUNTDOWN_MS + TOWER_CLOCK_MS + 20));
    expect(s.phase).toBe('feedback');
    const p = s.puzzles[0];
    expect(p).toMatchObject({
      end: 'out-of-time',
      moves: [],
      planMs: 5000,
      totalMs: TOWER_CLOCK_MS,
    });
    expect(clockMs(s)).toBe(0);
  });

  it('picks up, puts back, refuses a full peg, and ignores an empty one', () => {
    let s = started('classic', 11);
    const now = COUNTDOWN_MS + 1000;
    const empty = s.pegs.indexOf('');
    if (empty >= 0) {
      const t = runReducer(s, peg(empty, now));
      expect(t.held).toBeNull();
      expect(t.note?.text).toBe(`Peg ${empty + 1} is empty`);
      expect(t.firstPickAt).toBeNull();
    }
    const from = s.pegs.findIndex((p) => p !== '');
    s = runReducer(s, peg(from, now));
    expect([s.held, s.firstPickAt]).toEqual([from, now]);
    s = runReducer(s, peg(from, now + 400));
    expect([s.held, s.moves.length, s.firstPickAt]).toEqual([null, 0, now]);

    // A hand-made state where peg 3 (holds 1) is full.
    s = { ...s, pegs: ['A', 'B', 'C'], puzzle: { ...s.puzzle, target: ['ABC', '', ''] } };
    s = play(s, peg(0, now + 500), peg(2, now + 600));
    expect([s.held, s.moves.length, s.note?.text]).toEqual([0, 0, 'Peg 3 is full']);
    // The note goes after a while; the disc is still held.
    expect(runReducer(s, tick(now + 600 + NOTE_MS)).note).toBeNull();
    s = runReducer(s, peg(1, now + 700));
    expect([s.held, s.moves, s.pegs]).toEqual([null, [[0, 1]], ['', 'BA', 'C']]);
  });

  it('skip gives the puzzle up, and stop ends the run keeping only finished puzzles', () => {
    let s = started('classic', 2);
    const path = shortestPath(s.puzzle.start, s.puzzle.target, 'classic');
    s = play(s, ...move(path[0] as TowerMove, COUNTDOWN_MS + 3000), {
      type: 'skip',
      now: COUNTDOWN_MS + 4000,
    });
    expect(s.phase).toBe('feedback');
    expect(s.puzzles[0]).toMatchObject({ end: 'skipped', totalMs: 4000, planMs: 3000 });
    expect(markOf(s.puzzles[0] as never)).toBe('Skipped');
    s = runReducer(s, tick(s.phaseAt + FEEDBACK_MS));
    expect([s.phase, s.index]).toEqual(['puzzle', 1]);
    s = play(s, peg(0, s.phaseAt + 100), peg(1, s.phaseAt + 200), { type: 'stop' });
    expect(s.phase).toBe('over');
    const result = accepted(s, 60_000);
    expect(result.puzzles).toHaveLength(1);
    expect(scoreOf(s)).toBe(0);
    expect(runReducer(s, tick(999_999))).toBe(s);

    const early = runReducer(initRun('tall', 1, 0), { type: 'stop' });
    expect([early.phase, resultOf(early)]).toEqual(['over', null]);
    const first = runReducer(started('tall', 1), { type: 'stop' });
    expect(resultOf(first)).toBeNull();
  });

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

describe('the review', () => {
  it('tells whether planning time grew with depth', () => {
    const p = (optimum: number, planMs: number) =>
      ({ optimum, planMs }) as unknown as Parameters<typeof planningGrows>[0][number];
    expect(planningGrows([p(2, 1000), p(3, 1000), p(6, 1100), p(8, 900)])).toBe(false);
    expect(planningGrows([p(2, 1000), p(3, 2000), p(6, 6000), p(8, 9000)])).toBe(true);
    expect(planningGrows([p(2, 1000)])).toBeNull();
  });

  it('advises planning when first moves are fast and extra moves many', () => {
    const { s } = runThrough(
      'classic',
      4,
      (st, at) => {
        const path = shortestPath(st.puzzle.start, st.puzzle.target, 'classic');
        const [m] = path as [TowerMove];
        return [m, [m[1], m[0]] as TowerMove, ...path].flatMap((mv) => move(mv, at));
      },
      () => 800,
    );
    const sum = summarize(resultOf(s) as TowerResult, 'classic');
    expect(sum.extraMoves).toBe(20);
    expect(sum.avgPlanMs).toBe(800);
    expect(sum.advice[0]).toMatch(/Plan the whole sequence before touching a disc/);
  });
});
