import { randomBytes } from 'node:crypto';
import type { QuantRoundState } from '@ipp/contracts';
import { padMembers, pads, quantRounds } from '@ipp/db';
import type { Ctx } from '../context';
import { rateLimited } from '../http/errors';
import type { PadRow } from './service';

export type Tx = Parameters<Parameters<Ctx['db']['transaction']>[0]>[0];

export async function padCreateLimit(ctx: Ctx, userId: string): Promise<void> {
  const l = ctx.config.limits.padCreate;
  const wait = await ctx.limiter.hit([
    { key: `pads:u:${userId}:burst`, ...l.userBurst },
    { key: `pads:u:${userId}:day`, ...l.userDaily },
  ]);
  if (wait > 0) throw rateLimited(wait);
}

export const newShareToken = () => randomBytes(18).toString('base64url');

type NewPad = Omit<typeof pads.$inferInsert, 'shareToken'>;

export async function insertPad(tx: Tx, values: NewPad): Promise<PadRow> {
  const [pad] = await tx
    .insert(pads)
    .values({ ...values, shareToken: newShareToken() })
    .returning();
  if (!pad) throw new Error('pad insert failed');
  await tx.insert(padMembers).values({ padId: pad.id, userId: values.ownerId, role: 'owner' });
  return pad;
}

export async function insertQuantPad(
  tx: Tx,
  values: Omit<NewPad, 'format' | 'problemSlug' | 'language'>,
  state: QuantRoundState,
): Promise<PadRow> {
  const pad = await insertPad(tx, {
    ...values,
    format: 'quant',
    problemSlug: null,
    // Stored because the column is required; a quant pad has no language.
    language: 'python',
  });
  await tx.insert(quantRounds).values({ padId: pad.id, state, version: 0 });
  return pad;
}
