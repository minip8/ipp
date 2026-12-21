import {
  STOP_THE_NEEDLE_MIN_BEHIND,
  STOP_THE_NEEDLE_MIN_CLEAR,
  STOP_THE_NEEDLE_READY_MS,
  STOP_THE_NEEDLE_RESULT_MS,
  STOP_THE_NEEDLE_SPEED_GAP,
  type StopTheNeedleDial,
  type StopTheNeedleDialSpec,
  type StopTheNeedleOutcome,
  type StopTheNeedleResult,
  type StopTheNeedleRound,
  stopTheNeedleAngle,
  stopTheNeedleCredit,
  stopTheNeedleDialMs,
  stopTheNeedleLead,
  stopTheNeedleLevel,
  stopTheNeedleMod,
  stopTheNeedleOffset,
  stopTheNeedleOffsetMs,
  stopTheNeedleOutcome,
  stopTheNeedleRounds,
} from '@ipp/contracts';
import { COUNTDOWN_MS, countdownDigit } from '../shell/logic';
import { Rng, shuffled } from '../shell/rng';

export type NeedleDial = StopTheNeedleDialSpec;

export const MAX_DIR_RUN = 3;
export const MIN_APPROACH_MS = 600;

const key = (d: NeedleDial) => `${d.speed},${d.dir},${d.start},${d.zone},${d.width}`;

function roundSpeeds(range: readonly [number, number], n: number, rng: Rng): number[] {
  const slack = range[1] - range[0] - STOP_THE_NEEDLE_SPEED_GAP * (n - 1);
  const cuts = Array.from({ length: n }, () => rng.int(0, slack)).sort((a, b) => a - b);
  return shuffled(
    cuts.map((c, i) => range[0] + c + i * STOP_THE_NEEDLE_SPEED_GAP),
    rng,
  );
}

export function needleRounds(seed: number, mode: string): NeedleDial[][] {
  const rng = new Rng((seed ^ 0x5d1a_77e3) >>> 0);
  const seen = new Set<string>();
  const rounds: NeedleDial[][] = [];
  let lastDir: 1 | -1 | null = null;
  let dirRun = 0;
  for (let i = 0; i < stopTheNeedleRounds(mode); i++) {
    const level = stopTheNeedleLevel(mode, i);
    const speeds = roundSpeeds(level.speed, level.size, rng);
    const round: NeedleDial[] = [];
    while (round.length < level.size) {
      const speed = speeds[round.length] as number;
      let dir: 1 | -1 = rng.chance(0.5) ? 1 : -1;
      if (level.size === 1 && dir === lastDir && dirRun >= MAX_DIR_RUN) dir = dir === 1 ? -1 : 1;
      const width = rng.int(level.width[0], level.width[1]);
      const half = width / 2;
      const lo = Math.ceil(
        Math.max(STOP_THE_NEEDLE_MIN_CLEAR, (speed * MIN_APPROACH_MS) / 1000) + half,
      );
      const hi = Math.floor(360 - STOP_THE_NEEDLE_MIN_BEHIND - half);
      const lead = rng.int(lo, hi);
      const start = rng.int(0, 359);
      const d: NeedleDial = {
        speed,
        dir,
        start,
        zone: stopTheNeedleMod(start + dir * lead),
        width,
      };
      if (seen.has(key(d))) continue;
      seen.add(key(d));
      round.push(d);
      if (level.size === 1) {
        dirRun = dir === lastDir ? dirRun + 1 : 1;
        lastDir = dir;
      }
    }
    rounds.push(round);
  }
  return rounds;
}

export const centreMs = (d: NeedleDial) => (stopTheNeedleLead(d) / d.speed) * 1000;
export const zoneMs = (d: NeedleDial) => (d.width / d.speed) * 1000;

export type Phase = 'countdown' | 'ready' | 'sweep' | 'result' | 'over';

export type DialStop = { pressMs: number | null } | null;

export interface RunState {
  mode: string;
  seed: number;
  rounds: NeedleDial[][];
  phase: Phase;
  phaseAt: number;
  frame: number;
  index: number;
  stops: DialStop[];
  done: StopTheNeedleRound[];
}

type RunAction =
  | { type: 'tick'; now: number }
  | { type: 'press'; dial: number; now: number }
  | { type: 'stop' };

export const initRun = (mode: string, seed: number, now: number): RunState => ({
  mode,
  seed,
  rounds: needleRounds(seed, mode),
  phase: 'countdown',
  phaseAt: now,
  frame: 3,
  index: 0,
  stops: [],
  done: [],
});

export const currentDials = (s: RunState): NeedleDial[] => s.rounds[s.index] ?? [];

export function sweepAt(s: RunState): number | null {
  if (s.phase === 'ready') return s.phaseAt + STOP_THE_NEEDLE_READY_MS;
  if (s.phase === 'sweep') return s.phaseAt;
  if (s.phase === 'result') return s.phaseAt - roundEndOf(s);
  return null;
}

function roundEndOf(s: RunState): number {
  return Math.max(
    0,
    ...currentDials(s).map((d, k) => s.stops[k]?.pressMs ?? stopTheNeedleDialMs(d.speed, s.mode)),
  );
}

const withPress = (d: NeedleDial, pressMs: number | null): StopTheNeedleDial => ({ ...d, pressMs });

function startRound(s: RunState, index: number, at: number): RunState {
  if (index >= s.rounds.length) return { ...s, phase: 'over', phaseAt: at };
  const n = s.rounds[index]?.length ?? 0;
  return { ...s, phase: 'ready', phaseAt: at, index, stops: Array.from({ length: n }, () => null) };
}

function settle(s: RunState, t: number): RunState {
  const dials = currentDials(s);
  let stops = s.stops;
  dials.forEach((d, k) => {
    if (stops[k] === null && t >= stopTheNeedleDialMs(d.speed, s.mode)) {
      stops = stops === s.stops ? [...stops] : stops;
      stops[k] = { pressMs: null };
    }
  });
  const out = stops === s.stops ? s : { ...s, stops };
  if (!stops.every((x) => x !== null)) return out;
  const round = { dials: dials.map((d, k) => withPress(d, stops[k]?.pressMs ?? null)) };
  const endMs = Math.max(
    ...round.dials.map((d) => d.pressMs ?? stopTheNeedleDialMs(d.speed, s.mode)),
  );
  return { ...out, phase: 'result', phaseAt: s.phaseAt + endMs, done: [...s.done, round] };
}

function tick(s0: RunState, now: number): RunState {
  let s = s0;
  if (s.phase === 'countdown') {
    const digit = countdownDigit(now - s.phaseAt);
    if (digit !== null) return digit === s.frame ? s : { ...s, frame: digit };
    s = startRound(s, 0, s.phaseAt + COUNTDOWN_MS);
  }
  for (;;) {
    if (s.phase === 'ready') {
      const at = s.phaseAt + STOP_THE_NEEDLE_READY_MS;
      if (now < at) return s;
      s = { ...s, phase: 'sweep', phaseAt: at };
    } else if (s.phase === 'sweep') {
      const next = settle(s, now - s.phaseAt);
      if (next.phase === 'sweep') return next;
      s = next;
    } else if (s.phase === 'result') {
      const at = s.phaseAt + STOP_THE_NEEDLE_RESULT_MS;
      if (now < at) return s;
      s = startRound(s, s.index + 1, at);
    } else return s;
  }
}

export function runReducer(s: RunState, a: RunAction): RunState {
  if (s.phase === 'over') return s;
  switch (a.type) {
    case 'tick':
      return tick(s, a.now);
    case 'press': {
      const at = tick(s, a.now);
      if (at.phase !== 'sweep' || at.stops[a.dial] !== null) return at;
      const d = currentDials(at)[a.dial];
      if (!d) return at;
      const limit = stopTheNeedleDialMs(d.speed, at.mode);
      const pressMs = Math.min(Math.max(0, Math.round(a.now - at.phaseAt)), limit - 1);
      const stops = [...at.stops];
      stops[a.dial] = { pressMs };
      return settle({ ...at, stops }, pressMs);
    }
    case 'stop':
      return { ...s, phase: 'over' };
  }
}

export const resultOf = (s: RunState): StopTheNeedleResult | null =>
  s.done.length > 0 ? { rounds: s.done } : null;

export function runScore(s: RunState): number {
  let sum = 0;
  for (const r of s.done) for (const d of r.dials) sum += stopTheNeedleCredit(d, d.pressMs);
  if (s.phase === 'ready' || s.phase === 'sweep')
    currentDials(s).forEach((d, k) => {
      const stop = s.stops[k];
      if (stop) sum += stopTheNeedleCredit(d, stop.pressMs);
    });
  return sum;
}

export function needleAngle(d: NeedleDial, mode: string, ms: number, stop: DialStop): number {
  if (stop && stop.pressMs !== null) return stopTheNeedleAngle(d, stop.pressMs);
  const limit = stopTheNeedleDialMs(d.speed, mode);
  return stopTheNeedleAngle(d, Math.min(Math.max(0, ms), limit));
}

const TIMING_WINDOW_DEG = 60;

export interface StopReview {
  dial: StopTheNeedleDial;
  outcome: StopTheNeedleOutcome;
  credit: number;
  angle: number | null;
  offsetMs: number | null;
}

export function reviewDial(dial: StopTheNeedleDial): StopReview {
  const angle = dial.pressMs === null ? null : stopTheNeedleAngle(dial, dial.pressMs);
  const near = angle !== null && Math.abs(stopTheNeedleOffset(dial, angle)) <= TIMING_WINDOW_DEG;
  return {
    dial,
    outcome: stopTheNeedleOutcome(dial, dial.pressMs),
    credit: stopTheNeedleCredit(dial, dial.pressMs),
    angle,
    offsetMs: near && angle !== null ? stopTheNeedleOffsetMs(dial, angle) : null,
  };
}

const SPEED_BANDS = [
  { id: 'slow', label: 'Slow', note: 'a turn in 2.8 s or more', below: 130 },
  { id: 'medium', label: 'Medium', note: 'a turn in 1.8 to 2.8 s', below: 200 },
  { id: 'fast', label: 'Fast', note: 'a turn in under 1.8 s', below: Number.POSITIVE_INFINITY },
] as const;
export type SpeedBand = (typeof SPEED_BANDS)[number]['id'];
const bandOf = (speed: number): SpeedBand =>
  (SPEED_BANDS.find((b) => speed < b.below) ?? SPEED_BANDS[2]).id;

const mean = (xs: number[]) =>
  xs.length > 0 ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null;

export interface Tally {
  total: number;
  hits: number;
  outside: number;
  misses: number;
  biasMs: number | null;
  errorMs: number | null;
  meanCredit: number | null;
}

function tally(stops: readonly StopReview[]): Tally {
  const timed = stops.flatMap((s) => (s.offsetMs === null ? [] : [s.offsetMs]));
  return {
    total: stops.length,
    hits: stops.filter((s) => s.outcome === 'hit').length,
    outside: stops.filter((s) => s.outcome === 'outside').length,
    misses: stops.filter((s) => s.outcome === 'miss').length,
    biasMs: mean(timed),
    errorMs: mean(timed.map(Math.abs)),
    meanCredit: mean(stops.map((s) => s.credit)),
  };
}

export const hitPct = (t: Tally) => (t.total > 0 ? Math.round((100 * t.hits) / t.total) : null);

export interface NeedleSummary {
  rounds: StopReview[][];
  all: Tally;
  bands: { id: SpeedBand; label: string; note: string; tally: Tally }[];
  bySize: { size: number; tally: Tally }[];
}

export function summarize(r: StopTheNeedleResult): NeedleSummary {
  const rounds = r.rounds.map((round) => round.dials.map(reviewDial));
  const flat = rounds.flat();
  const sizes = [...new Set(r.rounds.map((x) => x.dials.length))].sort();
  return {
    rounds,
    all: tally(flat),
    bands: SPEED_BANDS.map((b) => ({
      id: b.id,
      label: b.label,
      note: b.note,
      tally: tally(flat.filter((s) => bandOf(s.dial.speed) === b.id)),
    })).filter((b) => b.tally.total > 0),
    bySize: sizes.map((size) => ({
      size,
      tally: tally(rounds.filter((x) => x.length === size).flat()),
    })),
  };
}

const BIAS_MS = 15;

export function timingWords(ms: number | null): string {
  if (ms === null) return '–';
  if (ms === 0) return 'on time';
  return `${Math.abs(ms)} ms ${ms < 0 ? 'early' : 'late'}`;
}

export function advice(s: NeedleSummary, mode: string): string[] {
  const out: string[] = [];
  const timed = s.rounds.flat().filter((x) => x.offsetMs !== null).length;
  const bias = s.all.biasMs;
  if (bias !== null && timed >= 3 && Math.abs(bias) >= BIAS_MS)
    out.push(
      bias > 0
        ? `You stopped ${bias} ms late on average. Seeing the needle in the zone and pressing takes a fifth of a second or more, so start the press as the needle reaches the zone's near edge, earlier still on fast dials.`
        : `You stopped ${-bias} ms early on average: you are anticipating a little too much. Let the needle come a touch further before you press.`,
    );
  const slow = s.bands.find((b) => b.id === 'slow')?.tally;
  const fast = s.bands.find((b) => b.id === 'fast')?.tally;
  const slowPct = slow ? hitPct(slow) : null;
  const fastPct = fast ? hitPct(fast) : null;
  if (slowPct !== null && fastPct !== null && slowPct - fastPct >= 25)
    out.push(
      `Fast dials cost you most (${fastPct}% in the zone against ${slowPct}% on slow ones). At speed there is no time to react: watch the needle's last pass, feel its rhythm, and time the press to its arrival.`,
    );
  if (s.all.misses > 0)
    out.push(
      mode === 'multi'
        ? `${s.all.misses} ${s.all.misses === 1 ? 'needle was' : 'needles were'} never stopped. With several dials, take them in the order they reach their zones, and let one pass go round again rather than lose another: each has three turns.`
        : `${s.all.misses} ${s.all.misses === 1 ? 'needle was' : 'needles were'} never stopped. A miss costs as much as a stop outside the zone, so a press at the second pass is always worth making.`,
    );
  if (s.all.outside >= 3)
    out.push(
      `${s.all.outside} stops were outside the zone, 25 lost each. When a pass has gone wrong, wait for the next one rather than pressing late.`,
    );
  if (out.length === 0)
    out.push(
      s.all.hits === s.all.total
        ? 'Every needle stopped in its zone. The points left are in the middle: aim for the centre line, where a stop is worth 100, not just the zone.'
        : 'No one weakness: your timing is even. Aim for the zone’s centre line rather than its edges, and the points follow.',
    );
  return out;
}

export const TYPICAL =
  'Most people need a fifth to a quarter of a second (200 to 250 ms) to react to something they see; stopping a moving needle well relies on timing its arrival instead.';
