import {
  generateScaffolds,
  type Message,
  type PadDetail,
  type QuantRoundView,
  type Run,
  sourceHash,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { activeRun, chatItems, initPadState, padReducer, unsubmitted } from './state';

const PAD = '00000000-0000-4000-8000-000000000001';
const sig = {
  className: 'Solution',
  kind: 'function' as const,
  ctorParams: [],
  methods: [{ name: 'f', params: [], returns: 'int' as const, compare: 'exact' as const }],
};
const detail: PadDetail = {
  pad: {
    id: PAD,
    ownerId: 'me',
    title: 'T',
    kind: 'practice',
    format: 'coding',
    problemSlug: 'two-sum',
    language: 'cpp',
    status: 'active',
    durationMin: 45,
    interviewer: { enabled: true, style: 'neutral', proactivity: 'normal', voice: false },
    shareToken: null,
    startedAt: '2026-01-01T00:00:00.000Z',
    endedAt: null,
    interviewId: null,
  },
  role: 'owner',
  members: [],
  problem: {
    slug: 'two-sum',
    title: 'Two Sum',
    difficulty: 'easy',
    category: 'dsa',
    tags: [],
    companies: [],
    languages: ['cpp', 'python', 'java'],
    statement: '',
    signature: sig,
    hasHarness: false,
    limits: { timeMs: 1000, memoryMb: 256 },
    sampleTests: [],
    hiddenTestCount: 0,
    scaffolds: generateScaffolds(sig),
  },
  messages: [],
  runs: [],
  interviewerAvailable: true,
  interviewerKey: 'active',
  interviewerModel: null,
  assessment: null,
  interviewerPaused: null,
  round: null,
  interview: null,
  feedback: null,
  next: null,
};
const msg = (over: Partial<Message>): Message => ({
  id: '00000000-0000-4000-8000-0000000000aa',
  padId: PAD,
  role: 'interviewer',
  kind: 'chat',
  intent: null,
  text: 'hi',
  via: 'text',
  userId: null,
  createdAt: '2026-01-01T00:01:00.000Z',
  ...over,
});
const run = (over: Partial<Run>): Run => ({
  id: '00000000-0000-4000-8000-0000000000r1'.replace('r1', 'b1'),
  padId: PAD,
  userId: 'me',
  mode: 'samples',
  language: 'cpp',
  status: 'queued',
  verdict: null,
  compile: null,
  file: null,
  tests: [],
  passed: 0,
  total: 0,
  message: null,
  createdAt: '2026-01-01T00:02:00.000Z',
  finishedAt: null,
  ...over,
});

describe('padReducer', () => {
  it('accumulates deltas and finalizes on message.created with the same id', () => {
    let s = initPadState(detail, 'me');
    s = padReducer(s, { type: 'event', event: { type: 'interviewer.thinking', active: true } });
    s = padReducer(s, {
      type: 'event',
      event: { type: 'message.delta', messageId: msg({}).id, delta: 'Hel' },
    });
    s = padReducer(s, {
      type: 'event',
      event: { type: 'message.delta', messageId: msg({}).id, delta: 'lo' },
    });
    expect(s.streaming[msg({}).id]?.text).toBe('Hello');
    expect(chatItems(s).at(-1)).toMatchObject({ kind: 'streaming', text: 'Hello' });
    s = padReducer(s, {
      type: 'event',
      event: { type: 'message.created', message: msg({ text: 'Hello' }) },
    });
    expect(s.streaming).toEqual({});
    expect(s.messages).toHaveLength(1);
    expect(s.thinking).toBe(false);
  });

  it('replaces a stream in its own slot, with the final text, when it is created', () => {
    let s = initPadState(detail, 'me');
    const id = msg({}).id;
    s = padReducer(s, {
      type: 'event',
      event: { type: 'message.delta', messageId: id, delta: 'Half $\\fr' },
    });
    const later = msg({ id: '00000000-0000-4000-8000-0000000000bb', text: 'Later' });
    s = padReducer(s, { type: 'event', event: { type: 'message.created', message: later } });
    s = padReducer(s, {
      type: 'event',
      event: { type: 'message.created', message: msg({ text: 'Whole $\\frac{1}{2}$.' }) },
    });
    expect(chatItems(s).map((i) => (i.kind === 'message' ? i.message.text : i.kind))).toEqual([
      'Whole $\\frac{1}{2}$.',
      'Later',
    ]);
  });

  it('drops a discarded stream from the chat, and never a message that was created', () => {
    let s = initPadState(detail, 'me');
    const id = msg({}).id;
    s = padReducer(s, { type: 'event', event: { type: 'interviewer.thinking', active: true } });
    s = padReducer(s, {
      type: 'event',
      event: { type: 'message.delta', messageId: id, delta: 'Let me' },
    });
    expect(chatItems(s)).toHaveLength(1);
    s = padReducer(s, { type: 'event', event: { type: 'message.discarded', messageId: id } });
    expect(chatItems(s)).toEqual([]);
    expect(s.streaming).toEqual({});
    expect(s.order).toEqual([]);
    expect(s.thinking).toBe(true);
    s = padReducer(s, { type: 'event', event: { type: 'message.created', message: msg({}) } });
    const after = padReducer(s, {
      type: 'event',
      event: { type: 'message.discarded', messageId: id },
    });
    expect(after).toBe(s);
  });

  it('replaces the optimistic copy when our own message is echoed', () => {
    let s = initPadState(detail, 'me');
    s = padReducer(s, {
      type: 'pending.add',
      message: {
        localId: 'l1',
        text: 'Is it sorted?',
        via: 'text',
        createdAt: '2026-01-01T00:03:00.000Z',
        status: 'sending',
      },
    });
    expect(chatItems(s).at(-1)).toMatchObject({ kind: 'pending' });
    s = padReducer(s, {
      type: 'event',
      event: {
        type: 'message.created',
        message: msg({ role: 'candidate', userId: 'me', text: 'Is it sorted? ' }),
      },
    });
    expect(s.pending).toHaveLength(0);
    expect(s.messages).toHaveLength(1);
  });

  it('never regresses a finished run when a stale snapshot arrives later', () => {
    let s = initPadState(detail, 'me');
    const finished = run({
      status: 'finished',
      verdict: 'accepted',
      finishedAt: '2026-01-01T00:02:05.000Z',
    });
    s = padReducer(s, { type: 'event', event: { type: 'run.finished', run: finished } });
    s = padReducer(s, { type: 'run.upsert', run: run({}) });
    expect(s.runs[0]?.status).toBe('finished');
    expect(activeRun(s)).toBeUndefined();
    s = padReducer(s, {
      type: 'event',
      event: { type: 'run.progress', runId: finished.id, event: { type: 'compiling' } },
    });
    expect(s.progress[finished.id]).toBeUndefined();
  });
});

describe('chat order', () => {
  it('keeps arrival order even when the server clock is behind', () => {
    let s = initPadState(detail, 'me');
    s = padReducer(s, {
      type: 'pending.add',
      message: {
        localId: 'l1',
        text: 'Should I use a map?',
        via: 'text',
        createdAt: '2026-01-01T10:00:00.000Z',
        status: 'sending',
      },
    });
    s = padReducer(s, {
      type: 'event',
      event: { type: 'message.delta', messageId: msg({}).id, delta: 'Yes' },
    });
    s = padReducer(s, {
      type: 'event',
      event: {
        type: 'message.created',
        message: msg({ text: 'Yes', createdAt: '2026-01-01T09:59:00.000Z' }),
      },
    });
    const items = chatItems(s);
    expect(items.map((i) => i.kind)).toEqual(['pending', 'message']);
    s = padReducer(s, {
      type: 'event',
      event: {
        type: 'message.created',
        message: msg({
          id: '00000000-0000-4000-8000-0000000000bb',
          role: 'candidate',
          userId: 'me',
          text: 'Should I use a map?',
          createdAt: '2026-01-01T09:58:00.000Z',
        }),
      },
    });
    expect(chatItems(s).map((i) => (i.kind === 'message' ? i.message.role : i.kind))).toEqual([
      'candidate',
      'interviewer',
    ]);
  });
});

describe('quant rounds', () => {
  const view = (version: number, questions = 0): QuantRoundView => ({
    mode: 'ai',
    path: 'trader',
    subject: 'quant',
    total: 3,
    phase: questions === 0 ? 'pending' : 'asking',
    version,
    pause: null,
    pausedMs: 0,
    questions: Array.from({ length: questions }, (_, index) => ({
      index,
      topic: 'probability',
      topicTitle: 'Probability',
      difficulty: 'easy' as const,
      prompt: `Question ${index + 1}`,
      unit: null,
      posedAt: '2026-01-01T00:01:00.000Z',
      budgetSec: 420,
      closedAt: null,
      closedBy: null,
      hintsGiven: 0,
      posedMessageId: null,
      own: false,
      game: null,
      bankId: null,
    })),
  });
  const quant: PadDetail = {
    ...detail,
    pad: { ...detail.pad, format: 'quant', problemSlug: null },
    problem: null,
    round: view(0),
  };
  const updated = (round: QuantRoundView) =>
    ({ type: 'event', event: { type: 'round.updated', round } }) as const;

  it('keeps the view with the highest version, whatever order they arrive in', () => {
    let s = initPadState(quant, 'me');
    s = padReducer(s, updated(view(2, 2)));
    expect(s.round?.questions).toHaveLength(2);
    const before = s;
    s = padReducer(s, updated(view(1, 1)));
    expect(s).toBe(before);
    s = padReducer(s, updated(view(2, 2)));
    expect(s).toBe(before);
    s = padReducer(s, updated(view(3, 3)));
    expect(s.round?.version).toBe(3);
    expect(s.round?.questions.at(-1)?.prompt).toBe('Question 3');
  });
});

describe('catching up after the socket was down', () => {
  const id = (n: number) => `00000000-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`;
  const at = (min: number) => `2026-01-01T00:${String(min).padStart(2, '0')}:00.000Z`;
  const mine = (n: number, text: string) =>
    msg({ id: id(n), role: 'candidate', userId: 'me', text, createdAt: at(n) });
  const theirs = (n: number, text: string) => msg({ id: id(n), text, createdAt: at(n) });
  const texts = (s: Parameters<typeof chatItems>[0]) =>
    chatItems(s).map((i) =>
      i.kind === 'message'
        ? i.message.text
        : i.kind === 'pending'
          ? `${i.pending.text} (${i.pending.status})`
          : `${i.text}…`,
    );
  const pending = (localId: string, text: string, status: 'sending' | 'queued') => ({
    type: 'pending.add' as const,
    message: { localId, text, via: 'text' as const, createdAt: at(0), status },
  });
  const play = (
    state: ReturnType<typeof initPadState>,
    actions: Parameters<typeof padReducer>[1][],
  ) => actions.reduce(padReducer, state);

  it('puts missed messages in their place and settles what was being sent', () => {
    const s = play(initPadState({ ...detail, messages: [theirs(1, 'one')] }, 'me'), [
      pending('a', 'arrived', 'sending'),
      pending('b', 'lost', 'sending'),
      { type: 'socket.dropped' },
      pending('c', 'typed offline', 'queued'),
      { type: 'catchup.start' },
      // Live, after the reconnect and before the answer.
      { type: 'event', event: { type: 'message.created', message: theirs(9, 'nine') } },
      {
        type: 'catchup.done',
        detail: {
          ...detail,
          messages: [theirs(1, 'one'), mine(2, 'arrived'), theirs(3, 'three')],
        },
      },
    ]);
    expect(texts(s)).toEqual([
      'one',
      'arrived',
      'lost (failed)',
      'typed offline (queued)',
      'three',
      'nine',
    ]);
  });

  it('keeps a change that arrived while the older answer was on its way', () => {
    const joined = { userId: 'u2', name: 'Bo', role: 'collaborator' as const, guest: true };
    const s = play(initPadState(detail, 'me'), [
      { type: 'socket.dropped' },
      { type: 'catchup.start' },
      { type: 'event', event: { type: 'member.joined', member: joined } },
      { type: 'pad.patch', patch: { language: 'python' } },
      { type: 'catchup.done', detail: { ...detail, pad: { ...detail.pad, title: 'New' } } },
    ]);
    expect(s.pad).toMatchObject({ title: 'New', language: 'python' });
    expect(s.members).toEqual([joined]);
  });

  it('never brings an ended pad back', () => {
    const ended = { ...detail.pad, status: 'ended' as const, endedAt: at(5) };
    const s = play(initPadState(detail, 'me'), [
      { type: 'socket.dropped' },
      { type: 'catchup.start' },
      { type: 'pad.set', pad: { ...detail.pad, language: 'java' } },
      { type: 'catchup.done', detail: { ...detail, pad: ended } },
    ]);
    expect(s.pad).toMatchObject({ status: 'ended', endedAt: at(5) });
  });

  it('does not undo a finished run, nor keep a reply that was cut off', () => {
    const r = run({ status: 'finished' });
    const s = play(initPadState(detail, 'me'), [
      { type: 'event', event: { type: 'message.delta', messageId: id(7), delta: 'Half a rep' } },
      { type: 'socket.dropped' },
      { type: 'catchup.start' },
      { type: 'event', event: { type: 'run.finished', run: r } },
      { type: 'catchup.done', detail: { ...detail, runs: [{ ...r, status: 'running' }] } },
    ]);
    expect(s.runs).toEqual([r]);
    expect(texts(s)).toEqual([]);
  });
});

describe('code that was not submitted', () => {
  const submitted = (code: string, over: Partial<Run> = {}) =>
    run({ mode: 'submit', status: 'finished', sourceHash: sourceHash(code), ...over });
  it('is measured against the last submission that was judged', () => {
    const runs = [submitted('a'), submitted('b'), submitted('c', { cancelled: true })];
    expect(unsubmitted(runs, 'b', 'start')).toBeNull();
    expect(unsubmitted(runs, 'a', 'start')).toBe('changed');
    expect(unsubmitted([run({ mode: 'samples' })], 'a', 'start')).toBe('never');
  });
  it('is never claimed of the starter code, or without knowing what was submitted', () => {
    expect(unsubmitted([], 'start', 'start')).toBeNull();
    expect(unsubmitted([submitted('a', { sourceHash: undefined })], 'b', 'start')).toBeNull();
  });
});
