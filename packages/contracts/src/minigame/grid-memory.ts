/** Placeholder: this game is not built yet. Its builder replaces this whole file. */
import { z } from 'zod';
import { defineMinigame } from './spec';

export const gridMemory = defineMinigame<{ placeholder: true }>({
  id: 'grid-memory',
  title: 'Grid memory',
  blurb: 'Not built yet.',
  group: 'memory',
  modes: [{ id: 'standard', label: 'Standard', hint: 'Not built yet.' }],
  result: z.object({ placeholder: z.literal(true) }),
  score: () => 0,
  scoreUnit: 'points',
  maxElapsedMs: () => 60_000,
});
