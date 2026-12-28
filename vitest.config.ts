import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
    // One file of the hub's suite is one test, which runs past 5 seconds on a loaded machine.
    testTimeout: 60_000,
  },
});
