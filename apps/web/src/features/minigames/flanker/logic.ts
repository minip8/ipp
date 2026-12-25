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
import { COUNTDOWN_MS, countdownDigit, PRACTICE_ITEMS } from '../shell/logic';
import { Rng, shuffled } from '../shell/rng';

export const MAX_STYLE_RUN = 3;
const ROW_COUNT = FLANKER_MAX_TRIALS + 1;

export interface FlankerRow {
  middle: FlankerDir;
  congruent: boolean;
  style: 0 | 1;
  fixationMs: number;
}

export const rowAnswer = (r: Pick<FlankerRow, 'middle' | 'congruent' | 'style'>) =>
  flankerAnswer(r.middle, r.congruent, r.style);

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
    const middle = style === FLANKER_OUTLINED ? flankerOuterDir(answer, congruent) : answer;
    const fixationMs = rng.int(FLANKER_FIXATION_MIN_MS, FLANKER_FIXATION_MAX_MS);
    rows.push({ middle, congruent, style, fixationMs });
  }
  return rows;
}

/** Rows whose arrows disagree, where the rule decides, in both styles when both are played. */
export function practiceRows(seed: number, mode: string): FlankerRow[] {
  const all = flankerRows(seed, mode).filter((r) => !r.congruent);
  if (mode !== 'rule') return all.slice(0, PRACTICE_ITEMS);
  const of = (style: 0 | 1) => all.filter((r) => r.style === style);
  const [solid, outlined] = [of(FLANKER_SOLID), of(FLANKER_OUTLINED)];
  return [solid[0], outlined[0], solid[1]].filter((r) => r !== undefined);
}

export type Phase = 'countdown' | 'fixation' | 'row' | 'over';

export interface RunState {
  mode: string;
  seed: number;
  rows: FlankerRow[];
  phase: Phase;
  phaseAt: number;
  frame: number;
  startAt: number;
  secondsLeft: number;
  index: number;
  /** The row whose drawing has been reported. */
  drawn: number | null;
  trials: FlankerTrial[];
}

type RunAction =
  | { type: 'tick'; now: number }
  /** The first frame with row `index` on it, from which its response is timed. */
  | { type: 'drawn'; index: number; now: number }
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
  drawn: null,
  trials: [],
});

export const currentRow = (s: RunState): FlankerRow | null =>
  s.phase === 'row' ? (s.rows[s.index] ?? null) : null;

export const runScore = (s: RunState) => flankerScore(s.trials);

export function nextEventAt(s: RunState): number | null {
  if (s.phase === 'over') return null;
  if (s.phase === 'countdown') return s.startAt;
  const row = s.rows[s.index];
  if (!row) return null;
  const due = s.phaseAt + (s.phase === 'fixation' ? row.fixationMs : FLANKER_WINDOW_MS);
  return Math.min(due, s.startAt + FLANKER_CLOCK_MS);
}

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
  for (;;) {
    if (s.phase === 'over') return s;
    const row = s.rows[s.index];
    if (!row) return { ...s, phase: 'over' };
    const due = s.phase === 'fixation' ? s.phaseAt + row.fixationMs : s.phaseAt + FLANKER_WINDOW_MS;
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
    case 'drawn':
      if (s.phase !== 'row' || s.index !== a.index || s.drawn === a.index) return s;
      return { ...s, drawn: a.index, phaseAt: Math.max(s.phaseAt, a.now) };
    case 'press': {
      const at = tick(s, a.now);
      const row = currentRow(at);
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

export const resultOf = (s: RunState): FlankerResult | null =>
  s.trials.length > 0 ? { trials: s.trials } : null;

const mean = (xs: number[]) =>
  xs.length > 0 ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null;

export interface Tally {
  total: number;
  right: number;
  wrong: number;
  timeouts: number;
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

const missed = (t: Tally) => t.wrong + t.timeouts;
export const accuracyPct = (t: Tally) =>
  t.total > 0 ? Math.round((100 * t.right) / t.total) : null;

interface FlankerSummary {
  all: Tally;
  congruent: Tally;
  incongruent: Tally;
  interferenceMs: number | null;
  styles: [Tally, Tally];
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

const LARGE_INTERFERENCE_MS = 90;

const rate = (t: Tally) => (t.total > 0 ? missed(t) / t.total : 0);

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
