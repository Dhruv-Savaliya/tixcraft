import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  // A deployed free-tier API can need a while to wake up; local and CI runs keep the 5 s default.
  expect: { timeout: process.env.PLAYWRIGHT_BASE_URL ? 20_000 : 5_000 },
  retries: 0,
  // 'github' turns failures into annotations that can be read without Actions log access.
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  webServer: process.env.CI
    ? [
        {
          command: 'pnpm --filter @tixcraft/api start',
          url: 'http://localhost:4000/api/health/ready',
          env: {
            NODE_ENV: 'production',
            // Journeys register and log in from one IP far faster than real users would.
            AUTH_RATE_LIMIT: '10000',
          },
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
      // PLAYWRIGHT_CHANNEL=msedge reuses an installed Edge when Chromium is not downloaded.
      use: { ...devices['Desktop Chrome'], channel: process.env.PLAYWRIGHT_CHANNEL || undefined },
    },
  ],
});
