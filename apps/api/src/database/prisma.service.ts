import { readFileSync } from 'node:fs';
import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool, type PoolConfig } from 'pg';
import { PrismaClient } from '../generated/prisma/client';
import type { AppEnv } from '../config/env';

export function buildPgPoolConfig(databaseUrl: string, caCertificate?: string): PoolConfig {
  const parsedUrl = new URL(databaseUrl);
  const sslMode = parsedUrl.searchParams.get('sslmode');
  const isSupabaseHost = parsedUrl.hostname.endsWith('supabase.com');

  let ssl: PoolConfig['ssl'];
  if (sslMode === 'verify-full' || sslMode === 'verify-ca') {
    ssl = { rejectUnauthorized: true };
  } else if (caCertificate && (sslMode === 'require' || isSupabaseHost)) {
    // Verified TLS: the provided CA (e.g. Supabase Root CA) must sign the server certificate.
    if (sslMode === 'require') {
      parsedUrl.searchParams.delete('sslmode');
    }
    ssl = { rejectUnauthorized: true, ca: caCertificate };
  } else if (sslMode === 'require' || isSupabaseHost) {
    // Remove sslmode=require from the raw string so pg does not override rejectUnauthorized=false
    // against Supabase pooler certificate chains.
    if (sslMode === 'require') {
      parsedUrl.searchParams.delete('sslmode');
    }
    ssl = { rejectUnauthorized: false };
  }

  return {
    connectionString: parsedUrl.toString(),
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    ssl,
  };
}

export function loadSslCaCertificate(certificatePath: string | undefined): string | undefined {
  if (!certificatePath) {
    return undefined;
  }
  try {
    return readFileSync(certificatePath, 'utf8');
  } catch {
    throw new Error(
      `DATABASE_SSL_CA_PATH is set but the certificate at "${certificatePath}" cannot be read`,
    );
  }
}

@Injectable()
export class PrismaService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private readonly pool: Pool | null = null;
  private readonly prismaClient: PrismaClient | null = null;

  constructor(private readonly configService: ConfigService<AppEnv, true>) {
    const databaseUrl = this.configService.get('DATABASE_URL', { infer: true });
    if (databaseUrl) {
      const caCertificate = loadSslCaCertificate(
        this.configService.get('DATABASE_SSL_CA_PATH', { infer: true }),
      );
      if (!caCertificate && !databaseUrl.includes('localhost')) {
        this.logger.warn(
          'DATABASE_SSL_CA_PATH is not set; remote TLS connections are encrypted but the server certificate is not verified.',
        );
      }
      this.pool = new Pool(buildPgPoolConfig(databaseUrl, caCertificate));
      const adapter = new PrismaPg(this.pool);
      this.prismaClient = new PrismaClient({ adapter });
    }
  }

  get client(): PrismaClient {
    if (!this.prismaClient) {
      throw new Error('DATABASE_URL is not configured');
    }
    return this.prismaClient;
  }

  isConfigured(): boolean {
    return this.prismaClient !== null;
  }

  async onModuleInit(): Promise<void> {
    if (!this.prismaClient) {
      this.logger.warn('DATABASE_URL is not configured; starting without database connection.');
      return;
    }
    try {
      await this.prismaClient.$connect();
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Unknown connection error';
      this.logger.warn(`Initial database connection failed: ${reason}`);
    }
  }

  async checkConnection(): Promise<boolean> {
    if (!this.prismaClient) {
      return false;
    }
    try {
      await this.prismaClient.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.prismaClient) {
      await this.prismaClient.$disconnect();
    }
    if (this.pool) {
      await this.pool.end();
    }
  }
}
