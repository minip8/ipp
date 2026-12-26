import {
  createGameState,
  gameView,
  type postQuote,
  type QuantGameView,
  quoteProblem,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { checkDraft } from './logic';

const DIE = [1, 2, 3, 4, 5, 6];
const GAME = {
  title: 'Sum of three dice',
  components: [
    { label: 'Die 1', faces: DIE },
    { label: 'Die 2', faces: DIE },
    { label: 'Die 3', faces: DIE },
  ],
  payoff: 'sum' as const,
  reveal: [0, 1],
  tick: 0.5,
  maxSize: 5,
};

function play(steps: ((s: ReturnType<typeof createGameState>) => unknown)[]) {
  let state = createGameState(GAME, [6, 2, 5]);
  steps.forEach((f, i) => {
    const out = f(state) as ReturnType<typeof postQuote>;
    if (!out.ok) throw new Error(`step ${i} refused: ${out.reason}`);
    state = out.state;
  });
  return gameView(state);
}

describe('the quote form', () => {
  const spec = { tick: 0.5, maxSize: 5 };
  const check = (bid: string, ask: string, size: string) => checkDraft(spec, { bid, ask, size });

  it('agrees with quoteProblem on every market it accepts or refuses', () => {
    const prices = ['-1', '0', '0.25', '0.5', '9.5', '10', '10.3', '11.5', 'abc'];
    const sizes = ['0', '1', '3', '5', '6', '2.5'];
    for (const bid of prices)
      for (const ask of prices)
        for (const size of sizes) {
          const c = check(bid, ask, size);
          const problem = quoteProblem(spec, {
            bid: Number(bid),
            ask: Number(ask),
            size: Number(size),
          });
          expect(c.quote !== null, `${bid} / ${ask} × ${size}`).toBe(problem === null);
          expect(Object.keys(c.errors).length > 0, `${bid} / ${ask} × ${size}`).toBe(
            problem !== null,
          );
        }
  });

  it('reads a decimal comma as a point, and nothing that could be thousands', () => {
    expect(check('9,5', '11,5', '1').quote).toEqual({ bid: 9.5, ask: 11.5, size: 1 });
    expect(check('-0,5', ',5', '1').quote).toEqual({ bid: -0.5, ask: 0.5, size: 1 });
    for (const bad of ['1,000', '1,2,5', '1.5,5', ',', '5,'])
      expect(check(bad, '2000', '1').quote).toBeNull();
  });
});

const _typed: QuantGameView = play([]);
void _typed;
