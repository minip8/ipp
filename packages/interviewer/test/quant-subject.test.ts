import { describe, expect, it } from 'vitest';
import type { ModelRequest } from '../src/model';
import { QUANT_CORE, quantCore } from '../src/quant/prompts';
import type { StagePosition } from '../src/types';
import type { Reply } from './harness';
import {
  defaultQuantRespond,
  privateTokens,
  promptToken,
  quantHarness,
  TECH_BANK,
  taskOf,
  turn,
} from './quant-harness';

const lastSystem = (req: ModelRequest) => {
  const last = req.messages[req.messages.length - 1];
  return last?.role === 'system' && typeof last.content === 'string' ? last.content : '';
};
const system0 = (req: ModelRequest) => (req.system as { text: string }[])[0]?.text ?? '';

function scripted(script: Record<string, (n: number, req: ModelRequest) => Reply>) {
  const seen: Record<string, number> = {};
  return (req: ModelRequest, n: number): Reply => {
    const task = taskOf(req);
    seen[task] = (seen[task] ?? 0) + 1;
    const f = script[task];
    return f ? f(seen[task] as number, req) : defaultQuantRespond(req, n);
  };
}

const MIDDLE: StagePosition = { index: 1, total: 3, next: 'coding' };

describe('a technical round through the platform', () => {
  it('runs on the technical core; the model never sees a later question or an earlier answer', async () => {
    const h = quantHarness({
      bank: TECH_BANK,
      questions: 3,
      subject: 'technical',
      path: null,
      respond: scripted({
        reply: (n) =>
          [
            turn({ action: 'stay', message: 'Why does `brk` not allocate it?' }),
            turn({ action: 'hint', hint_rung: 0, message: 'What happens on the first touch?' }),
            turn({ action: 'follow_up', message: 'And a read before any write?' }),
            turn({ action: 'close', message: "That's right.", score: 0.8, summary: 'Good.' }),
            turn({ action: 'stay', message: 'Are you sure atomics fix every race?' }),
            turn({ action: 'close', message: "Let's move on.", score: 0.4, summary: 'Partial.' }),
          ][n - 1] ?? turn({ action: 'stay', message: 'Go on.' }),
      }),
    });
    await h.start();
    for (const text of ['brk grows the heap', 'stuck, hint?', 'page fault!', 'zero page'])
      await h.say(text);
    expect(h.round.current).toBe(1);
    expect(h.round.questions[0]?.hintRungs).toEqual([0]);
    await h.say('they are the same; atomics fix it');
    await h.say('not sure');
    expect(h.round.current).toBe(2);
    await h.advanceTo(h.roundEndsAt.getTime());
    expect(h.context().round.phase).toBe('finished');

    expect(h.calls.length).toBeGreaterThan(5);
    const technical = quantCore('technical');
    for (const call of h.calls) {
      expect(system0(call.req)).toBe(technical);
      const text = JSON.stringify(call.req);
      for (const w of ['Trader round', 'quant round']) expect(text).not.toContain(w);
      for (let j = 0; j < 3; j++) {
        if (j > call.current) expect(text).not.toContain(promptToken(j));
        if (j !== call.current)
          for (const token of privateTokens(j)) expect(text).not.toContain(token);
      }
    }
    const opening = h.calls[0]?.req as ModelRequest;
    expect(JSON.stringify(opening.system)).toContain('This is a technical fundamentals round');
    const reply = h.calls.find((c) => taskOf(c.req) === 'reply')?.req as ModelRequest;
    expect(lastSystem(reply)).toContain('never let a wrong claim pass');
    expect(lastSystem(reply)).not.toContain('if a number is tentative');
  });
});

describe('a stage of a staged interview', () => {
  it('a middle stage through the platform: the state, the opening and the last close', async () => {
    const h = quantHarness({
      questions: 2,
      durationMin: 15,
      stage: MIDDLE,
      respond: scripted({
        reply: () => turn({ action: 'close', message: 'Right.', score: 1, summary: 'Fine.' }),
      }),
    });
    await h.start();
    const opening = h.calls[0]?.req as ModelRequest;
    expect(lastSystem(opening)).toContain('two questions, one at a time');
    expect(lastSystem(opening)).toContain('This is the second of three parts');
    expect(lastSystem(opening)).toContain('Interview: this session is the second of three parts');
    await h.say('1/6, final');
    await h.say('done, final');
    const last = h.calls.at(-1)?.req as ModelRequest;
    expect(lastSystem(last)).toContain(
      'The interview goes on after it: wrap up this part as the Interview line below says.',
    );
    expect(h.context().round.phase).toBe('finished');
    for (const call of h.calls) {
      expect(system0(call.req)).toBe(QUANT_CORE);
      expect(JSON.stringify(call.req.system)).not.toContain('Interview:');
      expect(JSON.stringify(call.req.messages.slice(0, -1))).not.toContain('Interview:');
    }
  });
});
