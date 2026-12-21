import {
  generateScaffolds,
  type Message,
  type PadDetail,
  type QuantRoundView,
  type Run,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { activeRun, chatItems, initPadState, newerRound, padReducer } from './state';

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
  it('follows the pad owner key: missing -> active -> rejected', () => {
    let s = initPadState(
      { ...detail, interviewerAvailable: false, interviewerKey: 'missing' },
      'me',
    );
    expect(s).toMatchObject({ interviewerKey: 'missing', interviewerAvailable: false });
    s = padReducer(s, { type: 'event', event: { type: 'interviewer.status', key: 'active' } });
    expect(s).toMatchObject({ interviewerKey: 'active', interviewerAvailable: true });
    s = padReducer(s, { type: 'event', event: { type: 'interviewer.thinking', active: true } });
    s = padReducer(s, { type: 'event', event: { type: 'interviewer.status', key: 'rejected' } });
    expect(s).toMatchObject({
      interviewerKey: 'rejected',
      interviewerAvailable: false,
      thinking: false,
    });
  });

  it('follows the interviewer model: status events and changes of the pad choice', () => {
    const model = {
      provider: 'openai' as const,
      id: 'gpt-d',
      chosen: false,
      defaultModel: 'gpt-d',
    };
    let s = initPadState({ ...detail, interviewerModel: model }, 'me');
    expect(s.interviewerModel).toEqual(model);
    const pad = s.pad;
    s = padReducer(s, {
      type: 'event',
      event: {
        type: 'pad.updated',
        pad: {
          ...pad,
          interviewer: { ...pad.interviewer, model: { provider: 'openai', id: 'gpt-x' } },
        },
      },
    });
    expect(s.interviewerModel).toMatchObject({ id: 'gpt-x', chosen: true });
    // A choice for another provider: the key provider's default.
    s = padReducer(s, {
      type: 'pad.set',
      pad: { ...pad, interviewer: { ...pad.interviewer, model: { provider: 'gemini', id: 'g' } } },
    });
    expect(s.interviewerModel).toMatchObject({ id: 'gpt-d', chosen: false });
    s = padReducer(s, { type: 'event', event: { type: 'interviewer.status', key: 'missing' } });
    expect(s.interviewerModel).toBeNull();
    s = padReducer(s, {
      type: 'event',
      event: { type: 'interviewer.status', key: 'active', model: { ...model, provider: 'gemini' } },
    });
    expect(s.interviewerModel?.provider).toBe('gemini');
  });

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
    // One item for the streamed message, where it started, now with the posted text.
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
    // Still thinking: the reply that follows has not arrived yet.
    expect(s.thinking).toBe(true);
    s = padReducer(s, { type: 'event', event: { type: 'message.created', message: msg({}) } });
    const after = padReducer(s, {
      type: 'event',
      event: { type: 'message.discarded', messageId: id },
    });
    expect(after).toBe(s);
  });

  it('ignores late deltas for a message that is already final', () => {
    let s = initPadState(detail, 'me');
    s = padReducer(s, { type: 'event', event: { type: 'message.created', message: msg({}) } });
    s = padReducer(s, {
      type: 'event',
      event: { type: 'message.delta', messageId: msg({}).id, delta: 'x' },
    });
    expect(s.streaming).toEqual({});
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

  it('keeps a collaborator message without touching our pending ones', () => {
    let s = initPadState(detail, 'me');
    s = padReducer(s, {
      type: 'pending.add',
      message: {
        localId: 'l1',
        text: 'same',
        via: 'text',
        createdAt: '2026-01-01T00:03:00.000Z',
        status: 'sending',
      },
    });
    s = padReducer(s, {
      type: 'event',
      event: {
        type: 'message.created',
        message: msg({ role: 'candidate', userId: 'other', text: 'same' }),
      },
    });
    expect(s.pending).toHaveLength(1);
  });

  it('never regresses a finished run when a stale snapshot arrives later', () => {
    let s = initPadState(detail, 'me');
    const finished = run({
      status: 'finished',
      verdict: 'accepted',
      finishedAt: '2026-01-01T00:02:05.000Z',
    });
    s = padReducer(s, { type: 'event', event: { type: 'run.finished', run: finished } });
    s = padReducer(s, { type: 'run.upsert', run: run({}) }); // POST response arriving after the WS result
    expect(s.runs[0]?.status).toBe('finished');
    expect(activeRun(s)).toBeUndefined();
    s = padReducer(s, {
      type: 'event',
      event: { type: 'run.progress', runId: finished.id, event: { type: 'compiling' } },
    });
    expect(s.progress[finished.id]).toBeUndefined();
  });

  it('tracks progress phases and streams file output', () => {
    let s = initPadState(detail, 'me');
    const r = run({ mode: 'file' });
    s = padReducer(s, { type: 'run.upsert', run: r });
    expect(activeRun(s)?.id).toBe(r.id);
    s = padReducer(s, {
      type: 'event',
      event: { type: 'run.progress', runId: r.id, event: { type: 'compiling' } },
    });
    expect(s.progress[r.id]?.phase).toBe('compiling');
    s = padReducer(s, {
      type: 'event',
      event: {
        type: 'run.progress',
        runId: r.id,
        event: { type: 'output', stream: 'stdout', chunk: 'a\n' },
      },
    });
    s = padReducer(s, {
      type: 'event',
      event: {
        type: 'run.progress',
        runId: r.id,
        event: { type: 'output', stream: 'stdout', chunk: 'b\n' },
      },
    });
    expect(s.progress[r.id]?.stdout).toBe('a\nb\n');
    s = padReducer(s, {
      type: 'event',
      event: { type: 'run.progress', runId: r.id, event: { type: 'running', done: 1, total: 4 } },
    });
    expect(s.progress[r.id]).toMatchObject({ phase: 'running', done: 1, total: 4 });
  });

  it('applies pad.updated and records server errors', () => {
    let s = initPadState(detail, 'me');
    s = padReducer(s, {
      type: 'event',
      event: { type: 'pad.updated', pad: { ...detail.pad, language: 'java' } },
    });
    expect(s.pad.language).toBe('java');
    s = padReducer(s, {
      type: 'event',
      event: { type: 'error', code: 'rate_limited', message: 'Slow down' },
    });
    expect(s.serverError?.code).toBe('rate_limited');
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
    // the echo of our message replaces the optimistic copy in place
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

describe('interview rooms', () => {
  const room: PadDetail = {
    ...detail,
    pad: { ...detail.pad, kind: 'room', shareToken: 'tok' },
    members: [{ userId: 'me', name: 'Hana', role: 'owner', guest: false }],
  };

  it('replaces the optimistic copy of the host message, which has the interviewer role', () => {
    let s = initPadState(room, 'me');
    s = padReducer(s, {
      type: 'pending.add',
      message: {
        localId: 'l1',
        text: 'Welcome',
        via: 'text',
        createdAt: '2026-01-01T10:00:00.000Z',
        status: 'sending',
      },
    });
    s = padReducer(s, {
      type: 'event',
      event: {
        type: 'message.created',
        message: msg({ role: 'interviewer', userId: 'me', text: 'Welcome' }),
      },
    });
    expect(s.pending).toEqual([]);
    expect(chatItems(s).map((i) => i.kind)).toEqual(['message']);
  });

  it('adds whoever joins, once', () => {
    const member = { userId: 'c', name: 'Casey', role: 'collaborator', guest: true } as const;
    let s = initPadState(room, 'me');
    s = padReducer(s, { type: 'event', event: { type: 'member.joined', member } });
    s = padReducer(s, { type: 'event', event: { type: 'member.joined', member } });
    expect(s.members.map((m) => m.name)).toEqual(['Hana', 'Casey']);
  });

  it('follows a change of problem and keeps the invite link', () => {
    let s = initPadState(room, 'me');
    s = padReducer(s, {
      type: 'event',
      event: {
        type: 'pad.problem',
        pad: { ...room.pad, problemSlug: null, shareToken: null },
        problem: null,
      },
    });
    expect(s.problem).toBeNull();
    expect(s.pad.problemSlug).toBeNull();
    expect(s.pad.shareToken).toBe('tok');
    // Broadcast pad updates carry no token either.
    s = padReducer(s, {
      type: 'event',
      event: { type: 'pad.updated', pad: { ...room.pad, language: 'python', shareToken: null } },
    });
    expect(s.pad.language).toBe('python');
    expect(s.pad.shareToken).toBe('tok');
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

  it('starts from the pad detail, and a coding pad has no round', () => {
    expect(initPadState(quant, 'me').round?.version).toBe(0);
    expect(initPadState(detail, 'me').round).toBeNull();
  });

  it('keeps the view with the highest version, whatever order they arrive in', () => {
    let s = initPadState(quant, 'me');
    s = padReducer(s, updated(view(2, 2)));
    expect(s.round?.questions).toHaveLength(2);
    // An older view (sent before, delivered after) is ignored, and so is a repeat.
    const before = s;
    s = padReducer(s, updated(view(1, 1)));
    expect(s).toBe(before);
    s = padReducer(s, updated(view(2, 2)));
    expect(s).toBe(before);
    s = padReducer(s, updated(view(3, 3)));
    expect(s.round?.version).toBe(3);
    expect(s.round?.questions.at(-1)?.prompt).toBe('Question 3');
  });

  it('takes a view on a pad that had none', () => {
    expect(newerRound(null, view(0))?.version).toBe(0);
  });
});
