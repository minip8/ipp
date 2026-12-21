import { Track } from '@ipp/contracts';
import { z } from 'zod';

export const MeResponse = z.object({
  user: z.object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    image: z.string().nullable().optional(),
    guest: z.boolean().default(false),
    track: Track.nullable().default(null),
  }),
});
export type Me = z.infer<typeof MeResponse>['user'];

export const ConfigResponse = z.object({
  githubAuth: z.boolean(),
  googleAuth: z.boolean(),
  ai: z.object({
    requiresUserKey: z.literal(true),
    model: z.string(),
    keyTtlHours: z.int(),
  }),
});

export const JoinResponse = z.object({ padId: z.string() });

export const RecordedResponse = z.object({ recorded: z.literal(true) });
