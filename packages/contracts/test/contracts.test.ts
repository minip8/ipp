import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { JudgeJob, JudgeProgress, JudgeResult, ProblemContent } from '../src';

const fixture = (name: string) =>
  JSON.parse(readFileSync(new URL(`../fixtures/${name}.json`, import.meta.url), 'utf8'));

describe('fixtures match the schemas (the Rust judge parses the same files)', () => {
  it.each(['judge-job-tests', 'judge-job-file'])('%s', (name) => {
    expect(() => JudgeJob.parse(fixture(name))).not.toThrow();
  });
  it.each(['judge-result-tests', 'judge-result-file', 'judge-result-failures'])('%s', (name) => {
    expect(() => JudgeResult.parse(fixture(name))).not.toThrow();
  });
  it('judge-progress', () => {
    for (const p of fixture('judge-progress')) expect(() => JudgeProgress.parse(p)).not.toThrow();
  });
  it.each(['problem-two-sum', 'problem-lru-cache'])('%s', (name) => {
    expect(() => ProblemContent.parse(fixture(name))).not.toThrow();
  });
});

describe('AI key requests', () => {
  const ANT = 'sk-ant-api03-abcdefghijklmnopqrstuvwxyz_0123456789-ABCD';
  const OAI = 'sk-proj-abcdefghijklmnopqrstuvwxyz0123';
  const GEM = 'AIzaSyAbcdefghijklmnopqrstuvwxyz0123456';
  const GEM_AQ = 'AQ.Ab8RN6abcdefghijklmnopqrstuvwxyz';
  const ORT = 'sk-or-v1-0123456789abcdef0123456789abcdef0123456789abcdef0123456789ab';

  it('infers the provider from the shape, and refuses a key that does not fit the chosen one', async () => {
    const { SaveAiKeyRequest, inferAiProvider } = await import('../src');
    expect(inferAiProvider(OAI)).toBe('openai');
    expect(inferAiProvider(GEM)).toBe('gemini');
    expect(inferAiProvider(GEM_AQ)).toBe('gemini');
    expect(inferAiProvider(ORT)).toBe('openrouter');
    expect(inferAiProvider('nope')).toBeNull();
    for (const [provider, apiKey] of [
      ['openai', OAI],
      ['gemini', GEM],
      ['gemini', GEM_AQ],
      ['openrouter', ORT],
      ['anthropic', ANT],
    ] as const)
      expect(SaveAiKeyRequest.parse({ provider, apiKey })).toEqual({ provider, apiKey });
    const r = SaveAiKeyRequest.safeParse({ provider: 'anthropic', apiKey: OAI });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toMatch(
      /looks like an OpenAI key, but Anthropic is selected/,
    );
    expect(SaveAiKeyRequest.safeParse({ provider: 'openai', apiKey: ORT }).success).toBe(false);
    expect(SaveAiKeyRequest.safeParse({ provider: 'gemini', apiKey: 'AIzashort' }).success).toBe(
      false,
    );
    expect(SaveAiKeyRequest.safeParse({ provider: 'other', apiKey: OAI }).success).toBe(false);
  });
});
