import { validateEnv, parseCorsOrigins } from './env';

describe('validateEnv', () => {
  it('applies safe defaults for local development', () => {
    const env = validateEnv({});
    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(4000);
    expect(env.CORS_ORIGIN).toBe('http://localhost:3000');
    expect(env.AUTH_RATE_LIMIT).toBe(10);
  });

  it('rejects a non-positive AUTH_RATE_LIMIT', () => {
    expect(() => validateEnv({ AUTH_RATE_LIMIT: '0' })).toThrow(/AUTH_RATE_LIMIT/);
  });

  it('accepts an optional DATABASE_SSL_CA_PATH and treats empty as unset', () => {
    expect(
      validateEnv({ DATABASE_SSL_CA_PATH: './certs/supabase-ca.pem' }).DATABASE_SSL_CA_PATH,
    ).toBe('./certs/supabase-ca.pem');
    expect(validateEnv({ DATABASE_SSL_CA_PATH: '' }).DATABASE_SSL_CA_PATH).toBeUndefined();
  });

  it('rejects invalid database URL scheme', () => {
    expect(() =>
      validateEnv({
        DATABASE_URL: 'mysql://localhost:3306/tixcraft',
      }),
    ).toThrow(/Database URL must start with postgresql:\/\/ or postgres:\/\//);
  });

  it('rejects short JWT_SECRET when provided', () => {
    expect(() =>
      validateEnv({
        JWT_SECRET: 'too-short',
      }),
    ).toThrow(/JWT_SECRET must be at least 32 characters/);
  });

  it('requires DATABASE_URL in production', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
      }),
    ).toThrow(/DATABASE_URL is required in production/);
  });

  it('parses comma-separated CORS origins cleanly', () => {
    expect(parseCorsOrigins('http://localhost:3000, https://tixcraft.example.com ')).toEqual([
      'http://localhost:3000',
      'https://tixcraft.example.com',
    ]);
  });
});
