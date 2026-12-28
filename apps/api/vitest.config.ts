import { defineConfig } from 'vitest/config';
import { WORKERS } from './test/helpers/env';

export default defineConfig({
  test: {
    globalSetup: ['./test/helpers/global-setup.ts'],
    pool: 'forks',
    poolOptions: { forks: { minForks: 1, maxForks: WORKERS } },
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
