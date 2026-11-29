/**
 * Arrows (the flanker task), in the browser: the rows of a run (from its seed), the run as a
 * pure reducer driven by the clock and the presses, and what the review shows. Which way is
 * right is the contract's (`flankerAnswer`), so what this plays is what the API accepts.
 *
 * Every phase change happens at its own scheduled time (a fixation ends `fixationMs` after it
 * began, a row times out `FLANKER_WINDOW_MS` after it appeared, the run ends 60 s after the
 * countdown), not at the tick that notices it, so timing does not depend on tick granularity.
 */
import {
  FLANKER_CLOCK_MS,
  FLANKER_FIXATION_MAX_MS,
  FLANKER_FIXATION_MIN_MS,
  FLANKER_MAX_TRIALS,
  FLANKER_MIN_RESPONSE_MS,
  FLANKER_OUTLINED,
  FLANKER_SOLID,
  FLANKER_WINDOW_MS,
  type FlankerDir,
  type FlankerResult,
  type FlankerTrial,
  flankerAnswer,
  flankerOuterDir,
  flankerScore,
} from '@ipp/contracts';
import { COUNTDOWN_MS, countdownDigit } from '../shell/logic';
import { Rng, shuffled } from '../shell/rng';

/** The longest run of rows of one style in `rule`. */
export const MAX_STYLE_RUN = 3;
/** Rows generated for a run: more than 60 seconds can use. */
export const ROW_COUNT = FLANKER_MAX_TRIALS + 1;

export interface FlankerRow {
  middle: FlankerDir;
  congruent: boolean;
  style: 0 | 1;
  /** The fixation dot before this row. */
  fixationMs: number;
}

export const rowAnswer = (r: Pick<FlankerRow, 'middle' | 'congruent' | 'style'>) =>
  flankerAnswer(r.middle, r.congruent, r.style);

/**
 * The rows of a run, a function of the seed and mode alone. Congruence and the right answer are
 * dealt from shuffled blocks of the four combinations, so both stay balanced through the run;
 * in `rule` the style is a coin flip, except that a fourth row of one style in a row is turned.
 */
export function flankerRows(seed: number, mode: string): FlankerRow[] {
  const rng = new Rng((seed ^ 0x2f6b_a1c3) >>> 0);
  const combos: [boolean, FlankerDir][] = [
    [true, -1],
    [true, 1],
    [false, -1],
    [false, 1],
  ];
  const rows: FlankerRow[] = [];
  let block: [boolean, FlankerDir][] = [];
  let run = 0;
  while (rows.length < ROW_COUNT) {
    if (block.length === 0) block = shuffled(combos, rng);
    const [congruent, answer] = block.pop() as [boolean, FlankerDir];
    let style: 0 | 1 = FLANKER_SOLID;
    if (mode === 'rule') {
      const prev = rows.at(-1)?.style;
      const flip = rng.chance(0.5);
      style =
        prev !== undefined && run >= MAX_STYLE_RUN
          ? prev === FLANKER_SOLID
            ? FLANKER_OUTLINED
            : FLANKER_SOLID
          : flip
            ? FLANKER_OUTLINED
            : FLANKER_SOLID;
      run = style === prev ? run + 1 : 1;
    }
    // An outlined row's answer is its outer arrows: the middle one follows from them.
    const middle = style === FLANKER_OUTLINED ? flankerOuterDir(answer, congruent) : answer;
    const fixationMs = rng.int(FLANKER_FIXATION_MIN_MS, FLANKER_FIXATION_MAX_MS);
    rows.push({ middle, congruent, style, fixationMs });
  }
  return rows;
}

export type Phase = 'countdown' | 'fixation' | 'row' | 'over';

export interface RunState {
  mode: string;
  seed: number;
  rows: FlankerRow[];
  phase: Phase;
  /** When the phase began: the countdown, the fixation, or the row appearing. */
  phaseAt: number;
  /** The countdown's digit. */
  frame: number;
  /** When the clock started (the end of the countdown). */
  startAt: number;
  /** What the clock shows, whole seconds. */
  secondsLeft: number;
  /** The row being waited for or shown. */
  index: number;
  trials: FlankerTrial[];
}

export type RunAction =
  | { type: 'tick'; now: number }
  | { type: 'press'; dir: FlankerDir; now: number }
  | { type: 'stop' };

const CLOCK_SECONDS = FLANKER_CLOCK_MS / 1000;

export const initRun = (mode: string, seed: number, now: number): RunState => ({
  mode,
  seed,
  rows: flankerRows(seed, mode),
  phase: 'countdown',
  phaseAt: now,
  frame: 3,
  startAt: now + COUNTDOWN_MS,
  secondsLeft: CLOCK_SECONDS,
  index: 0,
  trials: [],
});

export const currentRow = (s: RunState): FlankerRow | null =>
  s.phase === 'row' ? (s.rows[s.index] ?? null) : null;

export const runScore = (s: RunState) => flankerScore(s.trials);

function record(s: RunState, trial: FlankerTrial, at: number): RunState {
  const index = s.index + 1;
  const trials = [...s.trials, trial];
  if (index >= s.rows.length) return { ...s, phase: 'over', phaseAt: at, trials };
  return { ...s, phase: 'fixation', phaseAt: at, index, trials };
}

function tick(s0: RunState, now: number): RunState {
  let s = s0;
  if (s.phase === 'countdown') {
    const digit = countdownDigit(now - s.phaseAt);
    if (digit !== null) return digit === s.frame ? s : { ...s, frame: digit };
    s = { ...s, phase: 'fixation', phaseAt: s.startAt, index: 0 };
  }
  const endAt = s.startAt + FLANKER_CLOCK_MS;
  // Catch up with every scheduled change up to `now`, in order.
  for (;;) {
    if (s.phase === 'over') return s;
    const row = s.rows[s.index];
    if (!row) return { ...s, phase: 'over' };
    const due = s.phase === 'fixation' ? s.phaseAt + row.fixationMs : s.phaseAt + FLANKER_WINDOW_MS;
    // The clock runs out first: a row on screen (or still to come) is not recorded.
    if (now >= endAt && endAt <= due) return { ...s, phase: 'over', phaseAt: endAt };
    if (now < due) break;
    if (s.phase === 'fixation') s = { ...s, phase: 'row', phaseAt: due };
    else
      s = record(
        s,
        { congruent: row.congruent, style: row.style, outcome: 'timeout', ms: FLANKER_WINDOW_MS },
        due,
      );
  }
  const secondsLeft = Math.max(0, Math.ceil((endAt - now) / 1000));
  if (secondsLeft !== s.secondsLeft) s = { ...s, secondsLeft };
  return s;
}

export function runReducer(s: RunState, a: RunAction): RunState {
  if (s.phase === 'over') return s;
  switch (a.type) {
    case 'tick':
      return tick(s, a.now);
    case 'press': {
      const at = tick(s, a.now);
      const row = currentRow(at);
      // During the countdown or the fixation, or too soon to have seen the row: ignored.
      if (!row) return at;
      const ms = Math.floor(a.now - at.phaseAt);
      if (ms < FLANKER_MIN_RESPONSE_MS) return at;
      return record(
        at,
        {
          congruent: row.congruent,
          style: row.style,
          outcome: a.dir === rowAnswer(row) ? 'right' : 'wrong',
          ms: Math.min(ms, FLANKER_WINDOW_MS - 1),
        },
        a.now,
      );
    }
    case 'stop':
      return { ...s, phase: 'over' };
  }
}

/** What the run reports: null when it was stopped before a row was answered or timed out. */
export const resultOf = (s: RunState): FlankerResult | null =>
  s.trials.length > 0 ? { trials: s.trials } : null;

// ---------------------------------------------------------------- the review

const mean = (xs: number[]) =>
  xs.length > 0 ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null;

export interface Tally {
  total: number;
  right: number;
  wrong: number;
  timeouts: number;
  /** Mean response time of the right answers, null without any. */
  meanMs: number | null;
}

function tally(trials: readonly FlankerTrial[]): Tally {
  const right = trials.filter((t) => t.outcome === 'right');
  return {
    total: trials.length,
    right: right.length,
    wrong: trials.filter((t) => t.outcome === 'wrong').length,
    timeouts: trials.filter((t) => t.outcome === 'timeout').length,
    meanMs: mean(right.map((t) => t.ms)),
  };
}

export const missed = (t: Tally) => t.wrong + t.timeouts;
/** Right answers as a whole percentage of the rows, null for none. */
export const accuracyPct = (t: Tally) =>
  t.total > 0 ? Math.round((100 * t.right) / t.total) : null;

export interface FlankerSummary {
  all: Tally;
  congruent: Tally;
  incongruent: Tally;
  /** Incongruent less congruent mean time on right answers, null without both. */
  interferenceMs: number | null;
  /** By style, solid then outlined (in `rule`). */
  styles: [Tally, Tally];
  /** Rows of `rule` whose style differs from the row before, and rows that repeat it. */
  afterChange: Tally;
  afterRepeat: Tally;
}

export function summarize(r: FlankerResult): FlankerSummary {
  const t = r.trials;
  const congruent = tally(t.filter((x) => x.congruent));
  const incongruent = tally(t.filter((x) => !x.congruent));
  return {
    all: tally(t),
    congruent,
    incongruent,
    interferenceMs:
      congruent.meanMs !== null && incongruent.meanMs !== null
        ? incongruent.meanMs - congruent.meanMs
        : null,
    styles: [
      tally(t.filter((x) => x.style === FLANKER_SOLID)),
      tally(t.filter((x) => x.style === FLANKER_OUTLINED)),
    ],
    afterChange: tally(t.filter((x, i) => i > 0 && x.style !== t[i - 1]?.style)),
    afterRepeat: tally(t.filter((x, i) => i > 0 && x.style === t[i - 1]?.style)),
  };
}

/** Interference above this is worth working on. */
export const LARGE_INTERFERENCE_MS = 90;

const rate = (t: Tally) => (t.total > 0 ? missed(t) / t.total : 0);

/** Advice that depends on how the run went, most useful first. */
export function advice(s: FlankerSummary, mode: string): string[] {
  const out: string[] = [];
  const misses = missed(s.all);
  if (s.interferenceMs !== null && s.interferenceMs >= LARGE_INTERFERENCE_MS)
    out.push(
      mode === 'rule'
        ? `The outer arrows slowed you by ${s.interferenceMs} ms when they disagreed. Narrow your attention before the row comes: on a solid row look only at the middle arrow, on an outlined row look at one end arrow, which always points the outer way.`
        : `The outer arrows slowed you by ${s.interferenceMs} ms when they disagreed. Narrow your attention to the centre: keep your eyes on the dot and read only the arrow that lands on it.`,
    );
  const inc = missed(s.incongruent);
  if (misses >= 2 && inc >= 2 * missed(s.congruent) && inc > missed(s.congruent))
    out.push(
      `${inc} of your ${misses} misses were on rows where the arrows disagreed: you answered the crowd. On those rows a little caution pays, since a miss costs a point.`,
    );
  if (
    mode === 'rule' &&
    missed(s.afterChange) >= 2 &&
    rate(s.afterChange) > rate(s.afterRepeat) + 0.1
  )
    out.push(
      `Most errors came just after the style changed (${missed(s.afterChange)} of ${s.afterChange.total} such rows missed). Read the style first, solid or outlined, and only then the arrow it points you to.`,
    );
  if (s.all.timeouts >= 2)
    out.push(
      `${s.all.timeouts} rows timed out. A timeout costs as much as a wrong answer, so answer inside the two seconds even when unsure.`,
    );
  if (out.length === 0)
    out.push(
      misses === 0
        ? 'No misses. The score now grows only with speed: more rows answered in the minute means more points.'
        : 'Your misses were spread out, with no one weakness. Keep your eyes on the centre and answer at a steady pace.',
    );
  return out;
}

export const TYPICAL =
  'For most people a row whose arrows disagree takes roughly a twentieth to a tenth of a second longer (50 to 100 ms) than one whose arrows agree.';
