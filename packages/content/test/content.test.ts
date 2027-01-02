import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { COMPANY_SLUGS, QUANT_PATH_INFO, QUANT_PATHS, QuizQuestion } from '@ipp/contracts';
import { afterAll, describe, expect, it } from 'vitest';
import {
  CONTENT_ROOT,
  gameIdCollisions,
  loadProblems,
  loadQuantGames,
  loadQuizQuestions,
  loadQuizTopics,
  quantGameErrors,
  untaxonomizedTags,
} from '../src';
import { quantGameMathErrors, quizMathErrors } from '../src/math';

let cached: ReturnType<typeof loadProblems> | undefined;
const problems = () => {
  cached ??= loadProblems();
  return cached;
};

describe('content', () => {
  it('every problem validates', () => {
    expect(() => problems()).not.toThrow();
  });
  it('every problem tag is in a topic group or deliberately excluded', () => {
    expect(untaxonomizedTags(problems())).toEqual([]);
  });
  it('every company has problems or questions, and what has companies names its source', () => {
    const tagged = [...problems(), ...loadQuizQuestions()].filter((p) => p.companies.length);
    const used = new Set(tagged.flatMap((p) => p.companies.map((c) => c.company)));
    for (const c of COMPANY_SLUGS) expect(used.has(c), c).toBe(true);
    for (const p of tagged) expect(p.source?.name, 'slug' in p ? p.slug : p.id).toBeTruthy();
  });
  it('every quiz question validates', () => {
    expect(() => loadQuizTopics()).not.toThrow();
    expect(() => loadQuizQuestions()).not.toThrow();
  });
  it('every market-making game validates, typesets and has the figures the engine computes', () => {
    const games = loadQuantGames();
    expect(games.length).toBeGreaterThanOrEqual(2);
    expect(games.flatMap(quantGameErrors)).toEqual([]);
    expect(quantGameMathErrors(games)).toEqual([]);
    expect(gameIdCollisions(games, loadQuizQuestions())).toEqual([]);
    expect(games.some((g) => QUANT_PATH_INFO.trader.topics.includes(g.topic))).toBe(true);
  });
});

describe('topics shown in another site track (also)', () => {
  const root = mkdtempSync(join(tmpdir(), 'ipp-also-'));
  afterAll(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'quiz'), { recursive: true });
  mkdirSync(join(root, 'games'), { recursive: true });
  const topicsFile = join(root, 'quiz', 'topics.yaml');
  const topics = (f: string, q = '') =>
    writeFileSync(
      topicsFile,
      `- { slug: f, title: F, description: d${f} }\n- { slug: q, title: Q, description: d, track: quant${q} }\n`,
    );
  it('a fundamentals topic with also: [quant] keeps the fundamentals maths rule', () => {
    topics(', also: [quant]');
    const trackOf = new Map(loadQuizTopics(root).map((t) => [t.slug, t.track]));
    const question = (topic: string) =>
      QuizQuestion.parse({
        id: `${topic}-1`,
        topic,
        subtopic: 's',
        difficulty: 'easy',
        type: 'numeric',
        prompt: 'What is $x$?',
        explanation: 'e',
        answer: '1',
      });
    expect(quizMathErrors([question('f'), question('q')], trackOf)).toEqual([
      expect.stringMatching(/^f-1 prompt: .* is read as mathematics/),
    ]);
  });
});

describe('quant answer checks', () => {
  it('every numeric question of a quant topic has a check in scripts/quant_checks', () => {
    const quant = new Set(
      loadQuizTopics()
        .filter((t) => t.track === 'quant')
        .map((t) => t.slug),
    );
    const dir = join(CONTENT_ROOT, 'scripts', 'quant_checks');
    const checked = new Set<string>();
    for (const f of readdirSync(dir).filter((f) => f.endsWith('.py')))
      for (const m of readFileSync(join(dir, f), 'utf8').matchAll(/^@check\("([^"]+)"\)/gm))
        checked.add(m[1] as string);
    const questions = loadQuizQuestions().filter((q) => quant.has(q.topic));
    const games = loadQuantGames();
    const ids = new Set([...questions.map((q) => q.id), ...games.map((g) => g.id)]);
    expect(
      questions.filter((q) => q.type === 'numeric' && !checked.has(q.id)).map((q) => q.id),
    ).toEqual([]);
    expect(games.filter((g) => !checked.has(g.id)).map((g) => g.id)).toEqual([]);
    expect([...checked].filter((id) => !ids.has(id))).toEqual([]);
  });
});

describe('quant paths', () => {
  it('every topic on a path of the Quant page is a quant topic, and every quant topic is on a path', () => {
    const quant = loadQuizTopics()
      .filter((t) => t.track === 'quant')
      .map((t) => t.slug);
    const onPaths = new Set(QUANT_PATHS.flatMap((p) => QUANT_PATH_INFO[p].topics));
    expect([...onPaths].filter((t) => !quant.includes(t))).toEqual([]);
    expect(quant.filter((t) => !onPaths.has(t))).toEqual([]);
  });
});
