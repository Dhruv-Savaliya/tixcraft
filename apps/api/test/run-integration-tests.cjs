const { spawnSync } = require('node:child_process');
require('dotenv/config');

const testDbUrl = process.env.TEST_DATABASE_URL?.trim();
const devDbUrl = process.env.DATABASE_URL?.trim();
const nodeEnv = process.env.NODE_ENV?.trim();

if (!testDbUrl) {
  console.error(
    'BLOCKED: TEST_DATABASE_URL is not configured. Configure an isolated PostgreSQL test database before running DB integration tests.',
  );
  process.exit(1);
}

if (nodeEnv === 'production') {
  console.error('ABORTED: Refusing to run integration tests when NODE_ENV=production.');
  process.exit(1);
}

if (devDbUrl && testDbUrl === devDbUrl) {
  console.error(
    'ABORTED: TEST_DATABASE_URL matches DATABASE_URL. Integration tests require an isolated test database.',
  );
  process.exit(1);
}

if (/\bprod(uction)?\b/i.test(testDbUrl)) {
  console.error('ABORTED: TEST_DATABASE_URL appears to reference a production database.');
  process.exit(1);
}

const result = spawnSync(
  'pnpm',
  ['exec', 'jest', '--config', './test/jest-integration.json', '--runInBand'],
  {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: {
      ...process.env,
      NODE_ENV: 'test',
      DATABASE_URL: testDbUrl,
    },
  },
);

process.exit(result.status ?? 1);
