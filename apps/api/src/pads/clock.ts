import { timelineEvents } from '@ipp/db';
import { and, eq, sql } from '@ipp/db/orm';
import type { Ctx } from '../context';

/** How much longer than planned a pad's clock was made on the way. */
export async function addedMinutes({ db }: Pick<Ctx, 'db'>, padId: string): Promise<number> {
  const [row] = await db
    .select({
      n: sql<number>`coalesce(sum((${timelineEvents.event}->>'minutes')::int), 0)`.mapWith(Number),
    })
    .from(timelineEvents)
    .where(
      and(eq(timelineEvents.padId, padId), sql`${timelineEvents.event}->>'type' = 'extended'`),
    );
  return row?.n ?? 0;
}
