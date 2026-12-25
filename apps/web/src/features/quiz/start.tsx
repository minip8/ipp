'use client';
import type { CreateAttemptRequest, NewAttemptRequest } from '@ipp/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { qk } from '@/lib/queries';
import { originOf, type QuizOrigin, quizHref } from './origin';

/**
 * Creates a quiz and opens it. Its origin is the page this is called on, unless one is given (a
 * quiz following from another keeps that one's).
 */
export function useOpenAttempt<R extends CreateAttemptRequest>(origin?: QuizOrigin | null) {
  const router = useRouter();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (req: R) => api.createAttempt(req),
    onSuccess: (a) => {
      qc.setQueryData(qk.attempt(a.id), a);
      qc.invalidateQueries({ queryKey: qk.attempts });
      const { pathname, search } = window.location;
      router.push(quizHref(a.id, origin === undefined ? originOf(pathname, search) : origin));
    },
  });
}

export const useStartAttempt = () => useOpenAttempt<NewAttemptRequest>();
