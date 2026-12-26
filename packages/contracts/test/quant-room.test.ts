import { describe, expect, it } from 'vitest';
import {
  advanceRound,
  createHostedRound,
  createQuantRound,
  hostedPick,
  hostedPrompt,
  isHostStep,
  ownPick,
  publicRound,
  type QuantAdvance,
  type QuantEffects,
  type QuantPick,
  type QuantRefusal,
  type QuantRoundState,
  QuantRoundState as QuantRoundStateSchema,
  type QuantRoundStep,
  QuantRoundView,
  QuizQuestion,
  quantRoundEndsAt,
  quizSolution,
} from '../src';

const T0 = Date.parse('2026-11-27T10:00:00.000Z');
const at = (sec: number) => new Date(T0 + sec * 1000);

const pick = (k: number, over: Partial<QuantPick> = {}): QuantPick => ({
  questionId: `secret-qid-${k}`,
  topic: k % 2 ? 'probability' : 'cpp',
  topicTitle: k % 2 ? 'Probability' : 'C++',
  difficulty: 'medium',
  type: k % 2 ? 'short' : 'single',
  prompt: `PROMPT-${k}`,
  unit: null,
  hintsAvailable: k % 2 ? 2 : 0,
  ...over,
});

function hosted(queue: string[] = []) {
  let ids = 0;
  const r = {
    state: createHostedRound(queue),
    version: 0,
    try(step: QuantRoundStep, sec: number): QuantAdvance {
      return advanceRound(r.state, step, {
        version: r.version,
        now: at(sec),
        roundEndsAt: at(-1),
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
  };
  return r;
}

const pose = (k: number, over: Partial<QuantPick> = {}) => ({
  type: 'pose' as const,
  pick: pick(k, over),
});
const hint = (index: number, rung: number) => ({ type: 'host_hint' as const, index, rung });
const followUp = (index: number) => ({ type: 'host_follow_up' as const, index });
const closeQ = (index: number, verdict: { score: number; summary: string } | null = null) => ({
  type: 'host_close' as const,
  index,
  verdict,
});
const give = (index: number, score = 0.6, summary = 'VERDICT-SECRET') => ({
  type: 'host_verdict' as const,
  index,
  verdict: { score, summary },
});
const queue = (...questionIds: string[]) => ({ type: 'queue' as const, questionIds });
const end = { type: 'end' as const };

describe('a hosted round', () => {
  it('the same question cannot be posed twice; a malformed or a game pick is refused', () => {
    const r = hosted();
    r.apply(pose(1), 0);
    r.apply(closeQ(0), 10);
    expect(r.refuse(pose(1), 20)).toBe('already_posed');
    expect(r.refuse(pose(4, { questionId: 'Not A Slug' }), 20)).toBe('invalid');
    expect(r.refuse(pose(4, { prompt: '  ' }), 20)).toBe('invalid');
    expect(r.refuse(pose(4, { hintsAvailable: -1 }), 20)).toBe('invalid');
    expect(r.refuse(pose(4, { difficulty: 'extreme' as never }), 20)).toBe('invalid');
    expect(r.refuse(pose(4, { type: 'essay' as never }), 20)).toBe('invalid');
    expect(r.refuse(pose(4, { game: {} as never }), 20)).toBe('invalid');
  });

  it('refuses every AI step on a hosted round, and every host step on an AI round', () => {
    const r = hosted();
    r.apply(pose(1), 0);
    const aiSteps: QuantRoundStep[] = [
      { type: 'start', version: r.version, say: 'Hi' },
      { type: 'turn', version: r.version, index: 0, kind: 'chat', say: 'x', action: 'stay' },
      {
        type: 'close',
        version: r.version,
        index: 0,
        kind: 'chat',
        say: 'x',
        by: 'interviewer',
        verdict: null,
      },
      { type: 'verdict', version: r.version, index: 0, verdict: { score: 1, summary: '' } },
      { type: 'quote', index: 0, bid: 1, ask: 2, size: 1 },
      { type: 'pause' },
      { type: 'resume' },
    ];
    for (const step of aiSteps) expect(r.refuse(step, 1)).toBe('wrong_mode');

    const ai = createQuantRound('trader', 30, [pick(1), pick(3)]);
    const env = {
      version: 0,
      now: at(0),
      roundEndsAt: quantRoundEndsAt(new Date(T0), 30),
      newId: () => '00000000-0000-4000-8000-000000000009',
    };
    const before = JSON.stringify(ai);
    for (const step of [pose(5), hint(0, 0), followUp(0), closeQ(0), give(0), queue('x-1')]) {
      expect(isHostStep(step)).toBe(true);
      expect(advanceRound(ai, step, env)).toEqual({ ok: false, reason: 'wrong_mode' });
    }
    expect(JSON.stringify(ai)).toBe(before);
    const started = advanceRound(ai, { type: 'start', version: 0, say: 'Hi' }, env);
    expect(started.ok && started.state.current).toBe(0);
    expect(started.ok && Object.keys(started.state)).not.toContain('mode');
  });

  it('shows a candidate the posed questions only: no total, no budget, no queue, ids or verdicts', () => {
    const r = hosted(['secret-queued-1', 'secret-queued-2']);
    expect(publicRound(r.state, 0)).toEqual({
      mode: 'hosted',
      path: null,
      subject: 'quant',
      total: null,
      phase: 'pending',
      questions: [],
      pause: null,
      pausedMs: 0,
      version: 0,
    });
    r.apply(pose(1), 0);
    r.apply(hint(0, 1), 10);
    r.apply(followUp(0), 11);
    r.apply(closeQ(0, { score: 0.7, summary: 'VERDICT-SECRET' }), 60);
    r.apply(pose(2), 61);
    const view = publicRound(r.state, r.version);
    expect(view).toMatchObject({ mode: 'hosted', total: null, phase: 'asking' });
    expect(view.questions.map((q) => [q.index, q.prompt, q.budgetSec, q.hintsGiven])).toEqual([
      [0, 'PROMPT-1', null, 1],
      [1, 'PROMPT-2', null, 0],
    ]);
    const json = JSON.stringify(view);
    expect(json).not.toMatch(
      /secret|VERDICT|"(questionId|verdict|hintRungs|followUpAsked|queue|subtopic|hintsAvailable|type)"/,
    );
    expect(QuantRoundView.parse(view)).toEqual(view);
  });

  it('keeps the answer to the host’s own question, and its made-up id, out of every member’s view', () => {
    const r = hosted();
    const own = ownPick('00000000-0000-4000-8000-0000000000aa', {
      prompt: 'How many piano tuners?',
      answer: 'OWN-ANSWER about 200',
    });
    r.apply({ type: 'pose', pick: own }, 0);
    r.apply(closeQ(0), 5);
    r.apply(end, 9);
    expect(QuantRoundStateSchema.parse(r.state).questions[0]?.own?.answer).toContain('OWN-ANSWER');
    for (const bankIds of [false, true]) {
      const view = publicRound(r.state, r.version, { bankIds });
      expect(view.questions[0]).toMatchObject({ own: true, bankId: null });
      expect(JSON.stringify(view)).not.toMatch(/OWN-ANSWER|own-0000/);
    }
  });

  it('takes back one hint or the follow-up, only of the open question, and only what the desk showed', () => {
    const r = hosted();
    const undo = (index: number, given: number) =>
      ({ type: 'host_undo_hint', index, given }) as const;
    r.apply(pose(1), 0);
    expect(r.refuse(undo(0, 1), 1)).toBe('stale');
    r.apply(hint(0, 1), 1);
    r.apply(hint(0, 0), 2);
    r.apply(undo(0, 2), 3);
    // The same tap again, or another desk's.
    expect(r.refuse(undo(0, 2), 3)).toBe('stale');
    expect(r.state.questions[0]?.hintRungs).toEqual([1]);
    r.apply(followUp(0), 4);
    r.apply({ ...followUp(0), asked: false }, 5);
    expect(r.refuse({ ...followUp(0), asked: false }, 5)).toBe('stale');
    r.apply(followUp(0), 6);
    r.apply(closeQ(0), 7);
    expect(r.refuse(undo(0, 1), 8)).toBe('not_open');
    r.apply(pose(2), 9);
    expect(r.refuse(undo(0, 1), 10)).toBe('wrong_index');
  });

  it('a queue edited on a stale desk is refused, not written over the other desk’s', () => {
    const r = hosted(['x-1']);
    const edited = (was: string[], ...ids: string[]) => ({ ...queue(...ids), was });
    r.apply(edited(['x-1'], 'x-1', 'x-2'), 1);
    expect(r.refuse(edited(['x-1'], 'x-1', 'x-3'), 2)).toBe('stale');
    r.apply(edited(['x-1', 'x-2'], 'x-2'), 3);
    expect(r.state.queue).toEqual(['x-2']);
  });

  it('never throws, and keeps its invariants, for any sequence of host steps', () => {
    const accepted = new Set<string>();
    const refusals = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      let a = seed;
      const rand = () => {
        a = (a * 1103515245 + 12345) % 2147483648;
        return a / 2147483648;
      };
      const r = hosted(['secret-qid-7']);
      for (let i = 0; i < 60; i++) {
        const k = Math.floor(rand() * 8);
        const idx = Math.floor(rand() * 4) - 1;
        const roll = rand();
        const step: QuantRoundStep =
          roll < 0.25
            ? pose(k)
            : roll < 0.45
              ? rand() < 0.7
                ? hint(idx, Math.floor(rand() * 4) - 1)
                : { type: 'host_undo_hint', index: idx, given: Math.floor(rand() * 3) }
              : roll < 0.55
                ? followUp(idx)
                : roll < 0.7
                  ? closeQ(idx, rand() < 0.5 ? null : { score: rand() * 1.2, summary: 's' })
                  : roll < 0.82
                    ? give(idx, rand() * 1.2)
                    : roll < 0.95
                      ? queue(...(rand() < 0.5 ? ['secret-qid-5', 'secret-qid-6'] : ['x-1', 'x-1']))
                      : end;
        let res: QuantAdvance;
        try {
          res = r.try(step, i);
        } catch (err) {
          throw new Error(`seed ${seed}: threw on ${JSON.stringify(step)}: ${String(err)}`);
        }
        if (res.ok) {
          accepted.add(step.type);
          r.state = res.state;
          r.version = res.version;
        } else refusals.add(res.reason);
        const s: QuantRoundState = r.state;
        expect(() => QuantRoundStateSchema.parse(s)).not.toThrow();
        const open = s.questions.flatMap((q, j) => (q.closedAt === null ? [j] : []));
        expect(open.length).toBeLessThanOrEqual(1);
        if (open.length) expect(s.current).toBe(open[0]);
        expect(s.questions.every((q) => q.posedAt !== null && q.budgetSec === null)).toBe(true);
        const ids = s.questions.map((q) => q.questionId);
        expect(new Set(ids).size).toBe(ids.length);
        expect((s.queue ?? []).some((id) => ids.includes(id))).toBe(false);
        if (s.ended) expect(open).toHaveLength(0);
        expect(JSON.stringify(publicRound(s, r.version))).not.toMatch(
          /VERDICT|"queue"|secret-qid-7/,
        );
      }
    }
    expect([...accepted].sort()).toEqual(
      ['end', 'host_close', 'host_follow_up', 'host_hint', 'host_verdict', 'pose', 'queue'].sort(),
    );
    for (const reason of ['already_posed', 'not_open', 'wrong_index', 'ended', 'invalid'])
      expect(refusals).toContain(reason);
  }, 30_000);
});

const base = {
  topic: 'cpp',
  subtopic: 'Moves',
  difficulty: 'easy',
  tags: [],
  explanation: 'EXPLANATION-SECRET',
};

describe('the posed text', () => {
  it('composes a choice question’s options into the prompt, never its answer', () => {
    const single = QuizQuestion.parse({
      ...base,
      id: 'cpp-1',
      type: 'single',
      prompt: 'Which is right?\n',
      choices: [
        { id: 'a', text: 'First' },
        { id: 'b', text: 'Second $x$' },
      ],
      answer: 'b',
    });
    expect(hostedPrompt(single)).toBe(
      'Which is right?\n\n- **(a)** First\n- **(b)** Second $x$\n\n*Choose one.*',
    );
    const multiple = QuizQuestion.parse({ ...single, type: 'multiple', answer: ['a', 'b'] });
    expect(hostedPrompt(multiple)).toContain('*Choose every option that applies.*');
    expect(quizSolution(single)).toBe('**(b)** Second $x$');
    expect(quizSolution(multiple)).toBe('- **(a)** First\n- **(b)** Second $x$');
    const p = hostedPick(single, 'C++');
    expect(p).toEqual({
      questionId: 'cpp-1',
      topic: 'cpp',
      topicTitle: 'C++',
      difficulty: 'easy',
      type: 'single',
      prompt: hostedPrompt(single),
      unit: null,
      hintsAvailable: 0,
    });
    expect(JSON.stringify(p)).not.toMatch(/SECRET|"answer"/);
  });
});
