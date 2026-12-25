import type { RunDelivery } from '@ipp/contracts';
import { HttpError } from '../http/errors';

const OLDEST_MS = 366 * 86_400_000;

/**
 * The columns a run's delivery sets. A run kept in the browser can arrive after someone else has
 * signed in there, and must not become theirs.
 */
export function deliveredTo(userId: string, d: RunDelivery | undefined) {
  if (!d) return {};
  if (d.userId !== userId)
    throw new HttpError(403, 'other_account', 'This run belongs to another account');
  return {
    clientId: d.clientId,
    finishedAt: new Date(Date.now() - Math.min(d.finishedAgoMs, OLDEST_MS)),
  };
}
