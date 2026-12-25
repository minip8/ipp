'use client';
import type { DrillHistory } from '@ipp/contracts';
import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { forgetAttemptDrafts, forgetDraftsOf } from '@/features/quiz/drafts';
import { api } from '@/lib/api';
import { qk, useKnownMe } from '@/lib/queries';
import {
  alreadyGone,
  NO_HISTORY,
  type QuizHistoryPages,
  withoutAttempt,
  withoutRun,
} from './logic';

function refreshQuiz(qc: QueryClient, except?: string) {
  return qc.invalidateQueries({
    queryKey: ['quiz'],
    predicate: (q) => !(except && q.queryKey[1] === 'attempt' && q.queryKey[2] === except),
  });
}

export function useDeleteAttempt() {
  const qc = useQueryClient();
  return {
    remove: async (id: string) => {
      try {
        await api.deleteAttempt(id);
      } catch (e) {
        if (!alreadyGone(e)) throw e;
      }
      forgetAttemptDrafts(id);
      qc.setQueriesData<QuizHistoryPages>({ queryKey: qk.attempts }, (old) =>
        withoutAttempt(old, id),
      );
      void refreshQuiz(qc, id);
    },
  };
}

export function useClearQuizHistory() {
  const qc = useQueryClient();
  const me = useKnownMe();
  return async () => {
    await api.clearQuizHistory();
    if (me) forgetDraftsOf(me.id);
    qc.setQueriesData<QuizHistoryPages>({ queryKey: qk.attempts }, NO_HISTORY);
    qc.removeQueries({ queryKey: ['quiz', 'attempt'] });
    qc.removeQueries({ queryKey: ['quiz', 'question'] });
    void refreshQuiz(qc);
  };
}

export function useDeleteDrillRun() {
  const qc = useQueryClient();
  return async (id: string) => {
    try {
      qc.setQueryData<DrillHistory>(qk.drillRuns, await api.deleteDrillRun(id));
    } catch (e) {
      if (!alreadyGone(e)) throw e;
      qc.setQueryData<DrillHistory>(qk.drillRuns, (old) => withoutRun(old, id));
      void qc.invalidateQueries({ queryKey: qk.drillRuns });
    }
  };
}

export function useClearDrillHistory() {
  const qc = useQueryClient();
  return async () => {
    qc.setQueryData<DrillHistory>(qk.drillRuns, await api.clearDrillHistory());
  };
}
