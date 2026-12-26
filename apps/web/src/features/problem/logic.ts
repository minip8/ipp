import { isSolo, type PadDetail, type PadSummary } from '@ipp/contracts';
import { assessmentHref, libraryHref, problemHref } from '@/lib/track';

export const soloDetail = (d: Pick<PadDetail, 'pad' | 'messages'>) =>
  isSolo(
    d.pad,
    d.messages.some((m) => m.role === 'interviewer'),
  );

/** Where a solo pad leads back to. */
export function soloHome({
  pad,
  assessment,
}: {
  pad: Pick<PadDetail['pad'], 'problemSlug'>;
  assessment: PadDetail['assessment'];
}): { href: string; label: string } {
  if (assessment) return { href: assessmentHref(assessment.id), label: 'Back to the assessment' };
  return {
    href: pad.problemSlug ? problemHref(pad.problemSlug) : libraryHref(),
    label: 'Back to the problem',
  };
}

/** The caller's pads on a problem, in the order given (the API's: newest first). */
export const attemptsOn = (pads: readonly PadSummary[], slug: string) =>
  pads.filter((p) => p.problemSlug === slug);

/** The solo attempt to pick up again. Someone else's pad the caller joined is not theirs to resume. */
export const resumable = (attempts: readonly PadSummary[]): PadSummary | null =>
  attempts.find((p) => p.solo && p.status === 'active' && p.role === 'owner') ?? null;

export function attemptLabel(p: Pick<PadSummary, 'solo' | 'kind' | 'role' | 'observer'>): string {
  if (p.solo) return 'On your own';
  if (p.kind === 'room' && p.observer) return 'Watched interview';
  if (p.kind === 'room') return p.role === 'owner' ? 'Hosted interview' : 'Interview as candidate';
  return 'Interview';
}
