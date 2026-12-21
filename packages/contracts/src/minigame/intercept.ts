import { z } from 'zod';
import { defineMinigame, MINIGAME_GRACE_MS } from './spec';

const INTERCEPT_MODES = ['open', 'covered'] as const;
type InterceptMode = (typeof INTERCEPT_MODES)[number];

export const INTERCEPT_TRIALS = 18;
export const INTERCEPT_SPEEDS = ['slow', 'medium', 'fast'] as const;
export const INTERCEPT_PER_SPEED = INTERCEPT_TRIALS / INTERCEPT_SPEEDS.length;

export const INTERCEPT_SHOT_MIN_MS = 350;
export const INTERCEPT_SHOT_MAX_MS = 800;
/**
 * The ideal moment to fire, from the ball starting to move: never sooner than a second, so the
 * ball's speed can be judged first, and spread over nearly two seconds, so that the same count
 * from the start every time earns little.
 */
export const INTERCEPT_IDEAL_MIN_MS = 1_000;
export const INTERCEPT_IDEAL_MAX_MS = 2_800;
export const INTERCEPT_SIGHT_MIN_MS = 700;
export const INTERCEPT_COVERS = ['short', 'long'] as const;
export type InterceptCover = (typeof INTERCEPT_COVERS)[number];
export const INTERCEPT_COVER_LEAD_MS: Record<InterceptCover, readonly [number, number]> = {
  short: [200, 400],
  long: [550, 850],
};
const INTERCEPT_BALL_MAX_MS = INTERCEPT_IDEAL_MAX_MS + INTERCEPT_SHOT_MAX_MS;
const INTERCEPT_BALL_MIN_MS = INTERCEPT_IDEAL_MIN_MS + INTERCEPT_SHOT_MIN_MS;

export const INTERCEPT_READY_GAP_MS = 700;
export const INTERCEPT_FEEDBACK_MS = 1_200;

export const INTERCEPT_FULL_MS = 20;
export const INTERCEPT_ZERO_MS = 250;
const INTERCEPT_MAX_CREDIT = 100;

export const InterceptTrial = z.object({
  speed: z
    .int()
    .min(0)
    .max(INTERCEPT_SPEEDS.length - 1),
  ballMs: z.int().min(INTERCEPT_BALL_MIN_MS).max(INTERCEPT_BALL_MAX_MS),
  shotMs: z.int().min(INTERCEPT_SHOT_MIN_MS).max(INTERCEPT_SHOT_MAX_MS),
  hiddenMs: z.int().min(0).max(INTERCEPT_BALL_MAX_MS),
  /** When the player fired, from the ball starting to move; null when they never did. */
  fireMs: z.int().min(0).max(INTERCEPT_BALL_MAX_MS).nullable(),
});
export type InterceptTrial = z.infer<typeof InterceptTrial>;

export const InterceptResult = z.object({
  trials: z.array(InterceptTrial).min(1).max(INTERCEPT_TRIALS),
});
export type InterceptResult = z.infer<typeof InterceptResult>;

const interceptIdealMs = (t: Pick<InterceptTrial, 'ballMs' | 'shotMs'>) => t.ballMs - t.shotMs;

export const interceptErrorMs = (t: Pick<InterceptTrial, 'ballMs' | 'shotMs' | 'fireMs'>) =>
  t.fireMs === null ? null : t.fireMs + t.shotMs - t.ballMs;

export function interceptCredit(errorMs: number | null): number {
  if (errorMs === null) return 0;
  const off = Math.abs(errorMs);
  if (off <= INTERCEPT_FULL_MS) return INTERCEPT_MAX_CREDIT;
  if (off >= INTERCEPT_ZERO_MS) return 0;
  const x = (off - INTERCEPT_FULL_MS) / (INTERCEPT_ZERO_MS - INTERCEPT_FULL_MS);
  return Math.round(INTERCEPT_MAX_CREDIT * (1 - x) ** 2);
}

const interceptTrialCredit = (t: InterceptTrial) => interceptCredit(interceptErrorMs(t));

export const interceptScore = (trials: readonly InterceptTrial[]) =>
  trials.reduce((s, t) => s + interceptTrialCredit(t), 0);

export function interceptCoverOf(
  t: Pick<InterceptTrial, 'hiddenMs' | 'shotMs'>,
): InterceptCover | null {
  const lead = t.hiddenMs - t.shotMs;
  for (const c of INTERCEPT_COVERS) {
    const [lo, hi] = INTERCEPT_COVER_LEAD_MS[c];
    if (lead >= lo && lead <= hi) return c;
  }
  return null;
}

const interceptTrialMs = (t: InterceptTrial) =>
  t.shotMs + INTERCEPT_READY_GAP_MS + (t.fireMs === null ? t.ballMs : t.fireMs + t.shotMs);

const modeOf = (mode: string): InterceptMode => (mode === 'covered' ? 'covered' : 'open');

export const intercept = defineMinigame<InterceptResult>({
  id: 'intercept',
  title: 'Intercept',
  blurb:
    'Fire so your shot meets a moving ball at the crossing, judging its pace even once it goes out of sight.',
  group: 'attention',
  modes: [
    {
      id: 'open',
      label: 'In sight',
      hint: 'The ball stays in view all the way to the crossing.',
    },
    {
      id: 'covered',
      label: 'Behind cover',
      hint: 'The ball goes behind a cover before the crossing: keep its pace in your head.',
    },
  ],
  result: InterceptResult,
  check(result, mode, elapsedMs) {
    const problems: string[] = [];
    const m = modeOf(mode);
    const perSpeed = [0, 0, 0];
    const perCover = { short: 0, long: 0 };
    result.trials.forEach((t, i) => {
      const at = `ball ${i + 1}`;
      perSpeed[t.speed] = (perSpeed[t.speed] ?? 0) + 1;
      const ideal = interceptIdealMs(t);
      if (ideal < INTERCEPT_IDEAL_MIN_MS || ideal > INTERCEPT_IDEAL_MAX_MS)
        problems.push(`${at} has its moment to fire at ${ideal} ms, outside this mode's range`);
      if (t.fireMs !== null && t.fireMs >= t.ballMs)
        problems.push(`${at} was fired after the ball reached the crossing`);
      if (m === 'open') {
        if (t.hiddenMs !== 0) problems.push(`${at} is hidden, which this mode never does`);
        return;
      }
      const cover = interceptCoverOf(t);
      const sight = t.ballMs - t.hiddenMs;
      if (!cover) problems.push(`${at} has a cover this mode does not use`);
      else perCover[cover]++;
      if (sight < INTERCEPT_SIGHT_MIN_MS) problems.push(`${at} is in sight for only ${sight} ms`);
    });
    if (perSpeed.some((n) => n > INTERCEPT_PER_SPEED))
      problems.push(`more than ${INTERCEPT_PER_SPEED} balls of one speed`);
    if (
      m === 'covered' &&
      (perCover.short > INTERCEPT_TRIALS / 2 || perCover.long > INTERCEPT_TRIALS / 2)
    )
      problems.push(`more than ${INTERCEPT_TRIALS / 2} balls of one cover`);
    const spent =
      result.trials.reduce((s, t) => s + interceptTrialMs(t), 0) +
      (result.trials.length - 1) * INTERCEPT_FEEDBACK_MS;
    if (spent > elapsedMs + MINIGAME_GRACE_MS)
      problems.push(
        `${result.trials.length} balls cannot be played in ${Math.round(elapsedMs)} ms`,
      );
    return problems.slice(0, 3);
  },
  score: (result) => interceptScore(result.trials),
  scoreUnit: 'points',
  maxElapsedMs: () =>
    3_000 +
    INTERCEPT_TRIALS *
      (INTERCEPT_SHOT_MAX_MS +
        INTERCEPT_READY_GAP_MS +
        INTERCEPT_BALL_MAX_MS +
        INTERCEPT_SHOT_MAX_MS +
        INTERCEPT_FEEDBACK_MS),
});
