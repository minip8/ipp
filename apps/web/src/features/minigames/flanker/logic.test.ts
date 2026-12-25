import {
  FLANKER_CLOCK_MS,
  FLANKER_FIXATION_MAX_MS,
  FLANKER_FIXATION_MIN_MS,
  type FlankerDir,
  flanker,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  flankerRows,
  initRun,
  MAX_STYLE_RUN,
  nextEventAt,
  type RunState,
  resultOf,
  rowAnswer,
  runReducer,
  runScore,
} from './logic';

const tick = (s: RunState, now: number) => runReducer(s, { type: 'tick', now });
const press = (s: RunState, dir: FlankerDir, now: number) =>
  runReducer(s, { type: 'press', dir, now });
const flip = (d: FlankerDir): FlankerDir => (d === 1 ? -1 : 1);

describe('rows', () => {
  it('balance congruence and answers, keep fixations in range, and in rule mix the styles', () => {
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
          const other = { ...r, style: (1 - r.style) as 0 | 1 };
          if ((rowAnswer(other) === rowAnswer(r)) !== r.congruent)
            bad(`${at} row ${i}: the two rules disagree on congruence`);
        }
        if (Math.abs(cong - 30) > 2) bad(`${at}: ${cong} of 60 congruent`);
        if (Math.abs(rights - 30) > 2) bad(`${at}: ${rights} of 60 answers right`);
        if (mode === 'rule' && (ones <= 15 || ones >= 45)) bad(`${at}: ${ones} of 60 outlined`);
        styleOnes += ones;
        total += 60;
      }
      if (mode === 'rule' && Math.abs(styleOnes / total - 0.5) >= 0.03)
        bad(`rule: ${styleOnes} of ${total} outlined`);
      const fix = flankerRows(3, mode).map((r) => r.fixationMs);
      if (Math.min(...fix) >= 350 || Math.max(...fix) <= 550)
        bad(`${mode}: fixations ${Math.min(...fix)} to ${Math.max(...fix)}`);
    }
    expect(problems).toEqual([]);
  });
});

describe('the run', () => {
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

  it('times a response from the frame its row was drawn on, once', () => {
    let s = tick(initRun('classic', 4, 0), COUNTDOWN_MS);
    const due = nextEventAt(s) as number;
    expect(tick(s, due - 1).phase).toBe('fixation');
    s = tick(s, due);
    expect(s.phase).toBe('row');
    s = runReducer(s, { type: 'drawn', index: 0, now: due + 30 });
    s = runReducer(s, { type: 'drawn', index: 0, now: due + 90 });
    s = press(s, 1, due + 330);
    expect(s.trials[0]?.ms).toBe(300);
    const later = runReducer(s, { type: 'drawn', index: 0, now: due + 400 });
    expect(later).toBe(s);
  });
});
