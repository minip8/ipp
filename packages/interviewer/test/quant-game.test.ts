import type { ServerEvent } from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import type { ModelRequest } from '../src/model';
import { QUANT_MESSAGES } from '../src/quant/round';
import type { Reply } from './harness';
import {
  defaultQuantRespond,
  type QuantHarness,
  quantHarness,
  taskOf,
  turn,
} from './quant-harness';

function scripted(script: Record<string, (n: number, req: ModelRequest) => Reply>) {
  const seen: Record<string, number> = {};
  return (req: ModelRequest, n: number): Reply => {
    const task = taskOf(req);
    seen[task] = (seen[task] ?? 0) + 1;
    const f = script[task];
    return f ? f(seen[task] as number, req) : defaultQuantRespond(req, n);
  };
}
const lastSystem = (req: ModelRequest) => {
  const last = req.messages[req.messages.length - 1];
  return last?.role === 'system' && typeof last.content === 'string' ? last.content : '';
};
type Delta = Extract<ServerEvent, { type: 'message.delta' }>;
const deltas = (h: QuantHarness, from = 0) =>
  h.events.slice(from).filter((e): e is Delta => e.type === 'message.delta');
const streamedText = (h: QuantHarness, from = 0) =>
  deltas(h, from)
    .map((d) => d.delta)
    .join('');
const closeQ1 = turn({ action: 'close', message: 'Right.', score: 1, summary: 'Fine.' });

async function atGame(replies: (n: number, req: ModelRequest) => Reply) {
  const h = quantHarness({
    game: {},
    respond: scripted({ reply: (n, req) => (n === 1 ? closeQ1 : replies(n - 1, req)) }),
  });
  await h.start();
  await h.say('One sixth, final answer.');
  expect(h.round.current).toBe(1);
  expect(h.posted().at(-1)?.text).toContain('GAME-PROMPT');
  return h;
}
const lastSaid = (h: QuantHarness) => h.interviewerSaid().at(-1)?.text;

describe('a game played through the round', () => {
  it('quote, trade and reveal, a new quote, an informed trade, and a close that settles it', async () => {
    const script: Reply[] = [
      turn({
        action: 'stay',
        trade: 'buy',
        quantity: 2,
        reveal: true,
        message: 'Where is your market now?',
      }),
      turn({ action: 'stay', trade: 'sell', quantity: 1, message: 'What is your position?' }),
      turn({ action: 'stay', message: 'Fair enough. Post a market.' }),
      turn({ action: 'stay', reveal: true, message: 'New market, please.' }),
      turn({ action: 'stay', trade: 'sell', quantity: 3, message: 'What do my trades tell you?' }),
      turn({ action: 'close', message: "Let's stop there.", score: 0.6, summary: 'Moved well.' }),
    ];
    const h = await atGame((n) => script[n - 1] ?? turn({ action: 'stay', message: 'Hm.' }));
    const g = () => h.game();

    expect(await h.quote(9.5, 11.5, 2)).toBe('9.5 bid, 11.5 offered, 2 lots');
    expect(h.applied().at(-1)).toMatchObject({
      type: 'turn',
      action: 'stay',
      game: { trade: { interviewerSide: 'buy', quantity: 2 }, reveal: true },
    });
    expect(lastSaid(h)).toBe(
      'I buy 2 at your offer of 11.5. Die 1 shows 6. Where is your market now?',
    );
    expect(g()).toMatchObject({ position: -2, cash: 23, revealed: 1, quote: null });
    expect(h.gameLog.map((e) => e.kind)).toEqual(['quote', 'trade', 'reveal']);

    let mark = h.events.length;
    await h.quote(12.5, 13.5, 1);
    expect(lastSaid(h)).toBe('I sell 1 at your bid of 12.5. What is your position?');
    expect(streamedText(h, mark)).toBe(lastSaid(h));
    expect(deltas(h, mark)[0]?.messageId).toBe(h.interviewerSaid().at(-1)?.id);
    expect(g()).toMatchObject({ position: -1, cash: 10.5, revealed: 1, quote: null });

    const req2 = h.turnCalls().at(-1)?.req as ModelRequest;
    const books2 = lastSystem(req2);
    expect(books2).toContain('Live quote: 12.5 bid, 13.5 offered, 1 lot');
    expect(books2).toContain('Candidate: short 2, cash +23');
    expect(books2).toContain('Public fair value now (given what has been shown): 13,');
    expect(books2).toContain('Die 1 = 6 (shown)');
    expect(JSON.stringify(req2.messages.at(-2))).toContain('source=\\"quote\\"');

    await h.say('I think I am short one now.');
    expect(lastSaid(h)).toBe('Fair enough. Post a market.');
    expect(lastSystem(h.turnCalls().at(-1)?.req as ModelRequest)).toContain('Live quote: none.');
    expect(JSON.stringify(h.turnCalls().at(-1)?.req.messages.at(-2))).not.toContain('source=');

    mark = h.events.length;
    await h.quote(12, 14, 3);
    expect(deltas(h, mark)).toEqual([]);
    expect(lastSaid(h)).toBe('Die 2 shows 2. New market, please.');
    expect(g()).toMatchObject({ position: -1, revealed: 2, quote: null });

    await h.quote(14, 15, 3);
    expect(lastSaid(h)).toBe('I sell 3 at your bid of 14. What do my trades tell you?');
    expect(g()).toMatchObject({ position: 2, cash: -31.5 });
    expect(lastSystem(h.turnCalls().at(-1)?.req as ModelRequest)).toContain(
      'Nothing is left to reveal',
    );

    await h.say("I'd like to stop here.");
    expect(h.applied().at(-1)).toMatchObject({ type: 'close', by: 'interviewer' });
    const closing = h.interviewerSaid().at(-1)?.text;
    expect(closing).toBe(
      "That settles the game at 13 (Die 1: 6, Die 2: 2, Die 3: 5). You finish long 2, a loss of 5.5. Let's stop there.",
    );
    expect(g().settlement).toMatchObject({ value: 13, pnl: -5.5 });
    expect(h.round.questions[1]?.verdict).toEqual({ score: 0.6, summary: 'Moved well.' });
    expect(h.round.current).toBe(2);
    expect(h.gameLog.map((e) => e.kind)).toEqual([
      'quote',
      'trade',
      'reveal',
      'quote',
      'trade',
      'quote',
      'reveal',
      'quote',
      'trade',
      'settle',
    ]);

    const said = h.interviewerSaid().map((m) => m.text);
    for (const t of h.gameLog)
      if (t.kind === 'trade')
        expect(
          said.some((s) => s.includes(` ${t.quantity} at your `) && s.includes(String(t.price))),
        ).toBe(true);

    const hidden = ['Die 2 shows', 'Die 3 is', 'settles the game'];
    for (const d of deltas(h)) for (const x of hidden) expect(d.delta).not.toContain(x);
  });

  it('a close may carry a last trade, made before the settlement, in one step', async () => {
    const h = await atGame(() =>
      turn({
        action: 'close',
        trade: 'buy',
        quantity: 5,
        reveal: true,
        message: "That's the game.",
        score: 0.5,
        summary: 'S.',
      }),
    );
    await h.quote(9.5, 11.5, 2);
    const close = h.applied().at(-1);
    expect(close).toMatchObject({
      type: 'close',
      game: { trade: { interviewerSide: 'buy', quantity: 2 } },
    });
    expect(close && 'game' in close && close.game?.reveal).toBeFalsy();
    expect(lastSaid(h)).toBe(
      "I buy 2 at your offer of 11.5. That settles the game at 13 (Die 1: 6, Die 2: 2, Die 3: 5). You finish short 2, a loss of 3. That's the game.",
    );
    expect(h.game().settlement?.pnl).toBe(-3);
    expect(h.quantTraces().at(-1)?.adjusted).toEqual([
      'quantity 5 -> 2',
      'reveal dropped: the close settles the game',
    ]);
  });
});

describe('words and books never disagree', () => {
  it('a trade with no live quote is dropped before anything is said, and the words alone are posted', async () => {
    const h = await atGame(() =>
      turn({ action: 'stay', trade: 'buy', quantity: 1, message: 'Make me a market first.' }),
    );
    const mark = h.events.length;
    await h.say('What do you want me to do?');
    expect(h.applied().at(-1)).not.toHaveProperty('game');
    expect(lastSaid(h)).toBe('Make me a market first.');
    expect(streamedText(h, mark)).toBe('Make me a market first.');
    expect(h.game()).toMatchObject({ position: 0, events: [] });
    expect(h.quantTraces().at(-1)?.adjusted).toEqual(['trade dropped: no live quote']);
  });
});

describe('a quote landing while a turn is in flight', () => {
  it('the turn’s step is stale and dropped; the new quote is then answered, on fresh books', async () => {
    let release: (s: string) => void = () => {};
    const first = turn({ action: 'stay', trade: 'buy', quantity: 2, message: 'Thanks.' });
    let h: QuantHarness | null = null;
    h = await atGame((n) => {
      if (n === 1)
        return {
          wait: new Promise<string>((r) => {
            release = r;
          }),
          partial: first.slice(0, first.indexOf('Thanks') + 3),
        };
      return turn({ action: 'stay', trade: 'buy', quantity: 1, message: 'And now?' });
    });
    const hh = h;
    hh.postQuote(9.5, 11.5, 2);
    hh.iv.handle(hh.padId, {
      type: 'candidate_message',
      text: '9.5 bid, 11.5 offered, 2 lots',
      via: 'text',
      userId: 'u1',
    });
    await new Promise((r) => setTimeout(r, 5));
    hh.postQuote(10, 10.5, 1);
    hh.iv.handle(hh.padId, {
      type: 'candidate_message',
      text: '10 bid, 10.5 offered, 1 lot',
      via: 'text',
      userId: 'u1',
    });
    expect(streamedText(hh)).toContain('I buy 2 at your offer of 11.5. Tha');
    release(first);
    await hh.iv.idle(hh.padId);
    const refused = hh.steps.filter((s) => !s.result.ok);
    expect(refused.map((s) => s.result)).toEqual([{ ok: false, reason: 'stale' }]);
    expect(hh.game()).toMatchObject({ position: -1, cash: 10.5 });
    expect(lastSaid(hh)).toBe('I buy 1 at your offer of 10.5. And now?');
    expect(hh.interviewerSaid().some((m) => m.text.includes('11.5'))).toBe(false);
    const discarded = hh.events.filter((e) => e.type === 'message.discarded');
    expect(discarded).toHaveLength(1);
  });
});

describe('the clock and failures on a game', () => {
  it('a close for time settles the game, with the canned line when the model fails', async () => {
    const h = quantHarness({
      game: {},
      respond: scripted({
        reply: (n) => (n === 1 ? closeQ1 : turn({ action: 'stay', message: 'Tighter, please.' })),
        nudge: () => ({ error: 'transient' }),
        timeout: () => ({ error: 'transient' }),
      }),
    });
    await h.start();
    await h.say('One sixth, final answer.');
    await h.quote(9.5, 11.5, 2);
    const c = h.clock();
    await h.advanceTo(c.posedAt + c.budgetMs + c.graceMs + 6000);
    expect(h.interviewerSaid().some((m) => m.text === QUANT_MESSAGES.gameNudge)).toBe(true);
    const close = h.applied().find((s) => s.type === 'close' && s.by === 'timeout');
    expect(close).toMatchObject({ verdict: null });
    expect(close && close.type === 'close' ? close.say : null).toBe(
      `That settles the game at 13 (Die 1: 6, Die 2: 2, Die 3: 5). We made no trades. ${QUANT_MESSAGES.timeout}`,
    );
    expect(h.game(1).settlement).toMatchObject({ value: 13, pnl: 0 });
    expect(h.round.current).toBe(2);
  });
});
