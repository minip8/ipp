/**
 * What this browser remembers of a saved AI key once the server has deleted it: whose key it was and
 * when it was saved. Never any part of the key.
 */
import { AiProvider } from '@ipp/contracts';
import { z } from 'zod';
import { storage } from './storage';

const KeyNote = z.object({ provider: AiProvider, savedAt: z.number() });
type KeyNote = z.infer<typeof KeyNote>;

const keyOf = (userId: string) => `ipp:ai-key:${userId}`;

export const saveKeyNote = (userId: string, provider: AiProvider) =>
  storage.set(keyOf(userId), { provider, savedAt: Date.now() } satisfies KeyNote);
export const clearKeyNote = (userId: string) => storage.remove(keyOf(userId));

export function loadKeyNote(userId: string): KeyNote | null {
  const note = KeyNote.safeParse(storage.get<unknown>(keyOf(userId), null));
  return note.success ? note.data : null;
}

/** Sooner than its time to live a missing key was removed, on another device, and did not expire. */
export function expiredProvider(
  note: KeyNote | null,
  ttlHours: number,
  now = Date.now(),
): AiProvider | null {
  return note && now - note.savedAt >= ttlHours * 3_600_000 ? note.provider : null;
}
