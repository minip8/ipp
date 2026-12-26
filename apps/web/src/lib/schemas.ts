import { QuizAttempt, Track } from '@ipp/contracts';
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
  passwordReset: z.boolean().default(false),
  ai: z.object({
    requiresUserKey: z.literal(true),
    model: z.string(),
    keyTtlHours: z.int(),
  }),
});

export const JoinResponse = z.object({ padId: z.string() });

export const OkResponse = z.object({ ok: z.literal(true) });

/**
 * With `endsAt`, the end of a timed exam by this browser's clock: `timeLeftMs` holds only for the
 * moment it arrives, and an attempt is shown from the cache long after.
 */
export const TimedQuizAttempt = QuizAttempt.transform((a) => ({
  ...a,
  endsAt: a.timeLeftMs === null ? null : Date.now() + a.timeLeftMs,
}));
export type TimedQuizAttempt = z.infer<typeof TimedQuizAttempt>;

export const RecordedResponse = z.object({ recorded: z.literal(true) });
