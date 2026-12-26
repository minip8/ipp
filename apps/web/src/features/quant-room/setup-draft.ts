/**
 * A quant room being set up: the questions lined up and the clock, kept in sessionStorage until the
 * room exists, so that a look at another page or a refresh does not lose them.
 */
import { type HostRoundView, QUANT_QUEUE_MAX, Slug } from '@ipp/contracts';
import { z } from 'zod';

const SetupDraft = z.object({
  ids: z.array(Slug).max(QUANT_QUEUE_MAX),
  durationMin: z.number().nullable(),
});
export type SetupDraft = z.infer<typeof SetupDraft>;

const KEY = 'ipp-quant-room-setup';

export function loadSetup(): SetupDraft | null {
  try {
    return SetupDraft.parse(JSON.parse(window.sessionStorage.getItem(KEY) ?? 'null'));
  } catch {
    return null;
  }
}

export function storeSetup(draft: SetupDraft): void {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(draft));
  } catch {}
}

export function forgetSetup(): void {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {}
}

/** What an interview asked of the bank, then what it still had lined up. */
export const questionsOf = (round: Pick<HostRoundView, 'questions' | 'queue'>): string[] =>
  [
    ...new Set([...round.questions.filter((q) => !q.own), ...round.queue].map((q) => q.questionId)),
  ].slice(0, QUANT_QUEUE_MAX);
