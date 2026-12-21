import { InterviewerSettings, Language } from '@ipp/contracts';
import { z } from 'zod';
import { storage } from './storage';

export const StartPrefs = z.object({
  language: Language.catch('cpp'),
  durationMin: z.int().min(5).max(180).nullable().catch(45),
  interviewer: InterviewerSettings.catch({
    enabled: true,
    style: 'neutral',
    proactivity: 'normal',
    voice: false,
  }),
});
export type StartPrefs = z.infer<typeof StartPrefs>;

const KEY = 'ipp:start-prefs';
export const loadStartPrefs = (): StartPrefs =>
  StartPrefs.parse(storage.get<unknown>(KEY, {}) ?? {});
export const saveStartPrefs = (p: StartPrefs) => storage.set(KEY, p);
