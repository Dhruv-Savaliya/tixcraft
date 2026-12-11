import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { PrismaClient } from '../generated/prisma/client';
import type { AppEnv } from '../config/env';

@Injectable()
export class PrismaService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private readonly pool: Pool | null = null;
  private readonly prismaClient: PrismaClient | null = null;

  constructor(private readonly configService: ConfigService<AppEnv, true>) {
    const databaseUrl = this.configService.get('DATABASE_URL', { infer: true });
    if (databaseUrl) {
      const requiresSsl =
        databaseUrl.includes('sslmode=require') || databaseUrl.includes('supabase.com');
      this.pool = new Pool({
        connectionString: databaseUrl,
        max: 10,
        idleTimeoutMillis: 30_000,
        connectionTimeoutMillis: 5_000,
        ssl: requiresSsl ? { rejectUnauthorized: false } : undefined,
      });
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
