import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database/prisma.service';
import { configureApp } from '../src/main';

describe('Health API (e2e)', () => {
  let app: INestApplication;
  const mockCheckConnection = jest.fn<Promise<boolean>, []>();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue({
        checkConnection: mockCheckConnection,
        isConfigured: () => true,
      })
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  beforeEach(() => {
    mockCheckConnection.mockReset();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/health returns 200 with { status: "ok" } and security/correlation headers', async () => {
    const response = await request(app.getHttpServer()).get('/api/health').expect(200);

    expect(response.body).toEqual({ status: 'ok' });
    expect(response.headers['x-request-id']).toBeDefined();
    expect(response.headers['x-content-type-options']).toBe('nosniff');
  });

  it('GET /api/health/ready returns 200 when database check succeeds', async () => {
    mockCheckConnection.mockResolvedValueOnce(true);

    const response = await request(app.getHttpServer()).get('/api/health/ready').expect(200);

    expect(response.body).toEqual({ status: 'ok', database: 'up' });
  });

  it('GET /api/health/ready returns 503 with error envelope when database is unavailable', async () => {
    mockCheckConnection.mockResolvedValueOnce(false);

    const response = await request(app.getHttpServer()).get('/api/health/ready').expect(503);

    expect(response.body).toEqual({
      statusCode: 503,
      code: 'DATABASE_UNAVAILABLE',
      message: 'Database connection is unavailable',
    });
  });

  it('returns consistent 404 error envelope for unknown API routes', async () => {
    const response = await request(app.getHttpServer()).get('/api/non-existent-route').expect(404);

    expect(response.body).toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
    });
  });
});
