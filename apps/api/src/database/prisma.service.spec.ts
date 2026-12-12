import { ConfigService } from '@nestjs/config';
import type { AppEnv } from '../config/env';
import { buildPgPoolConfig, PrismaService } from './prisma.service';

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
