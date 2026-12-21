import { z } from 'zod';
import { defineMinigame, MINIGAME_GRACE_MS } from './spec';

export const FLANKER_CLOCK_MS = 60_000;
export const FLANKER_WINDOW_MS = 2_000;
export const FLANKER_FIXATION_MIN_MS = 300;
export const FLANKER_FIXATION_MAX_MS = 600;
export const FLANKER_MIN_RESPONSE_MS = 100;
const FLANKER_MIN_TRIAL_MS = FLANKER_FIXATION_MIN_MS + FLANKER_MIN_RESPONSE_MS;
export const FLANKER_MAX_TRIALS = Math.floor(FLANKER_CLOCK_MS / FLANKER_MIN_TRIAL_MS);

export type FlankerDir = -1 | 1;

export const FLANKER_SOLID = 0;
export const FLANKER_OUTLINED = 1;

export const flankerOuterDir = (middle: FlankerDir, congruent: boolean): FlankerDir =>
  congruent ? middle : middle === 1 ? -1 : 1;

export const flankerAnswer = (middle: FlankerDir, congruent: boolean, style: number): FlankerDir =>
  style === FLANKER_OUTLINED ? flankerOuterDir(middle, congruent) : middle;

export const FlankerTrial = z.object({
  congruent: z.boolean(),
  style: z.union([z.literal(0), z.literal(1)]),
  outcome: z.enum(['right', 'wrong', 'timeout']),
  ms: z.int().min(FLANKER_MIN_RESPONSE_MS).max(FLANKER_WINDOW_MS),
});
export type FlankerTrial = z.infer<typeof FlankerTrial>;

export const FlankerResult = z.object({
  trials: z.array(FlankerTrial).min(1).max(FLANKER_MAX_TRIALS),
});
export type FlankerResult = z.infer<typeof FlankerResult>;

export const flankerScore = (trials: readonly FlankerTrial[]) =>
  trials.reduce((s, t) => s + (t.outcome === 'right' ? 1 : -1), 0);

export const flanker = defineMinigame<FlankerResult>({
  id: 'flanker',
  title: 'Arrows',
  blurb:
    'Five arrows flash up. Press the way the one that counts points while the rest pull the other way.',
  group: 'attention',
  modes: [
    {
      id: 'classic',
      label: 'Centre arrow',
      hint: 'Always answer the middle arrow; the outer four often point against it.',
    },
    {
      id: 'rule',
      label: 'Changing rule',
      hint: 'Solid arrows: answer the middle one. Outlined arrows: answer the outer ones.',
    },
  ],
  result: FlankerResult,
  check(result, mode, elapsedMs) {
    const problems: string[] = [];
    const { trials } = result;
    const budget = elapsedMs + MINIGAME_GRACE_MS;
    if (trials.length * FLANKER_MIN_TRIAL_MS > budget)
      problems.push(`${trials.length} rows cannot be answered in ${Math.round(elapsedMs)} ms`);
    const spent = trials.reduce((s, t) => s + t.ms + FLANKER_FIXATION_MIN_MS, 0);
    if (spent > budget) problems.push('the response times add up to more than the time played');
    trials.forEach((t, i) => {
      if (t.outcome === 'timeout' && t.ms !== FLANKER_WINDOW_MS)
        problems.push(`row ${i + 1} timed out before its window ended`);
      if (t.outcome !== 'timeout' && t.ms >= FLANKER_WINDOW_MS)
        problems.push(`row ${i + 1} was answered after its window ended`);
      if (mode !== 'rule' && t.style !== FLANKER_SOLID)
        problems.push(`row ${i + 1} has a style this mode does not use`);
    });
    return problems.slice(0, 3);
  },
  score: (result) => flankerScore(result.trials),
  scoreUnit: 'points',
  maxElapsedMs: () => 3_000 + FLANKER_CLOCK_MS,
});
