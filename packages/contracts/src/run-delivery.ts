import { z } from 'zod';

/**
 * Sent with a finished game or drill run by a client that keeps the run until it is stored, and so
 * may send it twice, late, or after someone else has signed in. Clients before it send none.
 */
export const RunDelivery = z.object({
  /** Made by the client, once per run: a user's run is stored at most once under it. */
  clientId: z.uuid(),
  /** Whose run it is. Anyone else's session is refused. */
  userId: z.string().min(1).max(200),
  /** Since the run ended, by the client's own clock, which need not agree with the server's. */
  finishedAgoMs: z.int().min(0),
});
export type RunDelivery = z.infer<typeof RunDelivery>;
