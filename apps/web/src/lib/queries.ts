'use client';
import { type UseMutationResult, type UseQueryResult, useQuery } from '@tanstack/react-query';
import { ApiRequestError, api } from './api';

export const qk = {
  me: ['me'] as const,
  config: ['config'] as const,
  aiKey: ['ai-key'] as const,
  aiModels: ['ai-models'] as const,
  aiUsage: ['ai-usage'] as const,
  problems: (f: object) => ['problems', f] as const,
  problem: (slug: string) => ['problem', slug] as const,
  problemProgress: ['progress', 'problems'] as const,
  localRuns: (slug: string) => ['local-runs', slug] as const,
  localRun: (id: string) => ['local-run', id] as const,
  editors: ['editors'] as const,
  editorConnect: (code: string) => ['editor-connect', code] as const,
  pads: ['pads'] as const,
  pad: (id: string) => ['pad', id] as const,
  interviews: ['interviews'] as const,
  interview: (id: string) => ['interview', id] as const,
  interviewTemplates: ['interview-templates'] as const,
  hostView: (id: string) => ['pad', id, 'host'] as const,
  hostBank: (id: string, q: object) => ['pad', id, 'host', 'bank', q] as const,
  invite: (token: string) => ['invite', token] as const,
  report: (id: string) => ['report', id] as const,
  playback: (id: string) => ['playback', id] as const,
  quizTopics: ['quiz', 'topics'] as const,
  quizRoadmap: ['quiz', 'roadmap'] as const,
  attempts: ['quiz', 'attempts'] as const,
  attempt: (id: string) => ['quiz', 'attempt', id] as const,
  quizBank: (topic: string) => ['quiz', 'bank', topic] as const,
  quizBankQuestion: (id: string) => ['quiz', 'question', id] as const,
  drillRuns: ['drill', 'runs'] as const,
  minigames: ['minigames'] as const,
  minigameRuns: (game: string) => ['minigames', 'runs', game] as const,
};

/** The server's answer is that this may not be read (any more), so older data must not stay up. */
const REFUSED = new Set([403, 404, 409, 410]);

/**
 * Whether a page must show the error in place of its content. Use this, never `isError`: that is
 * also true when only a background refetch failed (a deploy, a network blip), and swapping the
 * page out then loses whatever the user had typed in it.
 */
export function hasNothingToShow<Q extends Pick<UseQueryResult, 'isError' | 'data' | 'error'>>(
  query: Q,
): query is Q & { isLoadingError: true } {
  if (!query.isError) return false;
  if (query.data === undefined) return true;
  return query.error instanceof ApiRequestError && REFUSED.has(query.error.status);
}

/**
 * Whether to lock a button that creates something and then opens its page. `isPending` alone is
 * not enough: it ends when the server answers, and a click while the page is still loading would
 * create a second one.
 */
export const isOpening = (m: Pick<UseMutationResult, 'isPending' | 'isSuccess'>) =>
  m.isPending || m.isSuccess;

export function useMe() {
  return useQuery({
    queryKey: qk.me,
    queryFn: async () => {
      try {
        return (await api.me()).user;
      } catch (e) {
        if (e instanceof ApiRequestError && e.isUnauthorized) return null;
        throw e;
      }
    },
    staleTime: 5 * 60_000,
  });
}

export function useConfig() {
  return useQuery({ queryKey: qk.config, queryFn: api.config, staleTime: 10 * 60_000 });
}

export function useProblemProgress(enabled = true) {
  return useQuery({
    queryKey: qk.problemProgress,
    queryFn: api.problemProgress,
    retry: false,
    enabled,
  });
}

export function useAiKey(enabled = true) {
  return useQuery({ queryKey: qk.aiKey, queryFn: api.aiKey, staleTime: 60_000, enabled });
}

export function useAiModels(enabled = true) {
  return useQuery({
    queryKey: qk.aiModels,
    queryFn: api.aiModels,
    staleTime: 5 * 60_000,
    retry: 1,
    enabled,
  });
}
