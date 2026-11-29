import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'node',
    // The games' generator tests run over hundreds of seeds, and CI runs every package's tests
    // at once: a test that takes a second alone can take several there.
    testTimeout: 20_000,
  },
});
