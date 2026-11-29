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
  advice,
  BLANK_MS,
  FEEDBACK_MS,
  type GridRound,
  initRun,
  litCells,
  missReason,
  PATTERN_BASE_MS,
  PATTERN_PER_CELL_MS,
  type RunAction,
  type RunState,
  resultOf,
  roundAt,
  roundMarks,
  runReducer,
  SEQUENCE_ON_MS,
  SEQUENCE_STEP_MS,
  showMs,
  spanSoFar,
  summarize,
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

/** A cell of the round's grid that is neither a target nor a decoy. */
const blankCell = (r: GridRound) =>
  Array.from({ length: r.side * r.side }, (_, i) => i).find(
    (c) => !r.targets.includes(c) && !r.decoys.includes(c),
  ) ?? -1;

type Answer = (r: GridRound, i: number) => number[] | 'give-up';

/** Start a run and answer each round with `answer` until it is over (or `rounds` are played). */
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

  it('show decoys in about half the pattern rounds from five cells on', () => {
    let withDecoys = 0;
    let total = 0;
    for (let seed = 0; seed < 400; seed++)
      for (const size of [5, 8, 12]) {
        total++;
        if (roundAt(seed, 3, size, 'pattern').decoys.length > 0) withDecoys++;
      }
    expect(withDecoys / total).toBeGreaterThan(0.4);
    expect(withDecoys / total).toBeLessThan(0.6);
  });

  it('change with the seed and the index, and sequences are not in sorted order', () => {
    expect(roundAt(1, 0, 8, 'pattern')).not.toEqual(roundAt(2, 0, 8, 'pattern'));
    expect(roundAt(1, 0, 8, 'pattern')).not.toEqual(roundAt(1, 1, 8, 'pattern'));
    let unsorted = 0;
    for (let seed = 0; seed < 200; seed++) {
      const t = roundAt(seed, 0, 6, 'sequence').targets;
      if (t.join() !== [...t].sort((a, b) => a - b).join()) unsorted++;
    }
    expect(unsorted).toBeGreaterThan(190);
  });

  it('show for the time the mode gives', () => {
    const r = { side: 4, targets: [1, 2, 3, 4, 5], decoys: [9, 10] };
    expect(showMs(r, 'pattern')).toBe(PATTERN_BASE_MS + 7 * PATTERN_PER_CELL_MS);
    expect(showMs({ ...r, decoys: [] }, 'sequence')).toBe(5 * 600 + 4 * 250);
  });
});

describe('the run', () => {
  it('counts down, shows a pattern, blanks, then takes taps', () => {
    let s = initRun('pattern', 5, 0);
    expect([s.phase, s.frame]).toEqual(['countdown', 3]);
    expect(runReducer(s, tick(100))).toBe(s);
    s = runReducer(s, tick(COUNTDOWN_MS + 30));
    const r = roundAt(5, 0, 3, 'pattern');
    expect([s.phase, s.round, s.phaseAt]).toEqual(['showing', r, COUNTDOWN_MS]);
    expect(litCells(s).targets).toEqual(r.targets);
    // No taps while showing or in the blank.
    expect(play(s, ...taps(r.targets, 0))).toBe(s);
    const end = COUNTDOWN_MS + showMs(r, 'pattern');
    s = runReducer(s, tick(end + 1));
    expect(s.phase).toBe('blank');
    expect(litCells(s).targets).toEqual([]);
    expect(play(s, ...taps(r.targets, 0))).toBe(s);
    s = runReducer(s, tick(end + BLANK_MS));
    expect([s.phase, s.phaseAt]).toEqual(['recall', end + BLANK_MS]);
    // A tap on a cell already tapped does nothing.
    s = play(s, ...taps([r.targets[0] as number], 0));
    expect(play(s, ...taps([r.targets[0] as number], 0))).toBe(s);
  });

  it('lights a sequence one cell at a time with gaps', () => {
    let s = runReducer(initRun('sequence', 8, 0), tick(COUNTDOWN_MS));
    const r = s.round as GridRound;
    expect(litCells(s).targets).toEqual([r.targets[0]]);
    s = runReducer(s, tick(COUNTDOWN_MS + SEQUENCE_ON_MS + 1));
    expect(litCells(s).targets).toEqual([]);
    expect(runReducer(s, tick(COUNTDOWN_MS + SEQUENCE_ON_MS + 2))).toBe(s);
    s = runReducer(s, tick(COUNTDOWN_MS + SEQUENCE_STEP_MS + 1));
    expect(litCells(s).targets).toEqual([r.targets[1]]);
  });

  it('crosses several phases on one late tick', () => {
    const s = runReducer(initRun('pattern', 5, 0), tick(60_000));
    expect(s.phase).toBe('recall');
    expect(s.phaseAt).toBe(COUNTDOWN_MS + showMs(s.round as GridRound, 'pattern') + BLANK_MS);
  });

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

  for (const mode of MODES)
    it(`${mode}: a miss gives a second round at the size, and two misses end the run`, () => {
      // Recalled 3, 4; the first 5 missed, the second recalled; both 6s missed.
      const misses = new Set([2, 4, 5]);
      const s = runThrough(mode, 31, (r, i) =>
        misses.has(i) ? [r.targets[0] as number, blankCell(r)] : r.targets,
      );
      expect(s.phase).toBe('over');
      const result = resultOf(s) as GridMemoryResult;
      expect(result.rounds.map((t) => t.targets.length)).toEqual([3, 4, 5, 5, 6, 6]);
      valid(result, mode);
      expect(gridMemory.score(result, mode)).toBe(5);
      const sum = summarize(result, mode);
      expect([sum.span, sum.recalled, sum.missed.length]).toEqual([5, 3, 3]);
      expect(missReason(result.rounds[2] as never, mode)).toBe('Tapped a wrong cell');
      const marks = roundMarks(result.rounds[2] as never, mode);
      expect(marks.filter((m) => m === 'hit')).toHaveLength(1);
      expect(marks.filter((m) => m === 'wrong')).toHaveLength(1);
      expect(marks.filter((m) => m === 'missed')).toHaveLength(4);
    });

  it('pattern: tapping a decoy ends the round as a miss', () => {
    // Find a seed whose first five-cell round shows decoys.
    const seed = Array.from({ length: 100 }, (_, i) => i).find(
      (sd) => roundAt(sd, 2, 5, 'pattern').decoys.length > 0,
    ) as number;
    const s = runThrough(
      'pattern',
      seed,
      (r, i) => (i === 2 ? [r.decoys[0] as number] : r.targets),
      3,
    );
    expect(s.phase).toBe('showing');
    const result = resultOf(s) as GridMemoryResult;
    const third = result.rounds[2];
    expect(third?.taps).toEqual([third?.decoys[0]]);
    valid(result, 'pattern');
    expect(missReason(third as never, 'pattern')).toBe('Tapped a decoy');
    expect(roundMarks(third as never, 'pattern')[third?.decoys[0] as number]).toBe('wrong-decoy');
    expect(summarize(result, 'pattern').decoyTaps).toBe(1);
    expect(advice(summarize(result, 'pattern'), 'pattern')).toMatch(/striped/);
  });

  it('sequence: a tap out of order ends the round, a target tapped out of turn included', () => {
    const s = runThrough('sequence', 4, (r) => [r.targets[1] as number], 2);
    const result = resultOf(s) as GridMemoryResult;
    expect(result.rounds.map((t) => t.taps.length)).toEqual([1, 1]);
    expect(result.rounds.map((t) => t.targets.length)).toEqual([3, 3]);
    expect(s.phase).toBe('over');
    valid(result, 'sequence');
    expect(missReason(result.rounds[0] as never, 'sequence')).toBe('Out of order');
    expect(advice(summarize(result, 'sequence'), 'sequence')).toMatch(/path/);
    // The same taps in pattern mode are fine so far.
    const p = runThrough(
      'pattern',
      4,
      (r) => [r.targets[1] as number, r.targets[0] as number, r.targets[2] as number],
      1,
    );
    expect(resultOf(p)?.rounds[0]?.taps).toHaveLength(3);
  });

  it('giving up is a miss, with the taps so far', () => {
    for (const mode of MODES) {
      let first = true;
      const s = runThrough(mode, 12, (r) => {
        if (!first) return 'give-up';
        first = false;
        return r.targets;
      });
      const result = resultOf(s) as GridMemoryResult;
      expect(result.rounds.map((t) => t.targets.length)).toEqual([3, 4, 4]);
      expect(result.rounds[1]?.taps).toEqual([]);
      valid(result, mode);
      expect(gridMemory.score(result, mode)).toBe(3);
      expect(summarize(result, mode).givenUp).toBe(2);
      expect(missReason(result.rounds[1] as never, mode)).toBe('Given up');
    }
    // Give up is only taken while recalling.
    const s = initRun('pattern', 1, 0);
    expect(runReducer(s, { type: 'giveUp', now: 0 })).toBe(s);
  });

  it('reports nothing when stopped before a round ends, and the rounds so far after', () => {
    let s = runReducer(initRun('pattern', 5, 0), { type: 'stop' });
    expect([s.phase, resultOf(s)]).toEqual(['over', null]);
    expect(runReducer(s, tick(99_999))).toBe(s);
    s = runThrough('sequence', 5, (r) => r.targets, 2);
    // Stopped part-way through the third round's taps: it is not reported.
    s = runReducer(s, tick(1e6));
    s = play(s, ...taps([(s.round as GridRound).targets[0] as number], 0), { type: 'stop' });
    const result = resultOf(s);
    expect(result?.rounds).toHaveLength(2);
    valid(result, 'sequence');
    expect(gridMemory.score(result as GridMemoryResult, 'sequence')).toBe(4);
  });

  it('moves the focus with the arrows and taps the focused cell', () => {
    let s = runReducer(initRun('pattern', 5, 0), tick(60_000));
    expect(s.focus).toBe(0);
    expect(runReducer(s, { type: 'move', dx: -1, dy: 0 })).toBe(s);
    s = play(s, { type: 'move', dx: 1, dy: 0 }, { type: 'move', dx: 0, dy: 1 });
    expect(s.focus).toBe(5);
    s = play(s, ...Array.from({ length: 9 }, () => ({ type: 'move', dx: 1, dy: 1 }) as RunAction));
    expect(s.focus).toBe(15);
    const r = s.round as GridRound;
    const target = r.targets[0] as number;
    s = play(s, { type: 'move', dx: -9, dy: -9 });
    s = play(
      s,
      ...Array.from({ length: target % 4 }, () => ({ type: 'move', dx: 1, dy: 0 }) as RunAction),
      ...Array.from(
        { length: Math.floor(target / 4) },
        () => ({ type: 'move', dx: 0, dy: 1 }) as RunAction,
      ),
      { type: 'tapFocus', now: 0 },
    );
    expect(s.taps).toEqual([target]);
  });
});
