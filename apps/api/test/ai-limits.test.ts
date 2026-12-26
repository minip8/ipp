import { AiUsageStatus, aiLimitReason, PadDetail } from '@ipp/contracts';
import { aiUsage } from '@ipp/db';
import { eq } from '@ipp/db/orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { utcDay } from '../src/ai/limits';
import {
  Client,
  EventSocket,
  FakeInterviewer,
  flushRedis,
  type Harness,
  startApi,
  TEST_AI_KEY,
  until,
} from './helpers/harness';

let h: Harness;
let fake: FakeInterviewer;
beforeAll(async () => {
  await flushRedis();
  fake = new FakeInterviewer();
  h = await startApi({ fake });
});
afterAll(async () => h?.stop());
const written = new FakeInterviewer().assessment;
beforeEach(() => {
  fake.usage = {};
  fake.assessment = written;
});

let ip = 1;
const none = { costMicros: null, tokens: null, messages: null };

async function setup(name: string, opts: { key?: string | null; provider?: 'openrouter' } = {}) {
  const c = new Client(h.base, `100.72.${Math.floor(ip / 250)}.${ip++ % 250}`);
  const { id } = await c.signUp(name);
  if (opts.key !== null) await c.saveKey(opts.key ?? TEST_AI_KEY);
  const pad = (await c.post('/api/pads', { problemSlug: 'two-sum', language: 'python' })).json;
  return { c, id, pad: pad as { id: string } };
}

async function usage(
  userId: string,
  u: Partial<{
    messages: number;
    inputTokens: number;
    outputTokens: number;
    costMicros: number;
    unpricedTokens: number;
  }>,
) {
  await h.api.ctx.db
    .insert(aiUsage)
    .values({ userId, day: utcDay(), ...u })
    .onConflictDoUpdate({ target: [aiUsage.userId, aiUsage.day], set: u });
}

const budget = (padId: string) => fake.deps.checkBudget(padId);

const row = async (userId: string) =>
  (await h.api.ctx.db.select().from(aiUsage).where(eq(aiUsage.userId, userId)))[0];

describe('enforcement', () => {
  it('a cost cap stops the interviewer at its amount and not before', async () => {
    const { c, id, pad } = await setup('CostCap');
    await c.put('/api/ai-limits', { ...none, costMicros: 500_000 });
    await usage(id, { costMicros: 499_999, messages: 10_000, inputTokens: 1e8 });
    expect(await budget(pad.id)).toEqual({ ok: true });
    await usage(id, { costMicros: 500_000 });
    expect(await budget(pad.id)).toEqual({ ok: false, reason: aiLimitReason('cost') });
  });

  it('cost alone with unpriced usage today: the default message limit applies as well', async () => {
    const { c, id, pad } = await setup('Unpriced');
    await c.put('/api/ai-limits', { ...none, costMicros: 5_000_000 });
    const cap = h.api.ctx.config.aiDailyMessageLimit;
    await usage(id, { messages: cap + 5 });
    expect(await budget(pad.id)).toEqual({ ok: true });
    await usage(id, { unpricedTokens: 1 });
    expect(await budget(pad.id)).toEqual({ ok: false, reason: aiLimitReason('messages') });
    await usage(id, { messages: cap - 1 });
    expect(await budget(pad.id)).toEqual({ ok: true });
    await c.put('/api/ai-limits', { ...none, costMicros: 5_000_000, tokens: 1_000_000_000 });
    await usage(id, { messages: cap + 5 });
    expect(await budget(pad.id)).toEqual({ ok: true });
  });

  it('quiz grading and discussion respect the user’s caps and count as messages', async () => {
    const { c, id } = await setup('Quizzer');
    await c.put('/api/ai-limits', { ...none, messages: 2 });
    const answer = () =>
      c.post('/api/quiz/questions/tq-short/answers', {
        response: { type: 'short', text: 'Resources are released in destructors.' },
      });
    expect((await answer()).json.gradedBy).toBe('ai');
    await until(async () => (await row(id))?.messages === 1);
    expect((await answer()).json.gradedBy).toBe('ai');
    await until(async () => (await row(id))?.messages === 2);
    expect((await answer()).json).toMatchObject({ gradedBy: 'self', needsSelfGrade: true });

    const attempt = (
      await c.post('/api/quiz/attempts', { topics: ['test-topic'], mode: 'discussion' })
    ).json;
    const before = fake.discussionCalls.length;
    await c.post(`/api/quiz/attempts/${attempt.id}/discussion`, {
      questionId: 'tq-short',
      text: 'An answer',
    });
    expect(fake.discussionCalls.length).toBe(before);
    await c.put('/api/ai-limits', { ...none, messages: 10 });
    await c.post(`/api/quiz/attempts/${attempt.id}/discussion`, {
      questionId: 'tq-short',
      text: 'An answer',
    });
    expect(fake.discussionCalls.length).toBe(before + 1);
  });
});

describe('what a pad shows of its interviewer being over a limit', () => {
  const detail = async (c: Client, id: string) =>
    PadDetail.parse((await c.get(`/api/pads/${id}`)).json);

  it('its state and when it ends, to everyone in the pad, once, until the limit is raised', async () => {
    const { c, id, pad } = await setup('Paused');
    const { shareToken } = (await detail(c, pad.id)).pad;
    const friend = new Client(h.base, '100.72.200.1');
    await friend.signUp('Friend');
    await friend.post('/api/pads/join', { shareToken });
    const ws = await EventSocket.open(
      `${h.wsBase}/ws/pads/${pad.id}?ticket=${await friend.ticket(pad.id)}`,
    );
    const told = () =>
      ws.events.filter((e) => e.type === 'interviewer.status' && e.paused !== undefined);
    expect((await detail(friend, pad.id)).interviewerPaused).toBeNull();

    await usage(id, { messages: h.api.ctx.config.aiDailyMessageLimit });
    await budget(pad.id);
    await budget(pad.id);
    const news = await ws.waitFor('interviewer.status', (e) => Boolean(e.paused));
    const midnight = new Date();
    midnight.setUTCHours(24, 0, 0, 0);
    const paused = { resetsAt: midnight.toISOString() };
    expect(news).toEqual({ type: 'interviewer.status', key: 'active', paused });
    expect(told()).toHaveLength(1);
    expect((await detail(friend, pad.id)).interviewerPaused).toEqual(paused);

    await c.put('/api/ai-limits', { ...none, messages: 100_000 });
    await ws.waitFor('interviewer.status', (e) => e.paused === null);
    expect((await detail(friend, pad.id)).interviewerPaused).toBeNull();
    await c.put('/api/ai-limits', { ...none, messages: 1 });
    await until(() => told().length === 3);
    expect((await detail(c, pad.id)).interviewerPaused).toEqual(paused);
    ws.close();
  });

  it("the pad's own message limit does not come back", async () => {
    const { c, pad } = await setup('PadCap');
    const cap = h.api.ctx.config.limits.interviewerMessagesPerPad;
    h.api.ctx.config.limits.interviewerMessagesPerPad = 1;
    await fake.deps.saveMessage(pad.id, { kind: 'chat', intent: 'answer', text: 'Hi' });
    expect((await detail(c, pad.id)).interviewerPaused).toEqual({ resetsAt: null });
    h.api.ctx.config.limits.interviewerMessagesPerPad = cap;
  });

  it("a room's candidate learns nothing of the host's account", async () => {
    const { c, id } = await setup('HostLimits');
    const room = (
      await c.post('/api/pads', { kind: 'room', problemSlug: 'two-sum', language: 'python' })
    ).json;
    const guest = new Client(h.base, '100.72.200.2');
    await guest.post('/api/pads/join-guest', { shareToken: room.shareToken, name: 'Casey' });
    const ws = await EventSocket.open(
      `${h.wsBase}/ws/pads/${room.id}?ticket=${await guest.ticket(room.id)}`,
    );
    await usage(id, { messages: h.api.ctx.config.aiDailyMessageLimit });
    expect((await budget(room.id)).ok).toBe(false);
    await c.put('/api/ai-limits', { ...none, messages: 1 });
    expect((await detail(guest, room.id)).interviewerPaused).toBeNull();
    expect(ws.events.filter((e) => e.type === 'interviewer.status')).toEqual([]);
    ws.close();
  });
});

describe('a report without an assessment', () => {
  it('names the limit to the owner alone, and refuses to try until there is room again', async () => {
    const { c, id, pad } = await setup('Reporter');
    const friend = new Client(h.base, '100.72.9.1');
    await friend.signUp('Friend');
    const { shareToken } = (await c.get(`/api/pads/${pad.id}`)).json.pad;
    await friend.post('/api/pads/join', { shareToken });
    await c.put('/api/ai-limits', { ...none, messages: 1 });
    await usage(id, { messages: 1 });
    fake.assessment = null;
    await c.post(`/api/pads/${pad.id}/end`);
    const report = async (who: Client) => (await who.get(`/api/pads/${pad.id}/report`)).json;
    await until(async () => (await report(c)).status === 'ready');
    const mine = await report(c);
    expect(mine).toMatchObject({
      assessmentUnavailable: 'failed',
      assessmentLimit: aiLimitReason('messages'),
    });
    expect((await report(friend)).assessmentLimit).toBeNull();

    const ask = () => c.post(`/api/pads/${pad.id}/report/assessment`);
    const refused = await ask();
    expect(refused.status).toBe(409);
    expect(refused.json.error.code).toBe('ai_limit_reached');
    expect((await report(c)).status).toBe('ready');
    await c.put('/api/ai-limits', { ...none, messages: 5 });
    expect((await report(c)).assessmentLimit).toBeNull();
    expect((await ask()).json.status).toBe('pending');
  });
});

describe('cost per call', () => {
  const reply = async (c: Client, padId: string) => {
    const ws = await EventSocket.open(
      `${h.wsBase}/ws/pads/${padId}?ticket=${await c.ticket(padId)}`,
    );
    ws.send({ type: 'chat.send', text: 'hello' });
    await ws.waitFor('message.created', (e) => e.message.role === 'interviewer');
    ws.close();
  };

  it('accumulates priced, reported and unpriced calls', async () => {
    const { c, id, pad } = await setup('Spender');
    fake.usage = {
      provider: 'anthropic',
      model: 'claude-opus-5-5',
      inputTokens: 600,
      cacheReadInputTokens: 300,
      cacheCreationInputTokens: 100,
      outputTokens: 100,
    };
    await reply(c, pad.id);
    const opus = 2_400 + 60 + 500 + 2_000;
    await until(async () => (await row(id))?.costMicros === opus);

    fake.usage = { provider: 'openrouter', model: 'vendor/priced', inputTokens: 1_000 };
    await reply(c, pad.id);
    await until(async () => (await row(id))?.costMicros === opus + 1_000 + 10 * 2);

    fake.usage = {
      provider: 'openrouter',
      model: 'vendor/priced',
      inputTokens: 1_000,
      reportedCostMicros: 777,
    };
    await reply(c, pad.id);
    await until(async () => (await row(id))?.costMicros === opus + 1_020 + 777);

    fake.usage = { provider: 'gemini', model: 'gemini-nobody-priced' };
    await reply(c, pad.id);
    await until(async () => (await row(id))?.unpricedTokens === 110);
    fake.usage = {};
    await reply(c, pad.id);
    await until(async () => (await row(id))?.unpricedTokens === 220);

    const r = await row(id);
    expect(r?.costMicros).toBe(opus + 1_797);
    expect(r?.inputTokens).toBe(1_000 + 1_000 + 1_000 + 100 + 100);
    const s = AiUsageStatus.parse((await c.get('/api/ai-usage')).json);
    expect(s.usage).toMatchObject({
      costMicros: opus + 1_797,
      unpricedTokens: 220,
      messages: 5,
      totalTokens: r ? r.inputTokens + r.outputTokens : -1,
    });
  });
});
