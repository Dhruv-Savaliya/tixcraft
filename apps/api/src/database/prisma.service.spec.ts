import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ConfigService } from '@nestjs/config';
import type { AppEnv } from '../config/env';
import { buildPgPoolConfig, loadSslCaCertificate, PrismaService } from './prisma.service';

describe('buildPgPoolConfig', () => {
  it('enables SSL with relaxed cert chain for Supabase pooler URLs even when sslmode=require is present', () => {
    const config = buildPgPoolConfig(
      'postgresql://user:pass@aws-1-ap-south-1.pooler.supabase.com:6543/postgres?pgbouncer=true&sslmode=require',
    );

    expect(config.max).toBe(10);
    expect(config.ssl).toEqual({ rejectUnauthorized: false });
    expect(config.connectionString).not.toContain('sslmode=require');
    expect(config.connectionString).toContain('pgbouncer=true');
  });

  it('preserves strict SSL when sslmode=verify-full is explicitly requested', () => {
    const config = buildPgPoolConfig(
      'postgresql://user:pass@db.example.com:5432/tixcraft?sslmode=verify-full',
    );

    expect(config.ssl).toEqual({ rejectUnauthorized: true });
    expect(config.connectionString).toContain('sslmode=verify-full');
  });

  it('verifies the Supabase certificate chain when a CA certificate is provided', () => {
    const ca = '-----BEGIN CERTIFICATE-----\nabc\n-----END CERTIFICATE-----';
    const config = buildPgPoolConfig(
      'postgresql://user:pass@aws-1-ap-south-1.pooler.supabase.com:6543/postgres?pgbouncer=true',
      ca,
    );

    expect(config.ssl).toEqual({ rejectUnauthorized: true, ca });
  });

  it('ignores a CA certificate for non-SSL local PostgreSQL URLs', () => {
    const config = buildPgPoolConfig(
      'postgresql://postgres:postgres@localhost:5432/tixcraft_test',
      'ca',
    );

    expect(config.ssl).toBeUndefined();
  });

  it('leaves SSL undefined for non-SSL local PostgreSQL URLs', () => {
    const config = buildPgPoolConfig('postgresql://postgres:postgres@localhost:5432/tixcraft_test');

    expect(config.ssl).toBeUndefined();
  });
});

describe('PrismaService', () => {
  it('reports unconfigured and returns false for checkConnection when DATABASE_URL is absent', async () => {
    const mockConfig = {
      get: jest.fn().mockReturnValue(undefined),
    } as unknown as ConfigService<AppEnv, true>;

    const service = new PrismaService(mockConfig);
    expect(service.isConfigured()).toBe(false);
    await expect(service.checkConnection()).resolves.toBe(false);
    expect(() => service.client).toThrow('DATABASE_URL is not configured');
  });
});

describe('loadSslCaCertificate', () => {
  it('returns undefined when no path is configured', () => {
    expect(loadSslCaCertificate(undefined)).toBeUndefined();
  });

  it('reads the PEM certificate from the configured path', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tixcraft-ca-'));
    const file = join(dir, 'ca.pem');
    writeFileSync(file, '-----BEGIN CERTIFICATE-----\nabc\n-----END CERTIFICATE-----\n');

    try {
      expect(loadSslCaCertificate(file)).toContain('BEGIN CERTIFICATE');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fails fast with a clear error when the certificate file is missing', () => {
    expect(() => loadSslCaCertificate('/nonexistent/supabase-ca.pem')).toThrow(
      /DATABASE_SSL_CA_PATH.*cannot be read/,
    );
  });
});
