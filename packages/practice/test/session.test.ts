import { loadProblem, loadProblems } from '@ipp/content';
import type { JudgeResult } from '@ipp/contracts';
import { type ModelClient, ModelError, type ModelRequest } from '@ipp/interviewer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { withoutSolutions } from '../src/problem';
import { hiddenTest, runView } from '../src/results';
import {
  PracticeSession,
  type SessionEvent,
  type SessionOptions,
  starterCode,
  toRun,
} from '../src/session';

const problem = withoutSolutions(loadProblem('two-sum'));

class Model implements ModelClient {
  readonly model = 'scripted';
  readonly calls: ModelRequest[] = [];
  answer: (req: ModelRequest) => string = () => {
    throw new ModelError('permanent', 'The interviewer is not signed in.');
  };
  async call(req: ModelRequest) {
    this.calls.push(req);
    const text = this.answer(req);
    return {
      text,
      stopReason: 'end_turn',
      refused: false,
      model: this.model,
      usage: {
        inputTokens: 0,
        outputTokens: 0,
        cacheReadInputTokens: 0,
        cacheCreationInputTokens: 0,
      },
      latencyMs: 0,
      ttftMs: 0,
      fallback: false,
    };
  }
}

let session: PracticeSession | undefined;
afterEach(() => session?.dispose());

function start(model: ModelClient | null, more: Partial<SessionOptions> = {}) {
  const events: SessionEvent[] = [];
  const made = new PracticeSession({
    problem,
    language: 'python',
    interviewer: model && { model, provider: 'anthropic' },
    readCode: () => '',
    onEvent: (e) => events.push(e),
    ...more,
  });
  session = made;
  const failures = () => events.filter((e) => e.type === 'failed').length;
  const said = () => made.transcript.map((m) => `${m.role}: ${m.text}`);
  return { session: made, events, failures, said };
}

describe('a reply that fails', () => {
  it('leaves no apology behind, and the greeting is given once it can be', async () => {
    const model = new Model();
    const { session, failures, said } = start(model);
    await vi.waitFor(() => expect(failures()).toBe(1));
    expect(said()).toEqual([]);
    session.retry();
    await vi.waitFor(() => expect(failures()).toBe(2));
    model.answer = () => 'Hello.';
    session.retry();
    await vi.waitFor(() => expect(said()).toEqual(['interviewer: Hello.']));
  });

  it('is asked for again without repeating what the user wrote, and drops what had arrived', async () => {
    const model = new Model();
    model.answer = () => 'Hello.';
    const { session, events, failures, said } = start(model);
    await vi.waitFor(() => expect(said()).toHaveLength(1));
    model.answer = (req) => {
      req.onText?.('Half of an answer that is longer than forty characters');
      throw new ModelError('transient', 'timed out after 90000 ms');
    };
    session.say('A heap?');
    await vi.waitFor(() => expect(failures()).toBe(1));
    expect(events.filter((e) => e.type === 'discard')).toHaveLength(1);
    model.answer = () => 'Why a heap?';
    session.retry();
    await vi.waitFor(() =>
      expect(said()).toEqual([
        'interviewer: Hello.',
        'candidate: A heap?',
        'interviewer: Why a heap?',
      ]),
    );
    const calls = model.calls.length;
    session.retry(); // nothing is owed now
    await new Promise((r) => setTimeout(r, 20));
    expect(model.calls).toHaveLength(calls);
  });
});

describe('the end of an interview', () => {
  it('fixes the code the feedback is about, however late it is written', async () => {
    const model = new Model();
    let code = 'the solution';
    const first = start(model, { readCode: () => code });
    expect(await first.session.finish()).toBeNull();
    code = 'the next attempt';
    const { pad, transcript, runs, notes, assessment, endCode } = first.session;
    const second = start(model, {
      readCode: () => code,
      restore: { pad, transcript, runs, notes, assessment, endCode },
    });
    model.calls.length = 0;
    await second.session.finish();
    const sent = JSON.stringify(model.calls[0]?.messages);
    expect(sent).toContain('the solution');
    expect(sent).not.toContain('the next attempt');
  });
});

const result = (verdict: 'pass' | 'fail'): JudgeResult => ({
  v: 1,
  runId: 'a',
  verdict: verdict === 'pass' ? 'accepted' : 'wrong_answer',
  compile: null,
  file: null,
  tests: problem.tests.map((t) => ({
    id: t.id,
    verdict,
    timeMs: 1,
    actual: [[7, 7]],
    stdout: '',
    stderr: '',
    message: null,
  })),
  message: null,
  timing: { queueMs: 0, totalMs: 1 },
  sandbox: { runtime: 'local', image: '' },
});

describe('what the panel gets of a run', () => {
  it('has nothing of a hidden test but its number, until the user asks', () => {
    const { session } = start(null);
    const view = runView(toRun(result('fail'), 'submit', session.pad, problem), problem, 'a.py');
    const hidden = problem.tests.filter((t) => t.hidden);
    expect(view.hidden.map((h) => h.nth)).toEqual(hidden.map((_, i) => i + 1));
    const sent = JSON.stringify(view);
    for (const t of hidden) {
      expect(sent).not.toContain(t.id);
      expect(sent).not.toContain(JSON.stringify(JSON.stringify(t.calls[0]?.args[0])).slice(1, -1));
    }
    const asked = JSON.stringify(hiddenTest(2, problem, result('fail').tests, 'a.py'));
    expect(asked).toContain(JSON.stringify(hidden[1]?.expected[0]));
    expect(asked).toContain('[7,7]');
  });

  it('shows where a sequence of calls went wrong', () => {
    const lru = withoutSolutions(loadProblem('lru-cache'));
    const test = lru.tests.findIndex((t) => t.hidden && t.expected.some((e) => e !== null));
    const nth = lru.tests.slice(0, test + 1).filter((t) => t.hidden).length;
    const { calls, expected, id } = lru.tests[test] as (typeof lru.tests)[number];
    const at = expected.findIndex((e) => e !== null);
    const actual = expected.map((e, i) => (i === at ? -99 : e));
    const got = { ...result('fail').tests[0], id, verdict: 'fail' as const, actual };
    const shown = hiddenTest(nth, lru, [got as JudgeResult['tests'][number]], 'a.py');
    const rows = new Map(shown?.rows);
    expect(rows.get('Got')).toBe('-99');
    expect(String(rows.get('Calls')).split('\n').at(-1)).toContain(calls[at]?.method);
  });
});

it("links only places in the solution, under the name of the user's file", () => {
  const { session } = start(null);
  const output = [
    'In file included from /usr/include/c++/14/vector:66,',
    '                 from solution.cpp:1:',
    '/usr/include/c++/14/bits/stl_vector.h:93:9: error: static assertion failed',
    'solution.cpp:12:5: note: here',
  ].join('\n');
  const failed = { ...result('fail'), verdict: 'compile_error' as const, tests: [] };
  const run = toRun(
    { ...failed, compile: { ok: false, output, timeMs: 1 } },
    'samples',
    session.pad,
    problem,
  );
  const [text] = runView(run, problem, 'two-sum.cpp').output;
  const links = Array.isArray(text) ? text.filter((p) => typeof p !== 'string') : [];
  expect(links).toEqual([
    { text: 'two-sum.cpp:1', line: 1, column: null },
    { text: 'two-sum.cpp:12:5', line: 12, column: 5 },
  ]);
});

it('without an interviewer keeps the runs and says nothing', async () => {
  const { session, events } = start(null);
  session.runFinished(result('pass'), 'submit');
  session.codeChanged();
  session.pasted(500);
  session.say('Anyone?');
  expect(await session.finish()).toBeNull();
  expect(session.ended).toBe(false);
  expect(session.runs).toHaveLength(1);
  expect(events.filter((e) => e.type !== 'message')).toEqual([]);
});

it('names no button in the starter code that the panel does not have', () => {
  for (const p of loadProblems())
    for (const language of p.languages)
      expect(starterCode(withoutSolutions(p), language), p.slug).not.toMatch(/"Run"|"Run tests"/);
});
