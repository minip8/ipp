import {
  generateScaffolds,
  type Message,
  type PadDetail,
  type QuantRoundView,
  type Run,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { activeRun, chatItems, initPadState, padReducer } from './state';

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
  round: null,
  interview: null,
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
