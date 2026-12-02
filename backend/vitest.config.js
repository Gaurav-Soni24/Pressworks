import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    testTimeout: 60000,
    hookTimeout: 60000,
    fileParallelism: false,
    env: {
      NODE_ENV: 'test',
      MONGODB_URI: process.env.MONGODB_TEST_URI ?? 'mongodb://127.0.0.1:27017/pressworks_test',
      JWT_SECRET: 'test-secret-that-is-long-enough-for-validation-123',
      STORAGE_DIR: './storage-test',
      PAYMENT_PROVIDER: 'demo',
    },
  },
});
