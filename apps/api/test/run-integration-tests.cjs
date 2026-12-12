const { spawnSync } = require('node:child_process');
require('dotenv/config');

const { getTestDatabaseViolation } = require('./test-database-guard.cjs');

const violation = getTestDatabaseViolation(process.env);
if (violation) {
  console.error(violation);
  process.exit(1);
}
const testDbUrl = process.env.TEST_DATABASE_URL.trim();

const result = spawnSync(
  'pnpm',
  ['exec', 'jest', '--config', './test/jest-integration.json', '--runInBand'],
  {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: {
      ...process.env,
      NODE_ENV: 'test',
      AUTH_RATE_LIMIT: '10000', // tests log in many times per minute
      DATABASE_URL: testDbUrl,
      DIRECT_URL: testDbUrl,
    },
  },
);

process.exit(result.status ?? 1);
