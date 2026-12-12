import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { PrismaClient } from '../src/generated/prisma/client';
import { buildPgPoolConfig, loadSslCaCertificate } from '../src/database/prisma.service';
import { ensureAdmin } from '../src/database/seed-admin';

async function main(): Promise<void> {
  const url = process.env['DIRECT_URL'] || process.env['DATABASE_URL'];
  if (!url) {
    throw new Error('DATABASE_URL (or DIRECT_URL) must be set');
  }
  const ca = loadSslCaCertificate(process.env['DATABASE_SSL_CA_PATH'] || undefined);
  const pool = new Pool(buildPgPoolConfig(url, ca));
  const client = new PrismaClient({ adapter: new PrismaPg(pool) });
  try {
    await ensureAdmin(client, process.env['ADMIN_EMAIL'], process.env['ADMIN_PASSWORD']);
    console.log('Admin account is ready.');
  } finally {
    await client.$disconnect();
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
