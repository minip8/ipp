/** Placeholder: this game is not built yet. Its builder replaces this whole file. */
import { z } from 'zod';
import { defineMinigame } from './spec';

export const likelihood = defineMinigame<{ placeholder: true }>({
  id: 'likelihood',
  title: 'Likelihood ranking',
  blurb: 'Not built yet.',
  group: 'judgement',
  modes: [{ id: 'standard', label: 'Standard', hint: 'Not built yet.' }],
  result: z.object({ placeholder: z.literal(true) }),
  score: () => 0,
  scoreUnit: 'points',
  maxElapsedMs: () => 60_000,
});
