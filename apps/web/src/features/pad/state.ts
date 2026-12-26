import {
  effectiveModel,
  isReplyFailed,
  type JudgeProgress,
  type Message,
  type Pad,
  type PadDetail,
  type QuantRoundView,
  type Run,
  type ServerEvent,
  sourceHash,
} from '@ipp/contracts';

export type RunProgress = {
  phase: 'queued' | 'started' | 'compiling' | 'running';
  done: number | null;
  total: number | null;
  stdout: string;
  stderr: string;
};

export type PendingMessage = {
  localId: string;
  text: string;
  via: 'text' | 'voice';
  createdAt: string;
  /** `unconfirmed`: sent, but the socket dropped before the echo. The next catch-up decides. */
  status: 'sending' | 'unconfirmed' | 'queued' | 'failed';
};

export type PadState = {
  me: string;
  pad: Pad;
  role: PadDetail['role'];
  problem: PadDetail['problem'];
  members: PadDetail['members'];
  interviewerKey: PadDetail['interviewerKey'];
  interviewerAvailable: boolean;
  interviewerModel: PadDetail['interviewerModel'];
  interviewerPaused: PadDetail['interviewerPaused'];
  messages: Message[];
  pending: PendingMessage[];
  streaming: Record<string, { text: string; startedAt: string }>;
  thinking: boolean;
  /**
   * Display order of chat items, as keys `m:<id>` (final), `s:<id>` (streaming), `p:<localId>`
   * (ours, not yet echoed). Arrival order, so client/server clock skew never reorders the chat;
   * a streaming reply or an echoed message takes over the slot of what it replaces.
   */
  order: string[];
  runs: Run[];
  progress: Record<string, RunProgress>;
  serverError: { code: string; message: string; at: number } | null;
  /**
   * A quant pad's round as the browser may see it (null for a coding pad). Replaced only by a
   * view with a higher version, so an older `round.updated` arriving late never wins.
   */
  round: QuantRoundView | null;
  feedback: PadDetail['feedback'];
  next: PadDetail['next'];
  /**
   * While the pad is being fetched again: the changes made meanwhile that replace a value instead
   * of adding to a list. The answer may be older than they are, so they are applied again over it.
   */
  since: SettingAction[] | null;
};

type SettingAction =
  | { type: 'pad.set'; pad: Pad }
  | { type: 'pad.patch'; patch: Partial<Pad> }
  | { type: 'event'; event: SettingEvent };

type SettingEvent = Extract<
  ServerEvent,
  {
    type:
      | 'pad.updated'
      | 'pad.problem'
      | 'pad.feedback'
      | 'pad.next'
      | 'member.joined'
      | 'member.left'
      | 'interviewer.status';
  }
>;

type PadAction =
  | { type: 'event'; event: ServerEvent }
  | { type: 'pending.add'; message: PendingMessage }
  | { type: 'pending.status'; localId: string; status: PendingMessage['status'] }
  | { type: 'pending.remove'; localId: string }
  | { type: 'run.upsert'; run: Run }
  | { type: 'pad.set'; pad: Pad }
  | { type: 'pad.patch'; patch: Partial<Pad> }
  | { type: 'socket.dropped' }
  | { type: 'catchup.start' }
  | { type: 'catchup.done'; detail: PadDetail };

const OUTPUT_CAP = 64 * 1024;

function modelFor(pad: Pad, current: PadState['interviewerModel']): PadState['interviewerModel'] {
  return current
    ? effectiveModel(pad.interviewer.model, current.provider, current.defaultModel)
    : null;
}

export function initPadState(detail: PadDetail, me: string): PadState {
  return {
    me,
    pad: detail.pad,
    role: detail.role,
    problem: detail.problem,
    members: detail.members,
    interviewerKey: detail.interviewerKey,
    interviewerAvailable: detail.interviewerAvailable,
    interviewerModel: detail.interviewerModel ?? null,
    interviewerPaused: detail.interviewerPaused,
    messages: sortMessages(detail.messages),
    order: sortMessages(detail.messages).map((m) => `m:${m.id}`),
    pending: [],
    streaming: {},
    thinking: false,
    runs: [...detail.runs].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    progress: {},
    serverError: null,
    round: detail.round ?? null,
    feedback: detail.feedback,
    next: detail.next,
    since: null,
  };
}

const SETTING_EVENTS = new Set<ServerEvent['type']>([
  'pad.updated',
  'pad.problem',
  'pad.feedback',
  'pad.next',
  'member.joined',
  'member.left',
  'interviewer.status',
]);

const isSetting = (a: PadAction): a is SettingAction =>
  a.type === 'pad.set' ||
  a.type === 'pad.patch' ||
  (a.type === 'event' && SETTING_EVENTS.has(a.event.type));

/**
 * Brings the state up to `detail`, fetched after the socket opened again. Lists are merged by id,
 * so what arrived live in the meantime stays; the rest is the answer's, then `since` on top.
 */
function catchUp(state: PadState, detail: PadDetail): PadState {
  let next: PadState = {
    ...state,
    pad: detail.pad,
    role: detail.role,
    problem: detail.problem,
    members: detail.members,
    interviewerKey: detail.interviewerKey,
    interviewerAvailable: detail.interviewerAvailable,
    interviewerModel: detail.interviewerModel ?? null,
    interviewerPaused: detail.interviewerPaused,
    round: detail.round ? newerRound(state.round, detail.round) : state.round,
    feedback: detail.feedback,
    next: detail.next,
    since: null,
  };
  for (const a of state.since ?? []) next = padReducer(next, a);
  // A pad never becomes active again, but a change made just before it ended still says it is.
  if (detail.pad.status === 'ended')
    next = { ...next, pad: { ...next.pad, status: 'ended', endedAt: detail.pad.endedAt } };
  for (const run of detail.runs) next = padReducer(next, { type: 'run.upsert', run });
  const known = new Set(state.messages.map((m) => m.id));
  for (const m of sortMessages(detail.messages)) if (!known.has(m.id)) next = addMissed(next, m);
  return {
    ...next,
    pending: next.pending.map((p) => (p.status === 'unconfirmed' ? { ...p, status: 'failed' } : p)),
  };
}

/** A message that arrived while the socket was down goes where it would have been. */
function addMissed(state: PadState, m: Message): PadState {
  const key = `m:${m.id}`;
  const next = applyEvent(state, { type: 'message.created', message: m });
  // It took the slot of its streamed text, or of our own unconfirmed copy.
  if (next.order.length === state.order.length) return next;
  const order = next.order.filter((k) => k !== key);
  const at = new Map(state.messages.map((x) => [`m:${x.id}`, x.createdAt]));
  let i = order.findIndex((k) => (at.get(k) ?? '') > m.createdAt);
  if (i === -1) {
    i = order.length;
    while (i > 0 && order[i - 1]?.startsWith('p:')) i--;
  }
  return { ...next, order: [...order.slice(0, i), key, ...order.slice(i)] };
}

function newerRound(current: QuantRoundView | null, next: QuantRoundView): QuantRoundView | null {
  return current && current.version >= next.version ? current : next;
}

const sortMessages = (m: Message[]) =>
  [...m].sort((a, b) => a.createdAt.localeCompare(b.createdAt));

const isFinal = (r: Run) => r.status === 'finished';

function upsertRun(runs: Run[], run: Run): Run[] {
  const i = runs.findIndex((r) => r.id === run.id);
  if (i === -1) return [...runs, run].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const existing = runs[i] as Run;
  if (isFinal(existing) && !isFinal(run)) return runs;
  const next = runs.slice();
  next[i] = run;
  return next;
}

function applyProgress(prev: RunProgress | undefined, ev: JudgeProgress['event']): RunProgress {
  const p: RunProgress = prev ?? {
    phase: 'queued',
    done: null,
    total: null,
    stdout: '',
    stderr: '',
  };
  switch (ev.type) {
    case 'started':
      return { ...p, phase: p.phase === 'queued' ? 'started' : p.phase };
    case 'compiling':
      return { ...p, phase: 'compiling' };
    case 'running':
      return { ...p, phase: 'running', done: ev.done, total: ev.total };
    case 'output': {
      const key = ev.stream;
      const text = (p[key] + ev.chunk).slice(-OUTPUT_CAP);
      return { ...p, phase: 'running', [key]: text };
    }
  }
}

export function padReducer(state: PadState, action: PadAction): PadState {
  if (state.since && isSetting(action)) state = { ...state, since: [...state.since, action] };
  switch (action.type) {
    case 'pending.add':
      return {
        ...state,
        pending: [...state.pending, action.message],
        order: [...state.order, `p:${action.message.localId}`],
      };
    case 'pending.status':
      return {
        ...state,
        pending: state.pending.map((p) =>
          p.localId === action.localId ? { ...p, status: action.status } : p,
        ),
      };
    case 'pending.remove':
      return {
        ...state,
        pending: state.pending.filter((p) => p.localId !== action.localId),
        order: state.order.filter((k) => k !== `p:${action.localId}`),
      };
    case 'run.upsert': {
      const runs = upsertRun(state.runs, action.run);
      const merged = runs.find((r) => r.id === action.run.id) ?? action.run;
      const progress = { ...state.progress };
      // What a stopped run had printed is all there will be of it.
      if (merged.cancelled) return { ...state, runs };
      if (isFinal(merged)) delete progress[merged.id];
      else
        progress[merged.id] ??= {
          phase: action.run.status === 'running' ? 'started' : 'queued',
          done: null,
          total: null,
          stdout: '',
          stderr: '',
        };
      return { ...state, runs, progress };
    }
    case 'pad.set':
      return {
        ...state,
        pad: action.pad,
        interviewerModel: modelFor(action.pad, state.interviewerModel),
      };
    case 'pad.patch': {
      const pad = { ...state.pad, ...action.patch };
      return { ...state, pad, interviewerModel: modelFor(pad, state.interviewerModel) };
    }
    case 'socket.dropped':
      // A reply cut off mid-way has a hole in it: its final text comes with the catch-up.
      return {
        ...state,
        thinking: false,
        streaming: {},
        order: state.order.filter((k) => !k.startsWith('s:')),
        pending: state.pending.map((p) =>
          p.status === 'sending' ? { ...p, status: 'unconfirmed' } : p,
        ),
      };
    case 'catchup.start':
      return { ...state, since: [] };
    case 'catchup.done':
      return catchUp(state, action.detail);
    case 'event':
      return applyEvent(state, action.event);
  }
}

const keepLinks = (pad: Pad, had: Pad): Pad => ({
  ...pad,
  shareToken: pad.shareToken ?? had.shareToken,
  observerToken: pad.observerToken ?? had.observerToken,
});

function applyEvent(state: PadState, ev: ServerEvent): PadState {
  switch (ev.type) {
    case 'run.created':
    case 'run.finished':
      return padReducer(state, { type: 'run.upsert', run: ev.run });
    case 'run.progress': {
      const run = state.runs.find((r) => r.id === ev.runId);
      if (run && isFinal(run)) return state;
      return {
        ...state,
        progress: {
          ...state.progress,
          [ev.runId]: applyProgress(state.progress[ev.runId], ev.event),
        },
      };
    }
    case 'message.delta': {
      if (state.messages.some((m) => m.id === ev.messageId)) return state;
      const prev = state.streaming[ev.messageId];
      return {
        ...state,
        order: prev ? state.order : [...state.order, `s:${ev.messageId}`],
        streaming: {
          ...state.streaming,
          [ev.messageId]: {
            text: (prev?.text ?? '') + ev.delta,
            startedAt: prev?.startedAt ?? new Date().toISOString(),
          },
        },
      };
    }
    case 'message.discarded': {
      if (!state.streaming[ev.messageId]) return state;
      const streaming = { ...state.streaming };
      delete streaming[ev.messageId];
      return {
        ...state,
        streaming,
        order: state.order.filter((k) => k !== `s:${ev.messageId}`),
      };
    }
    case 'message.created': {
      const m = ev.message;
      const streaming = { ...state.streaming };
      delete streaming[m.id];
      const exists = state.messages.some((x) => x.id === m.id);
      const messages = exists
        ? state.messages.map((x) => (x.id === m.id ? m : x))
        : sortMessages([...state.messages, m]);
      const key = `m:${m.id}`;
      let order = state.order;
      let pending = state.pending;
      let slot = order.indexOf(`s:${m.id}`);
      if (m.userId === state.me) {
        const p = pending.find((x) => x.text.trim() === m.text.trim());
        if (p) {
          pending = pending.filter((x) => x !== p);
          slot = order.indexOf(`p:${p.localId}`);
        }
      }
      if (exists) order = slot === -1 ? order : order.filter((_, i) => i !== slot);
      else if (slot === -1) order = [...order, key];
      else order = order.map((k, i) => (i === slot ? key : k));
      return {
        ...state,
        messages,
        streaming,
        pending,
        order,
        thinking: m.role === 'interviewer' ? false : state.thinking,
      };
    }
    case 'interviewer.thinking':
      return { ...state, thinking: ev.active };
    case 'pad.updated':
      return {
        ...state,
        // Sent only to the host, and only when they changed.
        pad: keepLinks(ev.pad, state.pad),
        interviewerModel: modelFor(ev.pad, state.interviewerModel),
      };
    case 'pad.problem':
      return {
        ...state,
        pad: keepLinks(ev.pad, state.pad),
        problem: ev.problem,
      };
    case 'member.joined':
      return {
        ...state,
        members: state.members.some((m) => m.userId === ev.member.userId)
          ? state.members.map((m) => (m.userId === ev.member.userId ? ev.member : m))
          : [...state.members, ev.member],
      };
    case 'pad.next':
      return { ...state, next: ev.next };
    case 'pad.feedback':
      return { ...state, feedback: ev.feedback };
    case 'member.left':
      return { ...state, members: state.members.filter((m) => m.userId !== ev.userId) };
    case 'interviewer.status':
      return {
        ...state,
        interviewerKey: ev.key,
        interviewerAvailable: ev.key === 'active',
        interviewerModel:
          ev.model !== undefined ? ev.model : ev.key === 'active' ? state.interviewerModel : null,
        interviewerPaused: ev.paused !== undefined ? ev.paused : state.interviewerPaused,
        thinking: ev.key === 'active' && !ev.paused ? state.thinking : false,
      };
    case 'error': {
      let pending = state.pending;
      if (['too_long', 'rate_limited', 'pad_ended'].includes(ev.code)) {
        const last = [...pending].reverse().find((p) => p.status === 'sending');
        if (last) pending = pending.map((p) => (p === last ? { ...p, status: 'failed' } : p));
      }
      return {
        ...state,
        pending,
        serverError: { code: ev.code, message: ev.message, at: Date.now() },
      };
    }
    case 'pong':
      return state;
    case 'round.updated': {
      const round = newerRound(state.round, ev.round);
      return round === state.round ? state : { ...state, round };
    }
  }
}

export type ChatItem =
  | { kind: 'message'; message: Message }
  | { kind: 'streaming'; id: string; text: string }
  | { kind: 'pending'; pending: PendingMessage };

export function chatItems(
  state: Pick<PadState, 'messages' | 'streaming' | 'pending' | 'order'>,
): ChatItem[] {
  const byId = new Map(state.messages.map((m) => [m.id, m]));
  const pend = new Map(state.pending.map((p) => [p.localId, p]));
  const items: ChatItem[] = [];
  for (const key of state.order) {
    const id = key.slice(2);
    if (key.startsWith('m:')) {
      const m = byId.get(id);
      if (m) items.push({ kind: 'message', message: m });
    } else if (key.startsWith('s:')) {
      const st = state.streaming[id];
      if (st) items.push({ kind: 'streaming', id, text: st.text });
    } else {
      const p = pend.get(id);
      if (p) items.push({ kind: 'pending', pending: p });
    }
  }
  return items;
}

export function activeRun(state: Pick<PadState, 'runs'>): Run | undefined {
  return [...state.runs].reverse().find((r) => !isFinal(r));
}

/**
 * Whether ending now would leave the code unjudged: nothing was submitted, or something else was.
 * Null for the starter code, and where the server is too old to say what a submission was given.
 */
export function unsubmitted(
  runs: readonly Run[],
  code: string,
  starter: string | undefined,
): 'never' | 'changed' | null {
  if (code.trim() === '' || code === starter) return null;
  const last = runs.findLast((r) => r.mode === 'submit' && !r.cancelled);
  if (!last) return 'never';
  return last.sourceHash && last.sourceHash !== sourceHash(code) ? 'changed' : null;
}

/** The reader's own last message, when all that came of it is that the reply failed. */
export function unansweredMessage(items: readonly ChatItem[], me: string): Message | null {
  const [last, reply] = items.slice(-2);
  if (last?.kind !== 'message' || reply?.kind !== 'message') return null;
  if (reply.message.role !== 'interviewer' || !isReplyFailed(reply.message.text)) return null;
  return last.message.role === 'candidate' && last.message.userId === me ? last.message : null;
}
