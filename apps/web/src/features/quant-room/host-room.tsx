'use client';
/**
 * The host's side of a quant room, shared by the desk, the bank and the second opinion: the
 * host's view of the round (`GET …/host`, refetched when `round.updated` says the round moved on)
 * and the host's steps (`…/host/round/*`), each answered with the new view. HOST-ONLY: mounted
 * only for the room's owner, and nothing it holds goes into the shared document or the chat.
 */
import type { HostRoundView, HostView, PoseOwnQuestionRequest } from '@ipp/contracts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  type ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { toast } from 'sonner';
import { usePad } from '@/features/pad/session';
import type { NotesHandle } from '@/features/room/host-tools';
import { ApiRequestError, api, errorMessage } from '@/lib/api';
import { hasNothingToShow, qk } from '@/lib/queries';
import { useVerdictDrafts } from './drafts';
import {
  EMPTY_VERDICT,
  hasDraft,
  isUnscoredNote,
  newerHostRound,
  openQuestion,
  queueIds,
  type VerdictDraft,
  verdictOf,
} from './logic';

/** A question of the bank, by id, or one the host wrote. */
export type ToPose = string | PoseOwnQuestionRequest;

type Action = 'queue' | 'pose' | 'hint' | 'follow-up' | 'close' | 'verdict';

type HostRoom = {
  padId: string;
  view: HostView | undefined;
  round: HostRoundView | null;
  loading: boolean;
  /** Set only when there is no desk to show. */
  error: unknown;
  /** The desk on screen is the last one loaded: refreshing it failed. */
  outdated: boolean;
  refetch: () => void;
  ended: boolean;
  busy: Action | null;
  setQueue: (ids: string[]) => Promise<boolean>;
  requestPose: (q: ToPose) => void;
  pose: (q: ToPose) => Promise<boolean>;
  hint: (index: number, rung: number) => Promise<boolean>;
  /** Takes back the last of the `given` hints this desk shows. */
  undoHint: (index: number, given: number) => Promise<boolean>;
  followUp: (index: number, asked: boolean) => Promise<boolean>;
  /** Closes with the draft's verdict; a note without a score is moved to "My notes" first. */
  close: (index: number, failure?: string) => Promise<boolean>;
  verdict: (index: number, d: VerdictDraft) => Promise<boolean>;
  /** The open question's verdict so far. */
  draft: VerdictDraft;
  setDraft: (d: VerdictDraft) => void;
  /** An unsaved edit of the verdict on a question already asked, if there is one. */
  askedDraft: (index: number) => VerdictDraft | null;
  setAskedDraft: (index: number, d: VerdictDraft) => void;
  confirmPose: ToPose | null;
  cancelPose: () => void;
  /** The question being written, kept while the bank is closed; null when none is. */
  ownDraft: PoseOwnQuestionRequest | null;
  setOwnDraft: (d: PoseOwnQuestionRequest | null) => void;
  bankOpen: boolean;
  setBankOpen: (open: boolean) => void;
  focusChat: () => void;
};

const Ctx = createContext<HostRoom | null>(null);

export function useHostRoom(): HostRoom {
  const v = useContext(Ctx);
  if (!v) throw new Error('useHostRoom outside HostRoomProvider');
  return v;
}

async function keepNote(notes: NotesHandle | null, index: number, note: string) {
  try {
    if (!notes) throw new Error('They have not loaded yet.');
    await notes.append(`Question ${index + 1}: ${note}`);
  } catch (e) {
    throw new Error(`Your note could not be moved to My notes. ${errorMessage(e)}`);
  }
}

const STALE = new Set(['not_open', 'wrong_index', 'already_posed', 'not_closed', 'stale']);

export function HostRoomProvider({
  notes,
  focusChat,
  children,
}: {
  /** "My notes", which own their text: a note is added through them, never beside them. */
  notes: RefObject<NotesHandle | null>;
  focusChat: () => void;
  children: ReactNode;
}) {
  const { state, readOnly } = usePad();
  const padId = state.pad.id;
  const qc = useQueryClient();
  const view = useQuery({
    queryKey: qk.hostView(padId),
    queryFn: () => api.hostView(padId),
    staleTime: Number.POSITIVE_INFINITY,
    // The host's other device changes what no event tells of: the queue, a verdict, a follow-up.
    refetchOnWindowFocus: 'always',
  });
  const round = view.data?.round ?? null;
  const [busy, setBusy] = useState<Action | null>(null);
  const drafts = useVerdictDrafts(padId);
  const [confirmPose, setConfirmPose] = useState<ToPose | null>(null);
  const [ownDraft, setOwnDraft] = useState<PoseOwnQuestionRequest | null>(null);
  const [bankOpen, setBankOpen] = useState(false);

  // The members' view moved past the host's (a pose, a hint, a close, the end from another tab):
  // there is no host-only event, so the host's view is fetched again.
  const memberVersion = state.round?.version ?? -1;
  const hostVersion = round?.version ?? -1;
  useEffect(() => {
    if (round && memberVersion > hostVersion)
      void qc.invalidateQueries({ queryKey: qk.hostView(padId), exact: true });
  }, [memberVersion, hostVersion, round, padId, qc]);

  const apply = useCallback(
    (next: HostRoundView) => {
      qc.setQueryData<HostView>(qk.hostView(padId), (old) =>
        old ? { ...old, round: newerHostRound(old.round, next) } : old,
      );
      void qc.invalidateQueries({ queryKey: ['pad', padId, 'host', 'bank'] });
    },
    [qc, padId],
  );

  const run = useCallback(
    async (action: Action, call: () => Promise<HostRoundView>, failure: string) => {
      setBusy(action);
      try {
        apply(await call());
        return true;
      } catch (e) {
        if (e instanceof ApiRequestError && STALE.has(e.code))
          void qc.invalidateQueries({ queryKey: qk.hostView(padId), exact: true });
        toast.error(failure, { description: errorMessage(e) });
        return false;
      } finally {
        setBusy(null);
      }
    },
    [apply, qc, padId],
  );

  const value = useMemo<HostRoom>(() => {
    const pose = async (q: ToPose) => {
      const ok = await run(
        'pose',
        () => (typeof q === 'string' ? api.poseQuestion(padId, q) : api.poseOwnQuestion(padId, q)),
        'Could not ask that question',
      );
      if (!ok) return false;
      if (typeof q !== 'string') setOwnDraft(null);
      setBankOpen(false);
      return true;
    };
    const openIndex = round?.open ?? null;
    const draft = (openIndex === null ? null : drafts.of(openIndex)) ?? EMPTY_VERDICT;
    const close = async (index: number, failure = 'Could not close the question') => {
      const d = drafts.of(index) ?? EMPTY_VERDICT;
      const ok = await run(
        'close',
        async () => {
          if (isUnscoredNote(d)) await keepNote(notes.current, index, d.summary.trim());
          return api.closeQuestion(padId, index, verdictOf(d));
        },
        failure,
      );
      if (ok) drafts.drop(index);
      return ok;
    };
    return {
      padId,
      view: view.data,
      round,
      loading: view.isPending,
      error: hasNothingToShow(view) ? view.error : null,
      outdated: view.isError,
      refetch: () => void view.refetch(),
      ended: readOnly || round?.ended === true,
      busy,
      setQueue: (ids) =>
        run(
          'queue',
          () => api.setQueue(padId, ids, round ? queueIds(round) : undefined),
          'Could not change the queue',
        ),
      requestPose: (q) => {
        if (openQuestion(round)) setConfirmPose(q);
        else void pose(q);
      },
      pose: async (q) => {
        setConfirmPose(null);
        const open = openQuestion(round);
        if (open && hasDraft(draft) && !(await close(open.index))) return false;
        return pose(q);
      },
      hint: (index, rung) =>
        run('hint', () => api.recordHint(padId, index, rung), 'Could not record the hint'),
      undoHint: (index, given) =>
        run('hint', () => api.undoHint(padId, index, given), 'Could not take the hint back'),
      followUp: (index, asked) =>
        run(
          'follow-up',
          () => api.recordFollowUp(padId, index, asked),
          asked ? 'Could not record the follow-up' : 'Could not take the follow-up back',
        ),
      close,
      verdict: async (index, d) => {
        const v = verdictOf(d);
        if (!v) return false;
        const ok = await run(
          'verdict',
          () => api.setVerdict(padId, index, v),
          'Could not save the verdict',
        );
        if (ok) drafts.drop(index);
        return ok;
      },
      draft,
      setDraft: (d) => {
        if (openIndex !== null) drafts.set(openIndex, d);
      },
      askedDraft: drafts.of,
      setAskedDraft: drafts.set,
      confirmPose,
      cancelPose: () => setConfirmPose(null),
      ownDraft,
      setOwnDraft,
      bankOpen,
      setBankOpen,
      focusChat,
    };
  }, [
    padId,
    view,
    round,
    readOnly,
    busy,
    run,
    drafts,
    notes,
    confirmPose,
    ownDraft,
    bankOpen,
    focusChat,
  ]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
