import { padMembers, pads, runs, user, verification } from '@ipp/db';
import { and, eq, inArray, ne, or } from '@ipp/db/orm';
import type { Ctx } from '../context';
import { deleteStrandedGuests, forgetPad } from '../pads/service';
import { dropUserSockets } from './sessions';

/**
 * Every table that names a user cascades from its row, but for messages in other people's rooms,
 * which stay without an author. What does not hang on the row is done here: the AI key in Redis, the
 * guests of the user's rooms, and what is live in memory.
 */
export async function deleteAccount(ctx: Ctx, userId: string): Promise<void> {
  // First, so that nothing is deleted when Redis is down; and again below, for one saved meanwhile.
  await ctx.aiKeys.delete(userId);
  const gone = await ctx.db.transaction(async (tx) => {
    // Holds back whatever would refer to the user, such as a new pad, until the row is gone.
    await tx.select({ id: user.id }).from(user).where(eq(user.id, userId)).for('update');
    const owned = (await tx.select({ id: pads.id }).from(pads).where(eq(pads.ownerId, userId))).map(
      (p) => p.id,
    );
    const guests = owned.length
      ? await tx
          .selectDistinct({ id: user.id })
          .from(padMembers)
          .innerJoin(user, eq(user.id, padMembers.userId))
          .where(and(inArray(padMembers.padId, owned), eq(user.isAnonymous, true)))
      : [];
    const unfinished = await tx
      .select({ id: runs.id, userId: runs.userId })
      .from(runs)
      .where(
        and(
          ne(runs.status, 'finished'),
          or(eq(runs.userId, userId), owned.length ? inArray(runs.padId, owned) : undefined),
        ),
      );
    await tx.delete(verification).where(eq(verification.value, userId));
    await tx.delete(user).where(eq(user.id, userId));
    await deleteStrandedGuests(
      tx,
      guests.map((g) => g.id),
    );
    return { owned, unfinished };
  });
  for (const padId of gone.owned) forgetPad(ctx, padId);
  dropUserSockets(ctx, userId);
  const { log } = ctx;
  await ctx.aiKeys
    .delete(userId)
    .catch((err) => log.error({ err: String(err), userId }, 'removing the AI key again failed'));
  await ctx.runs
    .forget(gone.unfinished)
    .catch((err) => log.warn({ err, userId }, 'releasing runs of a deleted account failed'));
  log.info({ userId, pads: gone.owned.length }, 'account deleted');
}
