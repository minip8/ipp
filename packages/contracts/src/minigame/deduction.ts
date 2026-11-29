/** Placeholder: this game is not built yet. Its builder replaces this whole file. */
import { z } from 'zod';
import { defineMinigame } from './spec';

export const deduction = defineMinigame<{ placeholder: true }>({
  id: 'deduction',
  title: 'Hidden figure',
  blurb: 'Not built yet.',
  group: 'planning',
  modes: [{ id: 'standard', label: 'Standard', hint: 'Not built yet.' }],
  result: z.object({ placeholder: z.literal(true) }),
  score: () => 0,
  scoreUnit: 'points',
  maxElapsedMs: () => 60_000,
});
