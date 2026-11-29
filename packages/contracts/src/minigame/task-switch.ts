/** Placeholder: this game is not built yet. Its builder replaces this whole file. */
import { z } from 'zod';
import { defineMinigame } from './spec';

export const taskSwitch = defineMinigame<{ placeholder: true }>({
  id: 'task-switch',
  title: 'Task switching',
  blurb: 'Not built yet.',
  group: 'attention',
  modes: [{ id: 'standard', label: 'Standard', hint: 'Not built yet.' }],
  result: z.object({ placeholder: z.literal(true) }),
  score: () => 0,
  scoreUnit: 'points',
  maxElapsedMs: () => 60_000,
});
