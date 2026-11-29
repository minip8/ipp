import {
  FLANKER_CLOCK_MS,
  FLANKER_FIXATION_MAX_MS,
  FLANKER_FIXATION_MIN_MS,
  FLANKER_WINDOW_MS,
  type FlankerDir,
  type FlankerResult,
  type FlankerTrial,
  flanker,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  advice,
  currentRow,
  flankerRows,
  initRun,
  MAX_STYLE_RUN,
  ROW_COUNT,
  type RunState,
  resultOf,
  rowAnswer,
  runReducer,
  runScore,
  summarize,
} from './logic';

const tick = (s: RunState, now: number) => runReducer(s, { type: 'tick', now });
const press = (s: RunState, dir: FlankerDir, now: number) =>
  runReducer(s, { type: 'press', dir, now });
const flip = (d: FlankerDir): FlankerDir => (d === 1 ? -1 : 1);

/** A started run (clock at 0 is `COUNTDOWN_MS`), the first fixation up. */
function started(mode: string, seed: number): RunState {
  const s = tick(initRun(mode, seed, 0), COUNTDOWN_MS);
  expect(s.phase).toBe('fixation');
  return s;
}

/** Wait out the fixation (ticking 10 ms past it): the row is up. Returns its appearance time. */
function waitRow(s: RunState, now: number): [RunState, number] {
  const row = s.rows[s.index];
  if (!row) throw new Error('no row');
  const shownAt = now + row.fixationMs;
  const out = tick(s, shownAt + 10);
  expect(out.phase).toBe('row');
  expect(out.phaseAt).toBe(shownAt);
  return [out, shownAt];
}

const valid = (r: FlankerResult | null, mode: string, elapsedMs: number) => {
  expect(r).not.toBeNull();
  expect(flanker.result.safeParse(r).success).toBe(true);
  expect(flanker.check?.(r as FlankerResult, mode, elapsedMs)).toEqual([]);
};

describe('rows', () => {
  it('are a function of the seed and mode', () => {
    expect(flankerRows(7, 'rule')).toEqual(flankerRows(7, 'rule'));
    expect(flankerRows(7, 'rule')).not.toEqual(flankerRows(8, 'rule'));
    expect(flankerRows(7, 'classic')).toHaveLength(ROW_COUNT);
  });

  it('balance congruence and answers, keep fixations in range, and in rule mix the styles', () => {
    // Plain comparisons in the loops, one assertion at the end (expect per row is slow).
    const problems: string[] = [];
    const bad = (what: string) => {
      if (problems.length < 10) problems.push(what);
    };
    for (const mode of ['classic', 'rule']) {
      let styleOnes = 0;
      let total = 0;
      for (let seed = 1; seed <= 250; seed++) {
        const rows = flankerRows(seed * 7919, mode);
        const at = `${mode} seed ${seed}`;
        // The first 60 rows, about what a minute holds: balanced within a row or two.
        let cong = 0;
        let rights = 0;
        let ones = 0;
        let run = 0;
        for (let i = 0; i < rows.length; i++) {
          const r = rows[i] as (typeof rows)[number];
          if (i < 60) {
            if (r.congruent) cong++;
            if (rowAnswer(r) === 1) rights++;
            if (r.style === 1) ones++;
          }
          if (
            !Number.isInteger(r.fixationMs) ||
            r.fixationMs < FLANKER_FIXATION_MIN_MS ||
            r.fixationMs > FLANKER_FIXATION_MAX_MS
          )
            bad(`${at} row ${i}: fixation ${r.fixationMs}`);
          if (mode === 'classic' && r.style !== 0) bad(`${at} row ${i}: style ${r.style}`);
          run = i > 0 && rows[i - 1]?.style === r.style ? run + 1 : 1;
          if (mode === 'rule' && run > MAX_STYLE_RUN) bad(`${at} row ${i}: style run ${run}`);
          // An incongruent row's outer arrows point against the middle one, so the two
          // rules give opposite answers on it, and the same on a congruent row.
          const other = { ...r, style: (1 - r.style) as 0 | 1 };
          if ((rowAnswer(other) === rowAnswer(r)) !== r.congruent)
            bad(`${at} row ${i}: the two rules disagree on congruence`);
        }
        if (Math.abs(cong - 30) > 2) bad(`${at}: ${cong} of 60 congruent`);
        if (Math.abs(rights - 30) > 2) bad(`${at}: ${rights} of 60 answers right`);
        // Both styles in every run of rule.
        if (mode === 'rule' && (ones <= 15 || ones >= 45)) bad(`${at}: ${ones} of 60 outlined`);
        styleOnes += ones;
        total += 60;
      }
      if (mode === 'rule' && Math.abs(styleOnes / total - 0.5) >= 0.03)
        bad(`rule: ${styleOnes} of ${total} outlined`);
      // Fixation times spread over their range.
      const fix = flankerRows(3, mode).map((r) => r.fixationMs);
      if (Math.min(...fix) >= 350 || Math.max(...fix) <= 550)
        bad(`${mode}: fixations ${Math.min(...fix)} to ${Math.max(...fix)}`);
    }
    expect(problems).toEqual([]);
  });

  it('answer the middle arrow on solid rows and the outer ones on outlined rows', () => {
    expect(rowAnswer({ middle: -1, congruent: false, style: 0 })).toBe(-1);
    expect(rowAnswer({ middle: -1, congruent: false, style: 1 })).toBe(1);
    expect(rowAnswer({ middle: 1, congruent: true, style: 1 })).toBe(1);
  });
});

describe('the run', () => {
  it('counts down, then shows the fixation and the row at their own times', () => {
    let s = initRun('classic', 5, 0);
    expect([s.phase, s.frame, s.secondsLeft]).toEqual(['countdown', 3, 60]);
    s = tick(s, 1500);
    expect(s.frame).toBe(2);
    expect(tick(s, 1600)).toBe(s);
    s = tick(s, COUNTDOWN_MS + 50);
    expect([s.phase, s.phaseAt, s.index]).toEqual(['fixation', COUNTDOWN_MS, 0]);
    expect(currentRow(s)).toBeNull();
    // A tick that changes nothing returns the same state.
    expect(tick(s, COUNTDOWN_MS + 60)).toBe(s);
    const shownAt = COUNTDOWN_MS + (s.rows[0]?.fixationMs ?? 0);
    s = tick(s, shownAt + 250);
    expect([s.phase, s.phaseAt]).toEqual(['row', shownAt]);
    expect(currentRow(s)).toBe(s.rows[0]);
  });

  it('marks presses, times out slow rows, ignores presses in the fixation or too soon', () => {
    let s = started('rule', 11);
    let now = COUNTDOWN_MS;
    // A press during the fixation (and the countdown) changes nothing.
    expect(press(s, 1, now + 100)).toBe(s);
    expect(press(initRun('rule', 11, 0), 1, 500).trials).toEqual([]);

    // Row 1 right after 420 ms.
    let shownAt: number;
    [s, shownAt] = waitRow(s, now);
    const r0 = s.rows[0];
    if (!r0) throw new Error();
    // Too soon to have seen it: ignored.
    expect(press(s, rowAnswer(r0), shownAt + 50).trials).toHaveLength(0);
    now = shownAt + 420.7;
    s = press(s, rowAnswer(r0), now);
    expect(s.trials[0]).toEqual({
      congruent: r0.congruent,
      style: r0.style,
      outcome: 'right',
      ms: 420,
    });
    expect([s.phase, s.index, runScore(s)]).toEqual(['fixation', 1, 1]);

    // Row 2 wrong.
    [s, shownAt] = waitRow(s, now);
    const r1 = s.rows[1];
    if (!r1) throw new Error();
    now = shownAt + 800;
    s = press(s, flip(rowAnswer(r1)), now);
    expect(s.trials[1]).toMatchObject({ outcome: 'wrong', ms: 800 });
    expect(runScore(s)).toBe(0);

    // Row 3 times out: a press after its window counts as the timeout, not an answer.
    [s, shownAt] = waitRow(s, now);
    const r2 = s.rows[2];
    if (!r2) throw new Error();
    now = shownAt + FLANKER_WINDOW_MS + 5;
    s = press(s, rowAnswer(r2), now);
    expect(s.trials[2]).toMatchObject({ outcome: 'timeout', ms: FLANKER_WINDOW_MS });
    expect([s.phase, s.index, s.phaseAt]).toEqual(['fixation', 3, shownAt + FLANKER_WINDOW_MS]);
    expect(runScore(s)).toBe(-1);

    s = runReducer(s, { type: 'stop' });
    expect(s.phase).toBe('over');
    expect(tick(s, 999_999)).toBe(s);
    const r = resultOf(s);
    valid(r, 'rule', now);
    expect(flanker.score(r as FlankerResult, 'rule')).toBe(runScore(s));
  });

  it('runs to the clock: every row timed out, the one on screen at the end not recorded', () => {
    const s0 = started('classic', 21);
    const end = COUNTDOWN_MS + FLANKER_CLOCK_MS;
    // One late tick catches up with the whole minute.
    const s = tick(s0, end + 3000);
    expect(s.phase).toBe('over');
    let t = COUNTDOWN_MS;
    let n = 0;
    for (const row of s0.rows) {
      if (t + row.fixationMs + FLANKER_WINDOW_MS >= end) break;
      t += row.fixationMs + FLANKER_WINDOW_MS;
      n++;
    }
    expect(s.trials).toHaveLength(n);
    expect(s.trials.every((x) => x.outcome === 'timeout')).toBe(true);
    // The same with ticks every 100 ms.
    let ticked = s0;
    for (let now = COUNTDOWN_MS; ticked.phase !== 'over'; now += 100) ticked = tick(ticked, now);
    expect(ticked.trials).toEqual(s.trials);
    valid(resultOf(s), 'classic', end);
    expect(runScore(s)).toBe(-n);
  });

  it('a perfect fast run fits the clock, and a press after the clock ran out is not recorded', () => {
    const problems: string[] = [];
    const bad = (what: string) => {
      if (problems.length < 10) problems.push(what);
    };
    for (const mode of ['classic', 'rule']) {
      for (let seed = 1; seed <= 200; seed++) {
        const at = `${mode} seed ${seed}`;
        let s = tick(initRun(mode, seed, 0), COUNTDOWN_MS);
        let now = COUNTDOWN_MS;
        const end = COUNTDOWN_MS + FLANKER_CLOCK_MS;
        let i = 0;
        while (s.phase !== 'over') {
          const row = s.rows[s.index];
          if (!row) throw new Error();
          // Mostly right, every seventh wrong, at 150 to 600 ms.
          now += row.fixationMs + 150 + ((seed * 37 + i * 101) % 450);
          const answer = rowAnswer(row);
          s = press(s, i % 7 === 6 ? flip(answer) : answer, now);
          i++;
        }
        if (now < end) bad(`${at}: over at ${now}, before the clock ran out`);
        const r = resultOf(s);
        if (!r) {
          bad(`${at}: no result`);
          continue;
        }
        if (!flanker.result.safeParse(r).success) bad(`${at}: the schema refuses the result`);
        const refused = flanker.check?.(r, mode, FLANKER_CLOCK_MS + COUNTDOWN_MS) ?? [];
        if (refused.length > 0) bad(`${at}: ${refused.join('; ')}`);
        if (r.trials.length !== i - 1) bad(`${at}: ${r.trials.length} rows, ${i - 1} answered`);
        if (flanker.score(r, mode) !== runScore(s)) bad(`${at}: the score differs`);
        if (mode === 'classic' && r.trials.some((t) => t.style !== 0)) bad(`${at}: a style 1 row`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('reports nothing when stopped before a row was answered', () => {
    let s = runReducer(initRun('classic', 5, 0), { type: 'stop' });
    expect([s.phase, resultOf(s)]).toEqual(['over', null]);
    s = started('classic', 5);
    [s] = waitRow(s, COUNTDOWN_MS);
    s = runReducer(s, { type: 'stop' });
    expect(resultOf(s)).toBeNull();
  });
});

describe('the review', () => {
  const t = (
    congruent: boolean,
    outcome: FlankerTrial['outcome'],
    ms: number,
    style: 0 | 1 = 0,
  ): FlankerTrial => ({
    congruent,
    style,
    outcome,
    ms: outcome === 'timeout' ? FLANKER_WINDOW_MS : ms,
  });

  it('measures interference on right answers only, and accuracy by style', () => {
    const s = summarize({
      trials: [
        t(true, 'right', 400),
        t(true, 'right', 500, 1),
        t(false, 'right', 560),
        t(false, 'wrong', 300, 1),
        t(false, 'timeout', 0, 1),
        t(true, 'right', 450),
      ],
    });
    expect(s.congruent.meanMs).toBe(450);
    expect(s.incongruent.meanMs).toBe(560);
    expect(s.interferenceMs).toBe(110);
    expect([s.styles[0].right, s.styles[0].total, s.styles[1].right, s.styles[1].total]).toEqual([
      3, 3, 1, 3,
    ]);
    expect([s.afterChange.total, s.afterRepeat.total]).toEqual([4, 1]);
    expect(s.all).toMatchObject({ total: 6, right: 4, wrong: 1, timeouts: 1 });
  });

  it('gives advice that depends on the run', () => {
    const clean = summarize({
      trials: [t(true, 'right', 400), t(false, 'right', 430), t(true, 'right', 410)],
    });
    expect(advice(clean, 'classic')).toEqual([expect.stringMatching(/^No misses/)]);

    const crowd = summarize({
      trials: [
        t(true, 'right', 400),
        t(false, 'right', 560),
        t(false, 'wrong', 300),
        t(false, 'wrong', 300),
        t(false, 'timeout', 0),
        t(false, 'timeout', 0),
      ],
    });
    const a = advice(crowd, 'classic');
    expect(a[0]).toMatch(/slowed you by 160 ms.*centre/);
    expect(a[1]).toMatch(/^4 of your 4 misses/);
    expect(a[2]).toMatch(/^2 rows timed out/);
    expect(advice(crowd, 'rule')[0]).toMatch(/end arrow/);

    const switching = summarize({
      trials: [
        t(true, 'right', 400, 0),
        t(true, 'wrong', 400, 1),
        t(true, 'right', 400, 1),
        t(false, 'wrong', 400, 0),
        t(false, 'right', 400, 0),
        t(true, 'right', 400, 0),
      ],
    });
    expect(advice(switching, 'rule').join(' ')).toMatch(/after the style changed \(2 of 2/);
    expect(advice(switching, 'classic').join(' ')).not.toMatch(/style/);
  });
});
