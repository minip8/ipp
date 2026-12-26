'use client';
import type { HistoryFilters, MarkKind, Track } from '@ipp/contracts';
import {
  queryOptions,
  type UseMutationResult,
  type UseQueryResult,
  useQuery,
} from '@tanstack/react-query';
import { ApiRequestError, api } from './api';
import { rememberSession } from './early';
import type { Me } from './schemas';
import { sessionEnded, sessionRestored } from './session';

export const qk = {
  me: ['me'] as const,
  config: ['config'] as const,
  account: ['account'] as const,
  aiKey: ['ai-key'] as const,
  aiModels: ['ai-models'] as const,
  aiUsage: ['ai-usage'] as const,
  problems: (f: object) => ['problems', f] as const,
  problem: (slug: string) => ['problem', slug] as const,
  marks: (kind: MarkKind) => ['marks', kind] as const,
  progress: ['progress', 'all'] as const,
  problemProgress: ['progress', 'problems'] as const,
  localRuns: (slug: string) => ['local-runs', slug] as const,
  localRunDays: ['local-run-days'] as const,
  localRun: (id: string) => ['local-run', id] as const,
  editors: ['editors'] as const,
  editorConnect: (code: string) => ['editor-connect', code] as const,
  pads: ['pads'] as const,
  padsOnProblem: (slug: string) => ['pads', 'problem', slug] as const,
  pad: (id: string) => ['pad', id] as const,
  /** Matches the two below, to refetch or change them together. */
  interviews: ['interviews'] as const,
  interviewOverview: (track: Track) => ['interviews', 'overview', track] as const,
  interviewHistory: (track: Track, filters: HistoryFilters) =>
    ['interviews', 'history', track, filters] as const,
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
  quizHistory: (q: object) => ['quiz', 'attempts', q] as const,
  attempt: (id: string) => ['quiz', 'attempt', id] as const,
  quizSearch: (q: object) => ['quiz', 'search', q] as const,
  quizBank: (topic: string) => ['quiz', 'bank', topic] as const,
  quizBankQuestion: (id: string) => ['quiz', 'question', id] as const,
  assessments: ['assessments'] as const,
  assessment: (id: string) => ['assessments', id] as const,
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

const meQuery = queryOptions({
  queryKey: qk.me,
  queryFn: async ({ client }) => {
    const before = client.getQueryData<Me | null>(qk.me);
    try {
      const { user } = await api.me();
      // Someone else signed in from another tab: all this one shows is the first person's.
      if (before && before.id !== user.id) window.location.reload();
      sessionRestored();
      rememberSession(user.guest ? 'guest' : 'account');
      return user;
    } catch (e) {
      if (!(e instanceof ApiRequestError && e.isUnauthorized)) throw e;
      rememberSession(null);
      if (!before) return null;
      // Answering null would take down the page, and what is typed in it.
      sessionEnded();
      return before;
    }
  },
  staleTime: 5 * 60_000,
  // Signing out, or in again, happens in other tabs.
  refetchOnWindowFocus: 'always',
});

export const useMe = () => useQuery(meQuery);

/**
 * The user if a page here has asked, without asking. It needs the whole definition: an observer
 * without the query function would break a retry that is under way.
 */
export const useKnownMe = () => useQuery({ ...meQuery, enabled: false }).data;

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
