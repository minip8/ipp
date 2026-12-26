import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { JudgeResult, QuizQuestion } from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import type { Ctx } from '../src/context';
import { clientIp, jsonDeeperThan } from '../src/http/app';
import { publicQuestion } from '../src/quiz/grade';
import { coarseMs, type StoredRun, toPublicRun } from '../src/runs/redact';
import { QUIZ_FIXTURE } from './helpers/fixtures';

const require = createRequire(import.meta.url);
const failures = JudgeResult.parse(
  JSON.parse(
    readFileSync(require.resolve('@ipp/contracts/fixtures/judge-result-failures.json'), 'utf8'),
  ),
);

const stored = (result: JudgeResult | null, hiddenIds: string[]): StoredRun => ({
  id: result?.runId ?? '0b9d6c1e-6f0a-4c56-9d3e-0c1c9a1f4f10',
  padId: '11111111-1111-4111-8111-111111111111',
  userId: 'u1',
  problemSlug: 'two-sum',
  mode: 'submit',
  language: 'cpp',
  status: result ? 'finished' : 'queued',
  result,
  hiddenIds,
  testCount: result?.tests.length ?? 4,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  finishedAt: result ? new Date('2026-01-01T00:00:01Z') : null,
  source: '',
});

describe('toPublicRun (the redaction point)', () => {
  const hidden = ['h1', 'h2', 'h3'];
  const withSecrets: JudgeResult = {
    ...failures,
    tests: failures.tests.map((t) =>
      hidden.includes(t.id)
        ? {
            ...t,
            actual: ['LEAK-actual'],
            stdout: 'LEAK-stdout',
            stderr: 'LEAK-stderr',
            message: 'LEAK-message',
          }
        : t,
    ),
  };
  const run = toPublicRun(stored(withSecrets, hidden));
  it('reduces hidden tests to an opaque id, verdict and time', () => {
    expect(run.tests.slice(1)).toEqual([
      { hidden: true, id: 'hidden-1', verdict: 'time_limit', timeMs: 1000 },
      { hidden: true, id: 'hidden-2', verdict: 'runtime_error', timeMs: 2 },
      { hidden: true, id: 'hidden-3', verdict: 'skipped', timeMs: 0 },
    ]);
    const s = JSON.stringify(run);
    expect(s).not.toContain('LEAK');
    for (const id of hidden) expect(s).not.toContain(`"${id}"`);
  });
  it('hidden test times are coarse, so candidate code cannot encode hidden inputs in them', () => {
    const forged: JudgeResult = {
      ...failures,
      tests: failures.tests.map((t, i) =>
        hidden.includes(t.id)
          ? { ...t, verdict: 'fail', timeMs: [30.004, 50.004, 170.02][i - 1] ?? 0 }
          : t,
      ),
    };
    const r = toPublicRun(stored(forged, hidden));
    expect(r.tests.filter((t) => t.hidden).map((t) => t.timeMs)).toEqual([50, 100, 200]);
    expect([0, 0.2, 1, 1.01, 2.5, 99, 101, 1000, 1000.5].map(coarseMs)).toEqual([
      0, 1, 1, 2, 5, 100, 200, 1000, 2000,
    ]);
  });
});

describe('quiz grading', () => {
  const qs = Object.fromEntries(QUIZ_FIXTURE.map((q) => [q.id, QuizQuestion.parse(q)]));
  it('public questions carry no answers', () => {
    for (const q of Object.values(qs)) {
      const s = JSON.stringify(publicQuestion(q));
      expect(s).not.toContain('EXPLAIN');
      expect(s).not.toContain('REFERENCE');
      expect(s).not.toContain('"answer"');
    }
  });
});

describe('clientIp', () => {
  const ctx = (trustProxy = true) =>
    ({
      config: { trustProxy, trustedProxies: ['127.0.0.1', '::1', '10.0.0.5'] },
    }) as unknown as Ctx;
  const h = (xff?: string) => new Headers(xff ? { 'x-forwarded-for': xff } : {});

  it('ignores X-Forwarded-For from peers that are not trusted proxies', () => {
    expect(clientIp(ctx(), h('10.9.1.1'), '198.51.100.20')).toBe('198.51.100.20');
    expect(clientIp(ctx(), h('10.9.1.1'), '::ffff:198.51.100.20')).toBe('198.51.100.20');
  });
  it('takes the rightmost untrusted hop from a trusted proxy', () => {
    expect(clientIp(ctx(), h('1.2.3.4, 203.0.113.9'), '127.0.0.1')).toBe('203.0.113.9');
    expect(clientIp(ctx(), h('1.2.3.4, 203.0.113.9, 10.0.0.5'), '::ffff:127.0.0.1')).toBe(
      '203.0.113.9',
    );
    expect(clientIp(ctx(), h(), '127.0.0.1')).toBe('127.0.0.1');
  });
});

describe('jsonDeeperThan', () => {
  it('measures nesting without recursion', () => {
    const deep = JSON.parse(`${'['.repeat(200_000)}${']'.repeat(200_000)}`);
    expect(jsonDeeperThan(deep, 64)).toBe(true);
    expect(jsonDeeperThan({ a: [[1, { b: 2 }]] }, 4)).toBe(false);
    expect(jsonDeeperThan({ a: [[1, { b: [] }]] }, 4)).toBe(true);
    expect(jsonDeeperThan('x', 0)).toBe(false);
  });
});
