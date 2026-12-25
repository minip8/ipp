import { expect, it } from 'vitest';
import { expiredProvider } from './key-note';

const HOUR = 3_600_000;

it('calls a missing key expired only once it can have been', () => {
  const note = { provider: 'openai', savedAt: 0 } as const;
  expect(expiredProvider(note, 24, 23 * HOUR)).toBeNull();
  expect(expiredProvider(note, 24, 24 * HOUR)).toBe('openai');
  expect(expiredProvider(null, 24, 24 * HOUR)).toBeNull();
});
