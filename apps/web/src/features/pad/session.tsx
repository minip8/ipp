'use client';
import {
  type CustomTest,
  type InterviewerSettings,
  type Language,
  type PadDetail,
  type PostQuantQuoteRequest,
  type QuantRoundView,
  type RoomClockRequest,
  type Run,
  type RunMode,
  YDOC,
} from '@ipp/contracts';
import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { toast } from 'sonner';
import { languageNews, runsForProblem } from '@/features/room/logic';
import { ApiRequestError, api, errorMessage, formatRetry } from '@/lib/api';
import { wsBaseUrl } from '@/lib/env';
import { qk } from '@/lib/queries';
import type { Me } from '@/lib/schemas';
import { useSessionEnded } from '@/lib/session';
import {
  type Collab,
  type CollabStatus,
  colorFor,
  createCollab,
  type SaveState,
  saveStateOf,
} from './collab';
import { loadRunInputs, saveRunInputs } from './console/kept';
import type { PresenceUser } from './editor/binding';
import { PadSocket, SocketRefused, type SocketStatus } from './socket';
import { activeRun, initPadState, type PadState, padReducer } from './state';

type RunOptions = { stdin?: string; customTests?: CustomTest[] };

type PadSession = {
  state: PadState;
  me: Me;
  collab: Collab | null;
  /** A single-use ticket for another of this pad's sockets. */
  getTicket: () => Promise<string>;
  socketStatus: SocketStatus;
  socketRetryInMs: number | null;
  collabStatus: CollabStatus;
  synced: boolean;
  /** The interview is over, or the viewer only watches it. */
  readOnly: boolean;
  ended: boolean;
  /** Watches and chats: see `PadMember.observer`. */
  isObserver: boolean;
  running: Run | undefined;
  /** Custom test inputs sent with each custom run (the Run itself does not echo them). */
  runInputs: Map<string, CustomTest[]>;
  selectedRunId: string | null;
  selectRun: (id: string | null) => void;
  /** Of a run under way, or being asked for. */
  busyMode: RunMode | null;
  /** Null once the server has accepted the run. */
  startRun: (mode: RunMode, opts?: RunOptions) => Promise<RunRefusal | null>;
  refusal: RunRefusal | null;
  dismissRefusal: () => void;
  stopRun: (id: string) => Promise<void>;
  /** By this browser's clock, for the runs it started itself. */
  runStarts: Map<string, number>;
  sendChat: (text: string, via?: 'text' | 'voice') => void;
  retryPending: (localId: string) => void;
  setLanguage: (lang: Language) => Promise<void>;
  isRoom: boolean;
  isHost: boolean;
  interview: PadDetail['interview'];
  assessment: PadDetail['assessment'];
  changeProblem: (problemSlug: string | null) => Promise<boolean>;
  removeMember: (userId: string) => Promise<boolean>;
  replaceInvite: () => Promise<boolean>;
  inviteObservers: () => Promise<boolean>;
  changeClock: (change: RoomClockRequest) => Promise<void>;
  extendPad: () => Promise<void>;
  rename: (title: string) => Promise<boolean>;
  updateInterviewer: (patch: Partial<InterviewerSettings>) => Promise<void>;
  /** The owner just saved a key here; do not wait for the socket to say so. */
  setInterviewerKey: (key: PadDetail['interviewerKey']) => void;
  endPad: () => Promise<boolean>;
  postQuote: (body: PostQuantQuoteRequest) => Promise<QuantRoundView>;
  telemetry: (kind: 'paste' | 'blur', amount: number) => void;
  reconnect: () => void;
  source: (lang?: Language) => string;
};

const noSubscription = () => () => {};

export function useSaveState(): SaveState {
  const { collab, collabStatus } = usePad();
  const dirty = useSyncExternalStore(
    collab?.onDirtyChange ?? noSubscription,
    () => collab?.isDirty() ?? false,
    () => false,
  );
  return saveStateOf(dirty, collabStatus);
}

const Ctx = createContext<PadSession | null>(null);

export function usePad(): PadSession {
  const v = useContext(Ctx);
  if (!v) throw new Error('usePad outside PadSessionProvider');
  return v;
}

/** How long a chat message may go without its echo. */
const ECHO_MS = 10_000;

const isFatalTicketError = (e: unknown) =>
  e instanceof ApiRequestError && [401, 403, 404].includes(e.status);

const isPadGone = (e: unknown) =>
  (e instanceof SocketRefused && (e.code === 4404 || e.code === 4403)) ||
  (e instanceof ApiRequestError && (e.status === 404 || e.status === 403));

export type RunRefusal = { title: string; description: string; retryAfter?: number };

function refusalOf(e: unknown): RunRefusal {
  if (e instanceof ApiRequestError) {
    if (e.code === 'run_in_flight')
      return {
        title: 'A run is already in progress',
        description: 'Wait for it to finish, then try again.',
        retryAfter: e.retryAfter,
      };
    if (e.isRateLimited)
      return {
        title: 'Run limit reached',
        description: e.retryAfter
          ? `You can run code again in ${formatRetry(e.retryAfter)}.`
          : e.message,
        retryAfter: e.retryAfter,
      };
    if (e.code === 'queue_unavailable')
      return {
        title: 'Code execution is unavailable',
        description:
          'The judge cannot be reached right now. Your code is safe; try again in a minute.',
      };
    if (e.status === 503)
      return {
        title: 'The judge is busy',
        description: 'Too many runs are queued right now. Try again in a few seconds.',
      };
    if (e.code === 'pad_ended')
      return { title: 'This interview has ended', description: 'The pad is read-only now.' };
    if (e.code === 'invalid_custom_test')
      return { title: 'A custom test does not match the signature', description: e.message };
    if (e.status === 413)
      return {
        title: 'Your code is too large to run',
        description: 'Source files are limited to 64 KB.',
      };
  }
  return { title: 'Could not start the run', description: errorMessage(e) };
}

export function PadSessionProvider({
  detail,
  me,
  children,
}: {
  detail: PadDetail;
  me: Me;
  children: ReactNode;
}) {
  const padId = detail.pad.id;
  const qc = useQueryClient();
  const [state, dispatch] = useReducer(padReducer, detail, (d) => initPadState(d, me.id));
  const stateRef = useRef(state);
  stateRef.current = state;
  const [socketStatus, setSocketStatus] = useState<SocketStatus>('connecting');
  const [socketRetryInMs, setSocketRetryInMs] = useState<number | null>(null);
  const [collabStatus, setCollabStatus] = useState<CollabStatus>('connecting');
  const [synced, setSynced] = useState(false);
  const [collab, setCollab] = useState<Collab | null>(null);
  const [selectedRunId, selectRun] = useState<string | null>(null);
  const socketRef = useRef<PadSocket | null>(null);
  const [runInputs] = useState(() => loadRunInputs(padId));
  const [refusal, setRefusal] = useState<RunRefusal | null>(null);
  const [asking, setAsking] = useState<RunMode | null>(null);
  const runStarts = useRef(new Map<string, number>()).current;
  const localSeq = useRef(0);

  const getTicket = useCallback(async () => (await api.wsTicket(padId)).ticket, [padId]);

  useEffect(() => {
    const s = new PadSocket({
      url: (ticket) => `${wsBaseUrl()}/ws/pads/${padId}?ticket=${encodeURIComponent(ticket)}`,
      getTicket,
      onEvent: (event) => {
        const news = languageNews(stateRef.current, event);
        if (news) toast.message(news, { id: 'language-news', position: 'top-center' });
        dispatch({ type: 'event', event });
      },
      onStatus: (st, d) => {
        setSocketStatus(st);
        setSocketRetryInMs(d?.retryInMs ?? null);
      },
      isFatal: isFatalTicketError,
      onFatal: (e) => {
        if (isPadGone(e)) void qc.invalidateQueries({ queryKey: qk.pad(padId) });
      },
    });
    socketRef.current = s;
    s.connect();
    const online = () => s.retryNow();
    window.addEventListener('online', online);
    const vis = () => document.visibilityState === 'visible' && s.retryNow();
    document.addEventListener('visibilitychange', vis);
    return () => {
      window.removeEventListener('online', online);
      document.removeEventListener('visibilitychange', vis);
      s.close();
      socketRef.current = null;
    };
  }, [padId, getTicket, qc]);

  useEffect(() => {
    const c = createCollab({
      padId,
      getTicket,
      onStatus: setCollabStatus,
      onSynced: setSynced,
      isRefused: isFatalTicketError,
    });
    setCollab(c);
    return () => {
      setTimeout(() => c.destroy(), 0);
      setCollab(null);
      setSynced(false);
    };
  }, [padId, getTicket]);

  // Apart from the connection: a guest may change their name in another tab, and a new document
  // would drop what was typed here and not saved yet.
  const myName = state.members.find((m) => m.userId === me.id)?.name ?? me.name;
  useEffect(() => {
    collab?.provider.setAwarenessField('user', {
      name: myName,
      color: colorFor(me.id),
      userId: me.id,
    } satisfies PresenceUser);
  }, [collab, myName, me.id]);

  const echoTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>()).current;
  const awaitEcho = useCallback(
    (localId: string) => {
      const sentAt = Date.now();
      clearTimeout(echoTimers.get(localId));
      echoTimers.set(
        localId,
        setTimeout(() => {
          echoTimers.delete(localId);
          const p = stateRef.current.pending.find((x) => x.localId === localId);
          if (p?.status !== 'sending') return;
          // On a dead link the catch-up after the reconnect knows whether it arrived.
          socketRef.current?.dropIfSilentSince(sentAt);
          if (socketRef.current?.currentStatus === 'open')
            dispatch({ type: 'pending.status', localId, status: 'failed' });
        }, ECHO_MS),
      );
    },
    [echoTimers],
  );
  useEffect(
    () => () => {
      for (const t of echoTimers.values()) clearTimeout(t);
    },
    [echoTimers],
  );

  // What happened before the socket opened (while it was down, or between loading the page and the
  // first connection) was sent to nobody here, so the pad is fetched again each time it opens.
  const wasOpen = useRef(false);
  const collabRef = useRef<Collab | null>(null);
  collabRef.current = collab;
  useEffect(() => {
    if (socketStatus !== 'open') return;
    for (const p of stateRef.current.pending)
      if (p.status === 'queued') {
        dispatch({ type: 'pending.status', localId: p.localId, status: 'sending' });
        awaitEcho(p.localId);
      }
    const again = wasOpen.current;
    wasOpen.current = true;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const catchUp = async (attempt: number) => {
      try {
        const fresh = await api.pad(padId);
        if (stopped) return;
        const endedMeanwhile =
          again && stateRef.current.pad.status === 'active' && fresh.pad.status === 'ended';
        dispatch({ type: 'catchup.done', detail: fresh });
        if (again) void qc.invalidateQueries({ queryKey: qk.hostView(padId), exact: true });
        if (endedMeanwhile)
          toast.message('This interview ended while you were disconnected', {
            description: collabRef.current?.isDirty()
              ? 'What you typed since was not saved.'
              : undefined,
          });
      } catch (e) {
        if (stopped) return;
        if (isPadGone(e)) return void qc.invalidateQueries({ queryKey: qk.pad(padId) });
        timer = setTimeout(() => void catchUp(attempt + 1), Math.min(15_000, 1000 * 2 ** attempt));
      }
    };
    dispatch({ type: 'catchup.start' });
    void catchUp(0);
    return () => {
      stopped = true;
      clearTimeout(timer);
      dispatch({ type: 'socket.dropped' });
    };
  }, [socketStatus, padId, qc, awaitEcho]);

  const lastErr = useRef<number>(0);
  useEffect(() => {
    const e = state.serverError;
    if (!e || e.at === lastErr.current) return;
    lastErr.current = e.at;
    if (e.code === 'rate_limited') toast.warning('Slow down a little', { description: e.message });
    else if (e.code === 'interviewer_unavailable')
      toast.warning('The interviewer is unavailable', { description: e.message });
    else if (e.code === 'too_long')
      toast.warning('That message is too long', { description: e.message });
    else if (e.code === 'pad_ended')
      toast.message('This interview has ended', { description: e.message });
    else toast.error(e.message);
  }, [state.serverError]);

  const running = activeRun(state);
  useEffect(() => {
    if (!running) return;
    const every = socketStatus === 'open' ? 5000 : 1500;
    const t = setInterval(async () => {
      try {
        const r = await api.run(running.id);
        dispatch({ type: 'run.upsert', run: r });
      } catch {}
    }, every);
    return () => clearInterval(t);
  }, [running, socketStatus]);

  const source = useCallback(
    (lang?: Language) =>
      collab?.doc.getText(YDOC.code(lang ?? stateRef.current.pad.language)).toString() ?? '',
    [collab],
  );

  const askingRef = useRef(false);
  const startRun = useCallback(
    async (mode: RunMode, opts: RunOptions = {}) => {
      const s = stateRef.current;
      const refuse = (r: RunRefusal) => {
        setRefusal(r);
        return r;
      };
      if (askingRef.current || activeRun(s))
        return refuse({
          title: 'A run is already in progress',
          description: 'Wait for it to finish, then try again.',
          retryAfter: 2,
        });
      askingRef.current = true;
      setAsking(mode);
      setRefusal(null);
      const language = s.pad.language;
      const startedAt = Date.now();
      try {
        const run = await api.createRun(padId, {
          mode,
          language,
          source: source(language),
          stdin: mode === 'file' ? (opts.stdin ?? '') : '',
          customTests: mode === 'custom' ? (opts.customTests ?? []) : [],
        });
        if (mode === 'custom') {
          runInputs.set(run.id, opts.customTests ?? []);
          saveRunInputs(padId, runInputs);
        }
        runStarts.set(run.id, startedAt);
        selectRun(null);
        dispatch({ type: 'run.upsert', run });
        return null;
      } catch (e) {
        return refuse(refusalOf(e));
      } finally {
        askingRef.current = false;
        setAsking(null);
      }
    },
    [padId, source, runInputs, runStarts],
  );
  const dismissRefusal = useCallback(() => setRefusal(null), []);

  const stopRun = useCallback(async (id: string) => {
    try {
      dispatch({ type: 'run.upsert', run: await api.cancelRun(id) });
    } catch (e) {
      toast.error('Could not stop the run', { description: errorMessage(e) });
    }
  }, []);

  const sendChat = useCallback(
    (text: string, via: 'text' | 'voice' = 'text') => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const localId = `local-${++localSeq.current}`;
      const sent = socketRef.current?.send({ type: 'chat.send', text: trimmed, via }) ?? false;
      dispatch({
        type: 'pending.add',
        message: {
          localId,
          text: trimmed,
          via,
          createdAt: new Date().toISOString(),
          status: sent === true ? 'sending' : sent === 'queued' ? 'queued' : 'failed',
        },
      });
      if (sent === true) awaitEcho(localId);
    },
    [awaitEcho],
  );

  const retryPending = useCallback(
    (localId: string) => {
      const p = stateRef.current.pending.find((x) => x.localId === localId);
      if (!p) return;
      const sent =
        socketRef.current?.send({ type: 'chat.send', text: p.text, via: p.via }) ?? false;
      dispatch({
        type: 'pending.status',
        localId,
        status: sent === true ? 'sending' : sent === 'queued' ? 'queued' : 'failed',
      });
      if (sent === true) awaitEcho(localId);
    },
    [awaitEcho],
  );

  const setLanguage = useCallback(
    async (lang: Language) => {
      const prev = stateRef.current.pad;
      if (prev.language === lang) return;
      dispatch({ type: 'pad.patch', patch: { language: lang } });
      try {
        const pad = await api.updatePad(padId, { language: lang });
        dispatch({ type: 'pad.set', pad });
      } catch (e) {
        dispatch({ type: 'pad.patch', patch: { language: prev.language } });
        toast.error('Could not switch language', { description: errorMessage(e) });
      }
    },
    [padId],
  );

  const changeProblem = useCallback(
    async (problemSlug: string | null) => {
      try {
        const { pad, problem } = await api.changeProblem(padId, problemSlug);
        dispatch({ type: 'event', event: { type: 'pad.problem', pad, problem } });
        selectRun(null);
        void qc.invalidateQueries({ queryKey: qk.hostView(padId) });
        return true;
      } catch (e) {
        toast.error('Could not change the problem', { description: errorMessage(e) });
        return false;
      }
    },
    [padId, qc],
  );

  const removeMember = useCallback(
    async (userId: string) => {
      try {
        const { pad } = await api.removeMember(padId, userId);
        dispatch({ type: 'pad.set', pad });
        dispatch({ type: 'event', event: { type: 'member.left', userId } });
        return true;
      } catch (e) {
        toast.error('Could not remove them', { description: errorMessage(e) });
        return false;
      }
    },
    [padId],
  );

  const replaceInvite = useCallback(async () => {
    try {
      dispatch({ type: 'pad.set', pad: (await api.replaceInvite(padId)).pad });
      return true;
    } catch (e) {
      toast.error('Could not replace the link', { description: errorMessage(e) });
      return false;
    }
  }, [padId]);

  const inviteObservers = useCallback(async () => {
    try {
      dispatch({ type: 'pad.set', pad: (await api.observerLink(padId)).pad });
      return true;
    } catch (e) {
      toast.error('Could not make the link', { description: errorMessage(e) });
      return false;
    }
  }, [padId]);

  const changeClock = useCallback(
    async (change: RoomClockRequest) => {
      try {
        dispatch({ type: 'pad.set', pad: await api.changeClock(padId, change) });
      } catch (e) {
        toast.error('Could not change the clock', { description: errorMessage(e) });
      }
    },
    [padId],
  );

  const extendPad = useCallback(async () => {
    try {
      dispatch({ type: 'pad.set', pad: await api.extendPad(padId) });
    } catch (e) {
      toast.error('Could not add time', { description: errorMessage(e) });
    }
  }, [padId]);

  const rename = useCallback(
    async (title: string) => {
      try {
        dispatch({ type: 'pad.set', pad: await api.updatePad(padId, { title }) });
        void qc.invalidateQueries({ queryKey: qk.pads });
        return true;
      } catch (e) {
        toast.error('Could not rename the room', { description: errorMessage(e) });
        return false;
      }
    },
    [padId, qc],
  );

  const updateInterviewer = useCallback(
    async (patch: Partial<InterviewerSettings>) => {
      const prev = stateRef.current.pad;
      dispatch({
        type: 'pad.patch',
        patch: { interviewer: { ...prev.interviewer, ...patch } },
      });
      try {
        const pad = await api.updatePad(padId, { interviewer: patch });
        dispatch({ type: 'pad.set', pad });
      } catch (e) {
        dispatch({ type: 'pad.patch', patch: { interviewer: prev.interviewer } });
        toast.error('Could not update the interviewer', { description: errorMessage(e) });
      }
    },
    [padId],
  );

  const setInterviewerKey = useCallback(
    (key: PadDetail['interviewerKey']) =>
      dispatch({ type: 'event', event: { type: 'interviewer.status', key } }),
    [],
  );

  const endPad = useCallback(async () => {
    try {
      const pad = await api.endPad(padId);
      dispatch({ type: 'pad.set', pad });
      void qc.invalidateQueries({ queryKey: ['pads'] });
      return true;
    } catch (e) {
      toast.error('Could not end the interview', { description: errorMessage(e) });
      return false;
    }
  }, [padId, qc]);

  const postQuote = useCallback(
    async (body: PostQuantQuoteRequest) => {
      const round = await api.postQuote(padId, body);
      dispatch({ type: 'event', event: { type: 'round.updated', round } });
      return round;
    },
    [padId],
  );

  const telemetry = useCallback((kind: 'paste' | 'blur', amount: number) => {
    socketRef.current?.send(
      kind === 'paste'
        ? { type: 'telemetry', kind, chars: amount }
        : { type: 'telemetry', kind, ms: amount },
    );
  }, []);

  const reconnect = useCallback(() => {
    socketRef.current?.retryNow();
    if (collabStatus !== 'connected') collab?.reopen();
  }, [collab, collabStatus]);
  const signedOut = useSessionEnded();
  const wasSignedOut = useRef(signedOut);
  useEffect(() => {
    if (wasSignedOut.current && !signedOut) reconnect();
    wasSignedOut.current = signedOut;
  }, [signedOut, reconnect]);

  const ended = state.pad.status === 'ended';
  const isObserver = detail.observer === true;
  const readOnly = ended || isObserver;
  useEffect(() => {
    if (!collab || readOnly) return;
    const warn = (e: BeforeUnloadEvent) => {
      if (collab.isDirty()) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [collab, readOnly]);
  const isRoom = state.pad.kind === 'room';
  const visible = useMemo(
    () =>
      state.pad.kind === 'room'
        ? { ...state, runs: runsForProblem(state.runs, state.pad.problemSlug) }
        : state,
    [state],
  );
  const isHost = isRoom && state.role === 'owner';

  // biome-ignore lint/correctness/useExhaustiveDependencies: runInputs and runStarts are stable Map instances
  const value = useMemo<PadSession>(
    () => ({
      state: visible,
      me,
      collab,
      getTicket,
      socketStatus,
      socketRetryInMs,
      collabStatus,
      synced,
      readOnly,
      ended,
      isObserver,
      running,
      runInputs,
      selectedRunId,
      selectRun,
      busyMode: asking ?? running?.mode ?? null,
      startRun,
      refusal,
      dismissRefusal,
      stopRun,
      runStarts,
      sendChat,
      retryPending,
      setLanguage,
      isRoom,
      isHost,
      interview: detail.interview,
      assessment: detail.assessment,
      changeProblem,
      removeMember,
      replaceInvite,
      inviteObservers,
      changeClock,
      extendPad,
      rename,
      updateInterviewer,
      setInterviewerKey,
      endPad,
      postQuote,
      telemetry,
      reconnect,
      source,
    }),
    [
      visible,
      me,
      collab,
      getTicket,
      socketStatus,
      socketRetryInMs,
      collabStatus,
      synced,
      readOnly,
      ended,
      isObserver,
      running,
      selectedRunId,
      asking,
      startRun,
      refusal,
      dismissRefusal,
      stopRun,
      sendChat,
      retryPending,
      setLanguage,
      isRoom,
      isHost,
      detail.interview,
      detail.assessment,
      changeProblem,
      removeMember,
      replaceInvite,
      inviteObservers,
      changeClock,
      extendPad,
      rename,
      updateInterviewer,
      setInterviewerKey,
      endPad,
      postQuote,
      telemetry,
      reconnect,
      source,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
