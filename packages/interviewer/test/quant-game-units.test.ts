import {
  createGameState,
  postQuote,
  type QuantGameState,
  revealNext,
  tradeQuote,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { moveFacts, normaliseGameMove } from '../src/quant/game';
import { MessageStream, type StreamGate } from '../src/quant/stream';
import { normaliseTurn, parseTurn, type QuantTurn, type TurnBooks } from '../src/quant/turn';
import { GAME, turn } from './quant-harness';

const T = (s: number) => new Date(Date.parse('2026-11-26T10:00:00.000Z') + s * 1000);
const fresh = () => createGameState(GAME, [6, 2, 5]);
const ok = <S>(r: { ok: true; state: S } | { ok: false; reason: string }): S => {
  if (!r.ok) throw new Error(r.reason);
  return r.state;
};
const quoted = (bid: number, ask: number, size = 2, s: QuantGameState = fresh()) =>
  ok(postQuote(s, { bid, ask, size }, T(10)));

const raw = (o: Partial<{ trade: string; quantity: number; reveal: boolean }>) => ({
  trade: 'none',
  quantity: 0,
  reveal: false,
  ...o,
});

describe('normaliseGameMove', () => {
  it('every move it lets through is one the engine accepts, on every reachable state', () => {
    let seed = 7;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) % 2 ** 31;
      return seed / 2 ** 31;
    };
    for (let g = 0; g < 200; g++) {
      let s = createGameState(GAME, [1 + Math.floor(rand() * 6), 1 + Math.floor(rand() * 6), 3]);
      for (let k = 0; k < 12; k++) {
        if (rand() < 0.5) {
          const bid = Math.floor(rand() * 30) / 2;
          s = ok(
            postQuote(
              s,
              {
                bid,
                ask: bid + 0.5 + Math.floor(rand() * 6) / 2,
                size: 1 + Math.floor(rand() * 5),
              },
              T(k),
            ),
          );
        }
        const r = raw({
          trade: ['none', 'buy', 'sell', 'hold'][Math.floor(rand() * 4)] as string,
          quantity: Math.floor(rand() * 9) - 2,
          reveal: rand() < 0.4,
        });
        const closing = rand() < 0.1;
        const { move } = normaliseGameMove(s, r, closing);
        if (move.trade) s = ok(tradeQuote(s, move.trade, T(k)));
        if (move.reveal) s = ok(revealNext(s, T(k)));
        if (closing) break;
      }
    }
  });
});

describe('normaliseTurn on a game', () => {
  const books = (game: QuantGameState | null): TurnBooks => ({
    hintRungs: [],
    hintsAvailable: 2,
    followUpAsked: false,
    game,
  });
  const out = (o: Partial<QuantTurn> & { action: QuantTurn['action'] }) =>
    parseTurn(turn(o)) as QuantTurn;
  const reply = { forced: null, via: 'text' as const, fallback: null };

  it('ignores a move on a bank question, and notes it', () => {
    expect(
      normaliseTurn(
        out({ action: 'stay', trade: 'buy', quantity: 1, message: 'Hm.' }),
        books(null),
        reply,
      ),
    ).toEqual({ type: 'turn', action: 'stay', say: 'Hm.', adjusted: ['move ignored: not a game'] });
  });
});

describe('the stream gate', () => {
  const gate =
    (state: QuantGameState): StreamGate =>
    (head) => {
      if (head.action === 'close') return null;
      if (head.trade === null || head.quantity === null || head.reveal === null) return null;
      const { move } = normaliseGameMove(
        state,
        { trade: head.trade, quantity: head.quantity, reveal: head.reveal },
        false,
      );
      if (move.reveal) return null;
      return moveFacts(state, move, false).join(' ');
    };

  it('waits for the message to begin, and hides it when the move comes after it', () => {
    const m = new MessageStream(gate(quoted(9.5, 11.5)));
    expect(m.push('{"reason":"r","action":"stay","trade":"buy",')).toBe('');
    expect(m.push('"quantity":1,"reveal":false,"hint_rung":0,"message":"Go')).toBe(
      'I buy 1 at your offer of 11.5. Go',
    );
    const late = new MessageStream(gate(quoted(9.5, 11.5)));
    expect(
      late.push('{"action":"stay","message":"Go on","trade":"buy","quantity":1,"reveal":false}'),
    ).toBe('');
  });
});
