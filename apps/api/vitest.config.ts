import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
  },
  resolve: {
    // resolve workspace package alias to source for vitest
    alias: {
      '@mitraos/shared': new URL('../../packages/shared/src/index.ts', import.meta.url).pathname,
    },
  },
});
