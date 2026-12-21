import type { QuantClock } from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { closingEndsRound, quantDue } from '../src/quant/clock';
import { parseModelJson, repairJsonEscapes, repairLatexEscapes } from '../src/quant/latex';
import { hintRungFor, normaliseTurn, type QuantTurn } from '../src/quant/turn';

const decoded = (s: string) => JSON.parse(`"${s}"`) as string;

describe('repairLatexEscapes', () => {
  it('restores commands that single backslashes turned into control characters', () => {
    const cases: [string, string][] = [
      ['$\\frac{1}{2}$', '$\\frac{1}{2}$'],
      ['$\\binom{5}{2}$ and $\\beta$', '$\\binom{5}{2}$ and $\\beta$'],
      [
        '$3 \\times 4$, $\\text{odds}$, $\\theta$, $\\tau$',
        '$3 \\times 4$, $\\text{odds}$, $\\theta$, $\\tau$',
      ],
      ['$\\rho$ and $(x\\right)$', '$\\rho$ and $(x\\right)$'],
      ['$\\nu \\neq \\nabla f$', '$\\nu \\neq \\nabla f$'],
      ['$$\\frac{a}{b} \\times \\nu$$', '$$\\frac{a}{b} \\times \\nu$$'],
    ];
    for (const [model, want] of cases) {
      const s = decoded(model);
      expect(s).not.toBe(want);
      expect(repairLatexEscapes(s)).toBe(want);
    }
  });

  it('JSON with backslashes that start no escape is repaired before parsing', () => {
    const raw =
      '{"m":"$\\alpha + \\sigma$ costs \\$3, \\underline{x}, \\u00e9, a \\\\ b, \\"q\\""}';
    expect(() => JSON.parse(raw)).toThrow();
    expect(parseModelJson(raw)).toEqual({
      m: '$\\alpha + \\sigma$ costs \\$3, \\underline{x}, é, a \\ b, "q"',
    });
    expect(repairJsonEscapes('{"a":"\\n\\t\\\\"}')).toBe('{"a":"\\n\\t\\\\"}');
    expect(parseModelJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(parseModelJson('{nope')).toBeNull();
  });
});

const T = (t: Partial<QuantTurn> & { action: QuantTurn['action'] }): QuantTurn => ({
  reason: 'r',
  trade: 'none',
  quantity: 0,
  reveal: false,
  hint_rung: 0,
  message: '',
  score: 0,
  summary: '',
  note: '',
  ...t,
});
const books = { hintRungs: [] as number[], hintsAvailable: 3, followUpAsked: false };
const reply = { forced: null, via: 'text', fallback: null } as const;

describe('normaliseTurn', () => {
  it('hints: the next unused authored rung, never skipped or repeated; 0 for own words', () => {
    expect(hintRungFor(3, books)).toBe(1);
    expect(hintRungFor(1, books)).toBe(1);
    expect(hintRungFor(0, books)).toBe(0);
    expect(hintRungFor(1, { ...books, hintRungs: [1] })).toBe(0);
    expect(hintRungFor(7, { ...books, hintRungs: [1, 0] })).toBe(2);
    expect(hintRungFor(4, { ...books, hintRungs: [1, 2, 3] })).toBe(0);
    expect(hintRungFor(1, { ...books, hintsAvailable: 0 })).toBe(0);
    expect(hintRungFor(Number.NaN, books)).toBe(0);
    expect(
      normaliseTurn(T({ action: 'hint', hint_rung: 2, message: 'Colour it.' }), books, reply),
    ).toEqual({
      type: 'turn',
      action: 'hint',
      hintRung: 1,
      say: 'Colour it.',
    });
  });

  it('a close: score clamped to 0..1, an empty summary means no verdict', () => {
    expect(
      normaliseTurn(
        T({ action: 'close', message: 'Right.', score: 3, summary: ' Good. ' }),
        books,
        reply,
      ),
    ).toEqual({
      type: 'close',
      by: 'interviewer',
      say: 'Right.',
      verdict: { score: 1, summary: 'Good.' },
    });
    expect(
      normaliseTurn(T({ action: 'close', score: -2, summary: 'x' }), books, reply),
    ).toMatchObject({
      verdict: { score: 0 },
    });
    expect(
      normaliseTurn(T({ action: 'close', score: 0.456, summary: 'x' }), books, reply),
    ).toMatchObject({
      verdict: { score: 0.46 },
    });
    expect(
      normaliseTurn(T({ action: 'close', score: 0.8, summary: '  ' }), books, reply),
    ).toMatchObject({
      verdict: null,
    });
  });

  it('a forced turn closes whatever the model chose', () => {
    for (const action of ['silent', 'stay', 'hint', 'follow_up', 'close'] as const) {
      const move = normaliseTurn(T({ action, message: 'x', score: 0.5, summary: 's' }), books, {
        forced: 'timeout',
        via: null,
        fallback: null,
      });
      expect(move).toEqual({
        type: 'close',
        by: 'timeout',
        say: 'x',
        verdict: { score: 0.5, summary: 's' },
      });
    }
    expect(
      normaliseTurn(T({ action: 'stay' }), books, {
        forced: 'round_time',
        via: 'text',
        fallback: null,
      }),
    ).toMatchObject({ type: 'close', by: 'round_time', say: '', verdict: null });
  });
});

describe('the clock', () => {
  const c: QuantClock = {
    index: 0,
    posedAt: 1_000_000,
    budgetMs: 300_000,
    graceMs: 75_000,
    nudged: false,
    roundEndsAt: 1_000_000 + 1_800_000,
  };
  it('nudge at the budget, timeout after the grace, round time at the end; nothing before', () => {
    expect(quantDue(null, 5e12)).toBeNull();
    expect(quantDue(c, c.posedAt + 299_999)).toBeNull();
    expect(quantDue(c, c.posedAt + 300_000)).toBe('nudge');
    expect(quantDue({ ...c, nudged: true }, c.posedAt + 300_000)).toBeNull();
    expect(quantDue({ ...c, nudged: true }, c.posedAt + 375_000)).toBe('timeout');
    expect(quantDue(c, c.posedAt + 375_000)).toBe('timeout');
    expect(quantDue({ ...c, budgetMs: 2_000_000 }, c.roundEndsAt)).toBe('round_time');
  });
  it('closing the last question, or with under two minutes left, ends the round', () => {
    expect(closingEndsRound(c, 4, c.posedAt + 1000)).toBe(false);
    expect(closingEndsRound({ ...c, index: 3 }, 4, c.posedAt + 1000)).toBe(true);
    expect(closingEndsRound(c, 4, c.roundEndsAt - 119_000)).toBe(true);
    expect(closingEndsRound(null, 4, 0)).toBe(true);
  });
});
