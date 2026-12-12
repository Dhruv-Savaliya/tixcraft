import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  retries: 0,
  webServer: process.env.CI
    ? [
        {
          command: 'pnpm --filter @tixcraft/api start',
          url: 'http://localhost:4000/api/health/ready',
          env: { NODE_ENV: 'production' },
        },
        {
          command: 'pnpm --filter @tixcraft/web start',
          url: 'http://localhost:3000',
          env: { NODE_ENV: 'production' },
        },
      ]
    : undefined,
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
