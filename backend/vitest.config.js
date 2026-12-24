import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/tests/**/*.test.js'],
    testTimeout: 15000,
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: 'vitest_jwt_secret_key_123456',
      DOWNLOAD_SIGNING_SECRET: 'vitest_download_secret_123456',
      RAZORPAY_WEBHOOK_SECRET: 'vitest_webhook_secret_123456',
      FRONTEND_URL: 'http://localhost:5173',
    },
  },
});
