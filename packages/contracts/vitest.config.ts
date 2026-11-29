import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // CI runs every package's tests at once: a search-heavy test (a game's puzzle rules) that
    // takes a second alone can take several there.
    testTimeout: 20_000,
  },
});
