/**
 * Answers typed or chosen but not sent yet, and an exam's marked questions, kept in this browser
 * so that a reload, a closed tab or a sign-in does not lose them. Only what the user entered,
 * never what the server said about it.
 */
import type { PublicQuizQuestion, QuizResponse } from '@ipp/contracts';
import { storage } from '@/lib/storage';
import { answerForm, type Draft, isEmptyDraft, parseDraft, toResponse } from './logic';

const PREFIX = 'ipp.quiz.draft.';
const KEEP_MS = 30 * 24 * 3_600_000;

/**
 * `base` is the recorded answer the draft was going to replace. One recorded since, on another
 * device say, is newer than the draft, which must not come back over it.
 */
type Kept = { draft: Draft; base: string | null; at: number };

const attemptScope = (attemptId: string) => `attempt.${attemptId}.`;
const BANK = 'bank.';

function forget(match: (key: string) => boolean) {
  for (const key of storage.keys(PREFIX)) if (match(key)) storage.remove(key);
}

/** Every user's: whoever signs out leaves nothing behind for the next person at this computer. */
export const forgetAllDrafts = () => forget(() => true);
export const forgetDraftsOf = (userId: string) =>
  forget((key) => key.startsWith(`${PREFIX}${userId}.`));
export const forgetAttemptDrafts = (attemptId: string) =>
  forget((key) => key.includes(`.${attemptScope(attemptId)}`));

export interface DraftStore {
  /** The draft kept for `q`, if `recorded` is still the answer it was going to replace. */
  load(q: PublicQuizQuestion, recorded: QuizResponse | null | undefined): Draft | null;
  save(q: PublicQuizQuestion, draft: Draft, recorded: QuizResponse | null | undefined): void;
  /** `response` was recorded; a draft changed while it was being sent is still unsent. */
  sent(q: PublicQuizQuestion, response: QuizResponse): void;
  drop(questionId: string): void;
}

const NOWHERE: DraftStore = { load: () => null, save() {}, sent() {}, drop() {} };

function draftStore(userId: string | undefined, scope: string): DraftStore {
  if (!userId) return NOWHERE;
  const keyOf = (questionId: string) => `${PREFIX}${userId}.${scope}${questionId}`;
  const read = (key: string) => {
    const kept = storage.get<Partial<Kept> | null>(key, null);
    return kept && typeof kept.at === 'number' && Date.now() - kept.at < KEEP_MS ? kept : null;
  };
  forget((key) => key.startsWith(keyOf('')) && !read(key));
  const drop = (questionId: string) => storage.remove(keyOf(questionId));
  const save: DraftStore['save'] = (q, draft, recorded) => {
    const base = answerForm(q, recorded);
    if (isEmptyDraft(q, draft) || JSON.stringify(toResponse(draft)) === base) return drop(q.id);
    storage.set(keyOf(q.id), { draft, base, at: Date.now() } satisfies Kept);
  };
  return {
    load(q, recorded) {
      const kept = read(keyOf(q.id));
      return kept && kept.base === answerForm(q, recorded) ? parseDraft(q, kept.draft) : null;
    },
    save,
    sent(q, response) {
      const draft = parseDraft(q, read(keyOf(q.id))?.draft);
      if (draft) save(q, draft, response);
    },
    drop,
  };
}

/** Not a question's id, and under the attempt's drafts so that it is forgotten with them. */
const MARKS = ':marks';

/** The questions of an exam its user means to come back to. */
export function attemptMarks(userId: string | undefined, attemptId: string) {
  const key = `${PREFIX}${userId}.${attemptScope(attemptId)}${MARKS}`;
  return {
    load(): string[] {
      const kept = userId ? storage.get<{ ids?: unknown } | null>(key, null) : null;
      return Array.isArray(kept?.ids) ? kept.ids.filter((id) => typeof id === 'string') : [];
    },
    save(ids: readonly string[]) {
      if (!userId) return;
      if (ids.length) storage.set(key, { ids, at: Date.now() });
      else storage.remove(key);
    },
  };
}

export const attemptDrafts = (userId: string | undefined, attemptId: string) =>
  draftStore(userId, attemptScope(attemptId));
export const bankDrafts = (userId: string | undefined) => draftStore(userId, BANK);
