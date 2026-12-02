import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    testTimeout: 60000,
    hookTimeout: 60000,
    fileParallelism: false,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: process.env.DATABASE_TEST_URL ?? 'pglite://memory',
      STORAGE_DRIVER: 'local',
      JWT_SECRET: 'test-secret-that-is-long-enough-for-validation-123',
      STORAGE_DIR: './storage-test',
      PAYMENT_PROVIDER: 'demo',
    },
  },
});
