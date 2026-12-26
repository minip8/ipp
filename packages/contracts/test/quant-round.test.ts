import { describe, expect, it } from 'vitest';
import {
  advanceRound,
  createQuantRound,
  publicRound,
  QUANT_BUDGET_MIN_SEC,
  type QuantAdvance,
  type QuantEffects,
  QuantGame,
  type QuantGameMove,
  type QuantPick,
  QuantQuestionView,
  type QuantRefusal,
  type QuantRoundState,
  QuantRoundState as QuantRoundStateSchema,
  type QuantRoundStep,
  QuantRoundView,
  quantClock,
  quantGamePick,
  quantPhase,
  quantQuestionCount,
  quantQuestionStatus,
  quantRoundEndsAt,
  quantTimeSec,
  roundNow,
} from '../src';

const T0 = Date.parse('2026-11-26T10:00:00.000Z');
const at = (sec: number) => new Date(T0 + sec * 1000);

const picks = (n: number, hints = 2): QuantPick[] =>
  Array.from({ length: n }, (_, i) => ({
    questionId: `secret-qid-${i}`,
    topic: i % 2 ? 'probability' : 'brainteasers',
    topicTitle: i % 2 ? 'Probability' : 'Brainteasers',
    difficulty: i === 0 ? 'easy' : i === 1 ? 'medium' : 'hard',
    prompt: `PROMPT-${i}: what is $\\frac{1}{${i + 2}}$?`,
    unit: i % 2 ? 'dollars' : null,
    hintsAvailable: hints,
  }));

function round(durationMin = 30, n = quantQuestionCount(durationMin), hints = 2) {
  let ids = 0;
  const r = {
    state: createQuantRound('trader', durationMin, picks(n, hints)),
    version: 0,
    endsAt: quantRoundEndsAt(new Date(T0), durationMin),
    try(step: QuantRoundStep, sec: number): QuantAdvance {
      return advanceRound(r.state, step, {
        version: r.version,
        now: at(sec),
        roundEndsAt: r.endsAt,
        newId: () => `00000000-0000-4000-8000-${String(++ids).padStart(12, '0')}`,
      });
    },
    apply(step: QuantRoundStep, sec: number): QuantEffects {
      const out = r.try(step, sec);
      if (!out.ok) throw new Error(`refused: ${out.reason} for ${JSON.stringify(step)}`);
      expect(out.version).toBe(r.version + 1);
      expect(() => QuantRoundStateSchema.parse(out.state)).not.toThrow();
      r.state = out.state;
      r.version = out.version;
      return out.effects;
    },
    refuse(step: QuantRoundStep, sec: number): QuantRefusal {
      const before = JSON.stringify(r.state);
      const out = r.try(step, sec);
      expect(JSON.stringify(r.state)).toBe(before);
      if (out.ok) throw new Error(`accepted: ${JSON.stringify(step)}`);
      return out.reason;
    },
    get v() {
      return r.version;
    },
    get cur() {
      return r.state.current;
    },
  };
  return r;
}

const verdict = (score = 0.75) => ({ score, summary: `VERDICT-SECRET ${score}` });
const start = (version: number) => ({ type: 'start' as const, version, say: 'Hello.' });
const turn = (
  version: number,
  index: number,
  extra: Partial<Extract<QuantRoundStep, { type: 'turn' }>> = {},
) => ({
  type: 'turn' as const,
  version,
  index,
  kind: 'chat' as const,
  say: 'Go on.',
  action: 'stay' as const,
  ...extra,
});
const close = (
  version: number,
  index: number,
  by: 'interviewer' | 'timeout' | 'round_time' = 'interviewer',
  v: { score: number; summary: string } | null = verdict(),
) => ({
  type: 'close' as const,
  version,
  index,
  kind: 'chat' as const,
  say: 'Right, moving on.',
  by,
  verdict: v,
});

describe('contracts: old payloads still parse', () => {
  it('the view schema strips every server-only field', () => {
    const r = round();
    r.apply(start(0), 0);
    const q = r.state.questions[0];
    const parsed = QuantQuestionView.parse({ ...q, index: 0, hintsGiven: 0 });
    for (const k of ['questionId', 'verdict', 'hintRungs', 'nudgedAt', 'subtopic']) {
      expect(parsed).not.toHaveProperty(k);
    }
  });
});

describe('advanceRound: refusals', () => {
  it('every step on an older version is stale', () => {
    const r = round();
    r.apply(start(0), 0);
    r.apply(turn(r.v, 0), 5);
    const old = r.v - 1;
    expect(r.refuse(turn(old, 0), 6)).toBe('stale');
    expect(r.refuse(close(old, 0), 6)).toBe('stale');
    r.apply(close(r.v, 0), 10);
    expect(r.refuse({ type: 'verdict', version: old, index: 0, verdict: verdict() }, 11)).toBe(
      'stale',
    );
  });

  it('hint rungs in order, none skipped, none twice, none beyond the authored ones', () => {
    const r = round(30, 4, 2);
    r.apply(start(0), 0);
    const hint = (hintRung?: number) => turn(r.v, 0, { action: 'hint', hintRung });
    expect(r.refuse(hint(), 1)).toBe('hint_rung');
    expect(r.refuse(hint(2), 1)).toBe('hint_rung');
    expect(r.refuse(hint(1.5), 1)).toBe('invalid');
    expect(r.refuse(hint(-1), 1)).toBe('invalid');
    expect(r.apply(hint(1), 2).say?.intent).toBe('hint');
    expect(r.refuse(hint(1), 3)).toBe('hint_rung');
    r.apply(hint(0), 4);
    r.apply(hint(0), 5);
    r.apply(hint(2), 6);
    expect(r.refuse(hint(3), 7)).toBe('hint_rung');
    expect(r.state.questions[0]?.hintRungs).toEqual([1, 0, 0, 2]);
    expect(publicRound(r.state, r.v).questions[0]?.hintsGiven).toBe(4);
    r.apply(turn(r.v, 0, { action: 'stay', hintRung: 3 }), 8);
    expect(r.state.questions[0]?.hintRungs).toEqual([1, 0, 0, 2]);
  });
});

describe('advanceRound: a round played through', () => {
  it('by timeouts: nudge at the budget, close after the grace, the clock closes the last', () => {
    const r = round(30);
    const fx = r.apply(start(0), 0);
    expect(fx.say).toEqual({ text: 'Hello.', kind: 'proactive', intent: 'greeting' });
    expect(fx.reveal).toEqual({
      index: 0,
      total: 4,
      messageId: '00000000-0000-4000-8000-000000000001',
      text: r.state.questions[0]?.prompt,
    });
    expect(r.state.questions[0]?.posedMessageId).toBe(fx.reveal?.messageId);

    const budgets: number[] = [];
    let t = 0;
    while (quantPhase(r.state) === 'asking') {
      const clock = quantClock(r.state, r.endsAt);
      if (!clock) throw new Error('no clock');
      expect(clock.index).toBe(r.cur);
      expect(clock.posedAt).toBe(T0 + t * 1000);
      budgets.push(clock.budgetMs / 1000);
      const nudgeAt = t + clock.budgetMs / 1000;
      const closeAt = nudgeAt + clock.graceMs / 1000;
      if (closeAt * 1000 + T0 >= clock.roundEndsAt) {
        const end = (clock.roundEndsAt - T0) / 1000;
        const last = r.apply(
          { ...close(r.v, r.cur, 'round_time', null), kind: 'proactive', say: 'Time.' },
          end,
        );
        expect(last).toMatchObject({ reveal: null, finished: true });
        expect(last.say?.intent).toBe('wrap_up');
        break;
      }
      r.apply(turn(r.v, r.cur, { kind: 'proactive', nudge: true }), nudgeAt);
      expect(quantClock(r.state, r.endsAt)?.nudged).toBe(true);
      const fxc = r.apply({ ...close(r.v, r.cur, 'timeout', null), kind: 'proactive' }, closeAt);
      expect(fxc.say?.intent).toBe(fxc.finished ? 'wrap_up' : 'feedback');
      t = closeAt;
    }
    expect(budgets).toEqual([435, 405, 360, 270]);
    expect(quantPhase(r.state)).toBe('finished');
    expect(r.state.current).toBe(4);
    expect(quantClock(r.state, r.endsAt)).toBeNull();
    expect(r.state.questions.map((q) => q.closedBy)).toEqual([
      'timeout',
      'timeout',
      'timeout',
      'round_time',
    ]);
    expect(r.state.questions.map(quantQuestionStatus)).toEqual([
      'timed_out',
      'timed_out',
      'timed_out',
      'unfinished',
    ]);
    expect(r.state.questions.map(quantTimeSec)).toEqual([525, 495, 450, 330]);
    const view = publicRound(r.state, r.v);
    expect(view.phase).toBe('finished');
    expect(view.questions.map((q) => q.budgetSec)).toEqual([435, 405, 360, 270]);
  });

  it('the round clock closes the round whatever is left', () => {
    const r = round(45);
    r.apply(start(0), 0);
    r.apply(close(r.v, 0), 2000);
    const fx = r.apply(close(r.v, 1, 'round_time', null), 2700);
    expect(fx.finished).toBe(true);
    expect(r.state.questions.map(quantQuestionStatus).slice(0, 3)).toEqual([
      'answered',
      'unfinished',
      'not_reached',
    ]);
  });
});

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function checkInvariants(s: QuantRoundState) {
  const phase = quantPhase(s);
  const posed = s.questions.map((q) => q.posedAt !== null);
  const k = posed.indexOf(false) === -1 ? posed.length : posed.indexOf(false);
  expect(posed.slice(k).every((p) => !p)).toBe(true);
  s.questions.forEach((q, i) => {
    if (q.posedAt === null) {
      expect(q).toMatchObject({ closedAt: null, verdict: null, hintRungs: [], budgetSec: null });
      return;
    }
    expect(q.budgetSec).toBeGreaterThanOrEqual(QUANT_BUDGET_MIN_SEC);
    const authored = q.hintRungs.filter((x) => x > 0);
    expect(authored).toEqual(authored.map((_, j) => j + 1));
    expect(authored.length).toBeLessThanOrEqual(q.hintsAvailable);
    const open = phase === 'asking' && i === s.current;
    expect(q.closedAt === null).toBe(open);
    if (q.verdict) expect(q.closedAt).not.toBeNull();
  });
  if (phase === 'asking') expect(k).toBe(s.current + 1);
}

describe('publicRound', () => {
  it('never leaks an id, a verdict or an unposed prompt, for any reachable state', () => {
    const accepted = new Set<string>();
    const finishedWith = new Set<number>();
    for (let seed = 1; seed <= 120; seed++) {
      const rand = rng(seed);
      const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)] as T;
      const durationMin = pick([20, 30, 45] as const);
      const r = round(durationMin, quantQuestionCount(durationMin), Math.floor(rand() * 3));
      let t = 0;
      for (let i = 0; i < 60; i++) {
        t += Math.floor(rand() * 200);
        const idx = rand() < 0.85 ? Math.max(0, r.cur) : Math.floor(rand() * 8) - 1;
        const version = rand() < 0.9 ? r.v : r.v - 1;
        const roll = rand();
        const kind = roll < 0.1 ? 0 : roll < 0.5 ? 1 : roll < 0.85 ? 2 : roll < 0.97 ? 3 : 4;
        const step: QuantRoundStep = [
          () => start(version),
          () =>
            turn(version, idx, {
              action: pick(['stay', 'hint', 'follow_up'] as const),
              hintRung: Math.floor(rand() * 4),
              nudge: rand() < 0.3,
              kind: pick(['chat', 'proactive'] as const),
            }),
          () =>
            close(
              version,
              idx,
              pick(['interviewer', 'timeout', 'round_time'] as const),
              rand() < 0.7 ? verdict(Math.round(rand() * 100) / 100) : null,
            ),
          (): QuantRoundStep => ({ type: 'verdict', version, index: idx, verdict: verdict(0.5) }),
          (): QuantRoundStep => ({ type: 'end' }),
        ][kind]?.() as QuantRoundStep;
        let res: QuantAdvance;
        try {
          res = r.try(step, t);
        } catch (err) {
          throw new Error(`seed ${seed}: threw on ${JSON.stringify(step)}: ${String(err)}`);
        }
        if (res.ok) {
          accepted.add(step.type);
          r.state = res.state;
          r.version = res.version;
        }
        checkInvariants(r.state);

        const view = publicRound(r.state, r.version);
        expect(QuantRoundView.parse(view)).toEqual(view);
        const json = JSON.stringify(view);
        expect(json).not.toContain('secret-qid');
        expect(json).not.toContain('VERDICT-SECRET');
        expect(json).not.toMatch(/"(verdict|questionId|hintRungs|nudgedAt|subtopic|score)"/);
        r.state.questions.forEach((q, qi) => {
          if (q.posedAt === null) expect(json).not.toContain(`PROMPT-${qi}:`);
          else expect(json).toContain(`PROMPT-${qi}:`);
        });
        const ended = publicRound(r.state, r.version, { bankIds: true });
        expect(ended.questions.map((q) => q.bankId)).toEqual(
          r.state.questions
            .filter((q) => q.posedAt !== null)
            .map((q) => (q.game ? null : q.questionId)),
        );
        for (const q of view.questions) {
          expect(Object.keys(q).sort()).toEqual(Object.keys(QuantQuestionView.shape).sort());
        }
      }
      if (quantPhase(r.state) === 'finished') {
        finishedWith.add(r.state.questions.filter((q) => q.posedAt !== null).length);
      }
    }
    expect([...accepted].sort()).toEqual(['close', 'end', 'start', 'turn', 'verdict']);
    expect(finishedWith.size).toBeGreaterThanOrEqual(5);
  }, 30_000);
});

const GAME = QuantGame.parse({
  id: 'secret-game-id',
  topic: 'betting-market-making',
  title: 'Three dice',
  difficulty: 'medium',
  prompt: 'GAME-PROMPT: make me a market on the sum of three dice.',
  components: [1, 2, 3].map((i) => ({ label: `Die ${i}`, faces: [1, 2, 3, 4, 5, 6] })),
  payoff: 'sum',
  reveal: [0, 1],
  tick: 0.5,
  maxSize: 5,
  counterparty: 'COUNTERPARTY-SECRET',
  hints: ['HINT-SECRET'],
  explanation: 'EXPLANATION-SECRET',
  expect: { fair: 10.5, sd: 2.958, min: 3, max: 18 },
});

function gameRound() {
  const r = round(30);
  const ps = picks(4);
  const draws = [5.5 / 6, 1.5 / 6, 4.5 / 6];
  let k = 0;
  ps[1] = quantGamePick(GAME, 'Betting & market making', () => draws[k++] ?? 0);
  r.state = createQuantRound('trader', 30, ps);
  return r;
}
const quote = (index: number, bid: number, ask: number, size = 1): QuantRoundStep => ({
  type: 'quote',
  index,
  bid,
  ask,
  size,
});
const move = (
  version: number,
  index: number,
  game: QuantGameMove,
  say: string | null = 'Done.',
): QuantRoundStep => turn(version, index, { game, say });

describe('a game in a round', () => {
  it('never throws, keeps the books straight and leaks nothing, for any reachable state', () => {
    const accepted = new Set<string>();
    const refusals = new Set<string>();
    for (let seed = 1; seed <= 80; seed++) {
      const rand = rng(1000 + seed);
      const r = gameRound();
      let t = 0;
      for (let i = 0; i < 80; i++) {
        t += Math.floor(rand() * 40);
        const idx = rand() < 0.9 ? Math.max(0, r.cur) : Math.floor(rand() * 5) - 1;
        const version = rand() < 0.95 ? r.v : r.v - 1;
        const roll = rand();
        const grain = rand() < 0.9 ? 2 : 4;
        const bid = Math.round((8 + rand() * 6) * grain) / grain;
        const ask = rand() < 0.85 ? bid + 0.5 * (1 + Math.floor(rand() * 4)) : bid - 0.5;
        let step: QuantRoundStep;
        if (roll < 0.05) step = start(version);
        else if (roll < 0.4) step = quote(idx, bid, ask, 1 + Math.floor(rand() * 6));
        else if (roll < 0.85)
          step = move(version, idx, {
            ...(rand() < 0.7
              ? {
                  trade: {
                    interviewerSide: rand() < 0.5 ? 'buy' : 'sell',
                    quantity: Math.floor(rand() * 4),
                  },
                }
              : {}),
            ...(rand() < 0.3 ? { reveal: true } : {}),
          });
        else if (roll < 0.97) step = close(version, idx, 'interviewer', null);
        else step = { type: 'end' };
        let res: QuantAdvance;
        try {
          res = r.try(step, t);
        } catch (err) {
          throw new Error(`seed ${seed}: threw on ${JSON.stringify(step)}: ${String(err)}`);
        }
        if (res.ok) {
          accepted.add(
            step.type === 'turn' && (step.game?.trade || step.game?.reveal) ? 'move' : step.type,
          );
          r.state = res.state;
          r.version = res.version;
        } else refusals.add(res.reason);
        checkInvariants(r.state);

        const q = r.state.questions[1];
        const g = q?.game;
        if (!q || !g) throw new Error('lost the game');
        let position = 0;
        let cash = 0;
        for (const e of g.events)
          if (e.kind === 'trade') {
            position += e.interviewerSide === 'buy' ? -e.quantity : e.quantity;
            cash += e.interviewerSide === 'buy' ? e.price * e.quantity : -e.price * e.quantity;
          }
        expect(g.position).toBe(position);
        expect(g.cash).toBeCloseTo(cash, 9);
        expect(g.settlement !== null).toBe(q.closedAt !== null);
        const last = g.events.at(-1);
        if (last && last.kind !== 'quote') expect(g.quote).toBeNull();
        expect(() => QuantRoundStateSchema.parse(r.state)).not.toThrow();

        const view = publicRound(r.state, r.version);
        const json = JSON.stringify(view);
        expect(json).not.toMatch(/secret-game-id|SECRET|"(values|fair|sd|interviewerSide|spec)"/);
        const gv = view.questions[1]?.game;
        if (gv) {
          const shown = new Set(g.spec.reveal.slice(0, g.revealed));
          gv.components.forEach((c, ci) => {
            expect(c.value).toBe(g.settlement || shown.has(ci) ? g.values[ci] : null);
          });
        }
      }
    }
    expect([...accepted].sort()).toEqual(['close', 'end', 'move', 'quote', 'start', 'turn']);
    for (const reason of ['not_game', 'no_quote', 'bad_quantity', 'bad_quote', 'nothing_to_reveal'])
      expect(refusals).toContain(reason);
  }, 30_000);
});

describe('a clock that stands still', () => {
  const start = (r: ReturnType<typeof round>, sec = 0) =>
    r.apply({ type: 'start', version: r.v, say: null }, sec);
  const closeBy = (r: ReturnType<typeof round>, by: 'timeout' | 'round_time' | 'interviewer') =>
    ({
      type: 'close',
      version: r.v,
      index: r.cur,
      kind: 'chat',
      say: null,
      by,
      verdict: null,
    }) as const;

  it('moves the question’s and the round’s time on, and keeps when the question was asked', () => {
    const r = round();
    start(r);
    const before = quantClock(r.state, r.endsAt);
    r.apply({ type: 'pause' }, 60);
    expect(roundNow(r.state.pause, +at(200))).toBe(+at(60));
    r.apply({ type: 'resume' }, 300);
    const after = quantClock(r.state, r.endsAt);
    expect(after?.posedAt).toBe((before?.posedAt ?? 0) + 240_000);
    expect(after?.roundEndsAt).toBe((before?.roundEndsAt ?? 0) + 240_000);
    expect(r.state.questions[0]?.posedAt).toBe(at(0).toISOString());
    const budget = r.state.questions[0]?.budgetSec ?? 0;
    expect(r.refuse(closeBy(r, 'timeout'), budget + 200)).toBe('too_early');
    r.apply(closeBy(r, 'timeout'), budget + 240);
    expect(quantTimeSec(r.state.questions[0] as never)).toBe(budget);
    expect(r.refuse(closeBy(r, 'round_time'), 30 * 60)).toBe('too_early');
  });

  it('gives a question at most ten minutes a round, however often it is asked for', () => {
    const r = round();
    start(r);
    let sec = 0;
    let refused: QuantRefusal | null = null;
    for (let i = 0; i < 100 && !refused; i++) {
      const out = r.try({ type: 'pause' }, sec);
      if (!out.ok) refused = out.reason;
      else {
        r.apply({ type: 'pause' }, sec);
        expect(r.refuse({ type: 'pause' }, sec)).toBe('paused');
        r.apply({ type: 'resume' }, sec + 90);
        // The next question has no allowance of its own.
        if (i === 2) r.apply(closeBy(r, 'interviewer'), sec + 90);
      }
      sec += 90;
    }
    expect(refused).toBe('pause_used');
    expect(r.state.pausedMs).toBe(600_000);
  });

  it('goes on by itself once the allowance is used, with nothing running', () => {
    const r = round();
    start(r);
    r.apply({ type: 'pause' }, 60);
    expect(roundNow(r.state.pause, +at(60 + 600 + 30))).toBe(+at(90));
    const budget = r.state.questions[0]?.budgetSec ?? 0;
    r.apply(closeBy(r, 'timeout'), budget + 600);
    expect(r.state.pausedMs).toBe(600_000);
    expect(r.refuse({ type: 'pause' }, budget + 700)).toBe('pause_used');
  });

  it('waits as long as it takes before the first question, and then has all its time', () => {
    const r = round();
    r.apply({ type: 'pause' }, 1);
    expect(r.state.pause?.until).toBeNull();
    start(r, 7200);
    expect(r.cur).toBe(0);
    expect(quantClock(r.state, r.endsAt)?.roundEndsAt).toBe(+at(30 * 60 + 7199));
    // The wait did not use up what an open question may get.
    r.apply({ type: 'pause' }, 7300);
    expect(r.state.pause?.until).toBe(at(7900).toISOString());
  });

  it('ends with the pad, and never for a finished round', () => {
    const r = round();
    start(r);
    r.apply({ type: 'pause' }, 30);
    r.apply({ type: 'end' }, 90);
    expect(r.state.pause).toBeNull();
    expect(quantTimeSec(r.state.questions[0] as never)).toBe(30);
    expect(r.refuse({ type: 'pause' }, 100)).toBe('ended');
  });
});
