/** Placeholder: this game is not built yet. Its builder replaces this whole file. */
import { z } from 'zod';
import { defineMinigame } from './spec';

export const targetNumber = defineMinigame<{ placeholder: true }>({
  id: 'target-number',
  title: 'Target number',
  blurb: 'Not built yet.',
  group: 'planning',
  modes: [{ id: 'standard', label: 'Standard', hint: 'Not built yet.' }],
  result: z.object({ placeholder: z.literal(true) }),
  score: () => 0,
  scoreUnit: 'points',
  maxElapsedMs: () => 60_000,
});
