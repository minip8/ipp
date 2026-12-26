import {
  createGameState,
  gameReview,
  postQuote,
  revealNext,
  settleGame,
  tradeQuote,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { REVEAL_TONE, revealRows, saidDuring } from './quant-logic';

describe('a market-making game’s review', () => {
  const DIE = [1, 2, 3, 4, 5, 6];
  const at = (s: number) => new Date(Date.UTC(2026, 0, 1, 12, 0, s));
  function played() {
    let s = createGameState(
      {
        title: 'Sum of three dice',
        components: [1, 2, 3].map((i) => ({ label: `Die ${i}`, faces: DIE })),
        payoff: 'sum',
        reveal: [0, 1],
        tick: 0.5,
        maxSize: 5,
      },
      [6, 2, 5],
    );
    const step = (out: ReturnType<typeof postQuote>) => {
      if (!out.ok) throw new Error(out.reason);
      s = out.state;
    };
    step(postQuote(s, { bid: 9.5, ask: 11.5, size: 2 }, at(1)));
    step(tradeQuote(s, { interviewerSide: 'buy', quantity: 2 }, at(2)));
    step(revealNext(s, at(3)));
    step(postQuote(s, { bid: 12, ask: 13, size: 3 }, at(4)));
    step(tradeQuote(s, { interviewerSide: 'sell', quantity: 3 }, at(5)));
    step(postQuote(s, { bid: 12, ask: 13, size: 1 }, at(6)));
    step(revealNext(s, at(7)));
    step(postQuote(s, { bid: 10, ask: 11, size: 1 }, at(8)));
    step(settleGame(s, at(9)));
    return gameReview(s);
  }

  it('compares the mid’s move on each reveal with the fair value’s', () => {
    const rows = revealRows(played());
    expect(rows.map((r) => [r.label, r.fairMove, r.midMove, r.verdict])).toEqual([
      ['Die 1', 2.5, 2, 'followed'],
      ['Die 2', -1.5, -2, 'overshot'],
    ]);
    expect(rows[0]?.verdictLabel).toBe('Moved with it');
    expect(rows[1]?.verdictLabel).toBe('Moved too far (133%)');
    const verdict = (fairAfter: number, midAfter: number | null, midBefore: number | null = 10) =>
      revealRows({
        reveals: [
          {
            at: at(0).toISOString(),
            component: 0,
            label: 'Die 1',
            value: 6,
            fairBefore: 10,
            fairAfter,
            midBefore,
            midAfter,
          },
        ],
      })[0];
    expect(verdict(12, 11)).toMatchObject({ verdict: 'partly', share: 0.5 });
    expect(verdict(12, 10.25)).toMatchObject({ verdict: 'barely' });
    expect(verdict(12, 9)).toMatchObject({ verdict: 'wrong_way' });
    expect(verdict(10, 11)).toMatchObject({ verdict: 'no_change', share: null });
    expect(verdict(12, null)).toMatchObject({
      verdict: 'no_quote',
      verdictLabel: 'No market after it',
    });
    expect(verdict(12, 11, null)).toMatchObject({ verdictLabel: 'No market before it' });
    expect(REVEAL_TONE.followed).toBe('ok');
  });
});

it('gives each question only what was said while it was open', () => {
  const at = (sec: number) => new Date(Date.UTC(2026, 0, 1, 12, 0, sec)).toISOString();
  const said = [5, 10, 20, 21, 40].map((s) => ({ createdAt: at(s) }));
  const during = (posedAt: string | null, closedAt: string | null) =>
    saidDuring({ posedAt, closedAt }, said).map((m) => new Date(m.createdAt).getUTCSeconds());
  expect(during(at(10), at(20))).toEqual([10, 20]);
  expect(during(at(21), null)).toEqual([21, 40]);
  // Never asked, or a report stored before these times were in it.
  expect(during(null, null)).toEqual([]);
});
