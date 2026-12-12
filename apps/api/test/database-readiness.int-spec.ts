import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { validateEnv, type AppEnv } from '../src/config/env';
import { PrismaService } from '../src/database/prisma.service';

describe('PostgreSQL database readiness & schema constraints (integration)', () => {
  let prismaService: PrismaService;

  beforeAll(async () => {
    const env = validateEnv(process.env);
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: ConfigService,
          useValue: {
            get: <K extends keyof AppEnv>(key: K) => env[key],
          },
        },
        PrismaService,
      ],
    }).compile();

    prismaService = moduleRef.get(PrismaService);
    await prismaService.onModuleInit();
  });

  afterAll(async () => {
    await prismaService.onModuleDestroy();
  });

  it('connects to isolated PostgreSQL test database and passes readiness query', async () => {
    await expect(prismaService.checkConnection()).resolves.toBe(true);
  });

  it('has Row Level Security enabled on application and migration tables', async () => {
    const rows = await prismaService.client.$queryRaw<
      Array<{ tablename: string; rowsecurity: boolean }>
    >`SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public' AND tablename IN ('users', 'events', 'bookings', '_prisma_migrations') ORDER BY tablename`;

    expect(rows).toEqual([
      { tablename: '_prisma_migrations', rowsecurity: true },
      { tablename: 'bookings', rowsecurity: true },
      { tablename: 'events', rowsecurity: true },
      { tablename: 'users', rowsecurity: true },
    ]);
  });

  it('enforces nonnegative seats_available check constraint at database level', async () => {
    await expect(
      prismaService.client.event.create({
        data: {
          eventCode: 'INT-NEG-SEATS',
          name: 'Constraint Probe',
          venue: 'Test Hall',
          category: 'test',
          startsAt: new Date(Date.now() + 86_400_000),
          ticketPriceMinor: 1000,
          seatsAvailable: -1,
        },
      }),
    ).rejects.toThrow();
  });
});
