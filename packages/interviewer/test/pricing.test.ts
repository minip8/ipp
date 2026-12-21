import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { costMicros, createPriceBook, STATIC_PRICES } from '../src/pricing';
import type { ModelUsage } from '../src/types';

const catalogue = JSON.parse(
  readFileSync(new URL('./fixtures/openrouter-models.json', import.meta.url), 'utf8'),
);

const tokens = (o: Partial<ModelUsage> = {}) => ({
  inputTokens: 0,
  outputTokens: 0,
  cacheReadInputTokens: 0,
  cacheCreationInputTokens: 0,
  ...o,
});

const usage = (o: Partial<ModelUsage> = {}): ModelUsage => ({
  purpose: 'reply',
  model: 'claude-opus-5-5',
  provider: 'anthropic',
  ...tokens(o),
  ...o,
});

describe('costMicros', () => {
  const price = { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 };

  it('prices cache reads and writes separately', () => {
    expect(costMicros(price, tokens({ cacheReadInputTokens: 10_000 }))).toBe(2_000);
    expect(costMicros(price, tokens({ cacheCreationInputTokens: 10_000 }))).toBe(50_000);
    expect(
      costMicros(
        price,
        tokens({
          inputTokens: 1_000,
          outputTokens: 500,
          cacheReadInputTokens: 20_000,
          cacheCreationInputTokens: 3_000,
        }),
      ),
    ).toBe(4_000 + 10_000 + 4_000 + 15_000);
  });

  it('charges a long prompt the long-context prices, cache reads counted in its length', () => {
    const haiku = STATIC_PRICES.anthropic['claude-haiku-5-5'];
    if (!haiku) throw new Error('no Haiku price');
    expect(costMicros(haiku, tokens({ inputTokens: 100_000, outputTokens: 1_000 }))).toBe(
      10_000 + 500,
    );
    expect(
      costMicros(
        haiku,
        tokens({ inputTokens: 1, cacheReadInputTokens: 100_000, outputTokens: 1_000 }),
      ),
    ).toBe(Math.round(0.5 + 5_000 + 2_500));
  });
});

function catalogueFetch(
  answer: () => Response | Promise<Response> = () => Response.json(catalogue),
) {
  const seen: { url: string; headers: Headers }[] = [];
  const f = (async (url: string | URL | Request, init?: RequestInit) => {
    seen.push({ url: String(url), headers: new Headers(init?.headers) });
    return answer();
  }) as typeof fetch;
  return { f, seen };
}

describe('the price book', () => {
  it('costs a call: reported cost first, else list price, else unpriced', async () => {
    const book = createPriceBook({ fetch: catalogueFetch().f });
    expect(await book.costOf(usage({ inputTokens: 1_000, outputTokens: 100 }))).toBe(6_000);
    expect(
      await book.costOf(
        usage({ provider: 'openrouter', model: 'x/unknown', reportedCostMicros: 1234 }),
      ),
    ).toBe(1234);
    expect(
      await book.costOf(
        usage({ provider: 'openrouter', model: 'anthropic/claude-opus-5.5', outputTokens: 1_000 }),
      ),
    ).toBe(20_000);
    expect(await book.costOf(usage({ model: 'claude-unknown', inputTokens: 5 }))).toBeNull();
    expect(await book.costOf(usage({ provider: undefined, inputTokens: 5 }))).toBeNull();
  });
});
