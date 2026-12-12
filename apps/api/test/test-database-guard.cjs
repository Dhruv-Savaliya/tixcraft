const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

function parse(url) {
  try {
    const parsed = new URL(url);
    return { host: parsed.hostname.toLowerCase(), db: parsed.pathname.replace(/^\//, '') };
  } catch {
    return null;
  }
}

/**
 * Returns a violation message (never containing credentials) or null when the
 * environment is safe for destructive integration tests.
 */
function getTestDatabaseViolation(env) {
  const testUrl = env.TEST_DATABASE_URL?.trim();
  if (!testUrl) {
    return 'BLOCKED: TEST_DATABASE_URL is not configured. Configure an isolated PostgreSQL test database before running DB integration tests.';
  }
  if (env.NODE_ENV?.trim() === 'production') {
    return 'ABORTED: Refusing to run integration tests when NODE_ENV=production.';
  }

  const test = parse(testUrl);
  if (!test) {
    return 'ABORTED: TEST_DATABASE_URL is not a valid URL.';
  }
  if (/prod(uction)?/i.test(test.db) || /\bprod(uction)?\b/i.test(test.host)) {
    return 'ABORTED: TEST_DATABASE_URL appears to reference a production database.';
  }
  if (!LOOPBACK_HOSTS.has(test.host)) {
    for (const key of ['DATABASE_URL', 'DIRECT_URL']) {
      const dev = env[key]?.trim() ? parse(env[key].trim()) : null;
      if (dev && dev.host === test.host && dev.db === test.db) {
        return `ABORTED: TEST_DATABASE_URL targets the same development database as ${key}. Integration tests require an isolated test database.`;
      }
    }
  }
  if (!/test/i.test(test.db)) {
    return 'ABORTED: TEST_DATABASE_URL database name must contain "test".';
  }
  return null;
}

module.exports = { getTestDatabaseViolation };
