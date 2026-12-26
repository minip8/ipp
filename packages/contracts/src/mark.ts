import { z } from 'zod';
import { Slug } from './common';

/** What a user can star and keep a note on. */
export const MarkKind = z.enum(['problem', 'question']);
export type MarkKind = z.infer<typeof MarkKind>;

export const MARK_NOTE_MAX = 2000;

export const Mark = z.object({
  /** The problem's slug or the question's id. */
  id: Slug,
  starred: z.boolean(),
  /** Empty when there is none, and while it is hidden (`Marks.notesHidden`). */
  note: z.string(),
});
export type Mark = z.infer<typeof Mark>;

/** Only the caller's own, and only those with a star or a note. */
export const Marks = z.object({
  marks: z.array(Mark),
  /**
   * Whose notes can be neither read nor written, because the caller is being interviewed: these
   * problems, or every question (`true`).
   */
  notesHidden: z.union([z.boolean(), z.array(Slug)]),
});
export type Marks = z.infer<typeof Marks>;

export const UpdateMarkRequest = z
  .object({ starred: z.boolean().optional(), note: z.string().max(MARK_NOTE_MAX).optional() })
  .refine((r) => r.starred !== undefined || r.note !== undefined, { message: 'nothing to change' });
export type UpdateMarkRequest = z.infer<typeof UpdateMarkRequest>;
