// eslint-disable-next-line @typescript-eslint/no-require-imports
const { getTestDatabaseViolation } = require('../../test/test-database-guard.cjs') as {
  getTestDatabaseViolation: (env: Record<string, string | undefined>) => string | null;
};

const supabaseDev =
  'postgresql://postgres.ref:pw@aws-1-ap-south-1.pooler.supabase.com:6543/postgres?pgbouncer=true';
const supabaseDirect =
  'postgresql://postgres.ref:pw@aws-1-ap-south-1.pooler.supabase.com:5432/postgres';
const localTest = 'postgresql://tixcraft:pw@localhost:5432/tixcraft_test?schema=public';

describe('getTestDatabaseViolation', () => {
  it('accepts an isolated local test database', () => {
    expect(
      getTestDatabaseViolation({
        TEST_DATABASE_URL: localTest,
        DATABASE_URL: supabaseDev,
        DIRECT_URL: supabaseDirect,
      }),
    ).toBeNull();
  });

  it('accepts CI where the app URLs point at the same local test database', () => {
    expect(
      getTestDatabaseViolation({
        TEST_DATABASE_URL: localTest,
        DATABASE_URL: 'postgresql://tixcraft:pw@localhost:5432/tixcraft_test',
        DIRECT_URL: 'postgresql://tixcraft:pw@localhost:5432/tixcraft_test',
      }),
    ).toBeNull();
  });

  it('blocks when TEST_DATABASE_URL is missing', () => {
    expect(getTestDatabaseViolation({ DATABASE_URL: supabaseDev })).toMatch(/not configured/);
  });

  it('blocks production NODE_ENV', () => {
    expect(
      getTestDatabaseViolation({ TEST_DATABASE_URL: localTest, NODE_ENV: 'production' }),
    ).toMatch(/production/);
  });

  it('blocks the pooled development URL used as the test database', () => {
    expect(
      getTestDatabaseViolation({ TEST_DATABASE_URL: supabaseDev, DATABASE_URL: supabaseDev }),
    ).toMatch(/DATABASE_URL/);
  });

  it('blocks the development database reached through DIRECT_URL on another port or params', () => {
    expect(
      getTestDatabaseViolation({
        TEST_DATABASE_URL: supabaseDirect + '?sslmode=require',
        DATABASE_URL: supabaseDev,
        DIRECT_URL: supabaseDirect,
      }),
    ).toMatch(/development/);
  });

  it('blocks remote databases whose name does not contain "test"', () => {
    expect(
      getTestDatabaseViolation({
        TEST_DATABASE_URL: 'postgresql://u:pw@db.example.com:5432/postgres',
      }),
    ).toMatch(/"test"/);
  });

  it('blocks names that look like production', () => {
    expect(
      getTestDatabaseViolation({
        TEST_DATABASE_URL: 'postgresql://u:pw@localhost:5432/prod_test',
      }),
    ).toMatch(/production/);
  });

  it('never echoes credentials in violation messages', () => {
    const message = getTestDatabaseViolation({
      TEST_DATABASE_URL: supabaseDev,
      DATABASE_URL: supabaseDev,
    });
    expect(message).not.toContain('pw@');
  });
});
