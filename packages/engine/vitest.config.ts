import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'unit', include: ['test/**/*.test.ts'], environment: 'node' } },
      {
        // `pnpm simulate`: thousands of CPU battles to check balance. Slow, so not in `pnpm test`.
        test: {
          name: 'sim',
          include: ['sim/**/*.test.ts'],
          environment: 'node',
          testTimeout: 600_000,
        },
      },
    ],
  },
});
