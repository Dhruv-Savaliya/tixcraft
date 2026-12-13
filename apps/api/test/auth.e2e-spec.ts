import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from './create-test-app';

describe('Auth API (e2e, mocked persistence)', () => {
  let app: INestApplication;
  const user = { create: jest.fn(), findUnique: jest.fn() };

  beforeAll(async () => {
    app = await createTestApp({ client: { user }, isConfigured: () => true });
  });
  afterAll(() => app.close());
  beforeEach(() => jest.resetAllMocks());

  it('POST /api/auth/register returns 201 {id,email,role} without a hash', async () => {
    user.create.mockResolvedValue({
      id: 'u1',
      email: 'a@b.co',
      role: 'CUSTOMER',
      passwordHash: 'h',
    });

    const res = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ email: 'a@b.co', password: 'Secret123!' })
      .expect(201);

    expect(res.body).toMatchObject({ id: 'u1', email: 'a@b.co', role: 'CUSTOMER', name: null });
    expect(res.body).not.toHaveProperty('passwordHash');
    expect(res.body).not.toHaveProperty('googleSub');
  });

  it('rejects role injection on register with 400 and never writes', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ email: 'a@b.co', password: 'Secret123!', role: 'ADMIN' })
      .expect(400);

    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(user.create).not.toHaveBeenCalled();
  });

  it.each([
    [{ email: 'not-an-email', password: 'Secret123!' }],
    [{ email: 'a@b.co', password: 'short' }],
    [{}],
  ])('rejects invalid register body %j with 400', async (body) => {
    await request(app.getHttpServer()).post('/api/auth/register').send(body).expect(400);
  });

  it('POST /api/auth/login with unknown user returns generic 401', async () => {
    user.findUnique.mockResolvedValue(null);

    const res = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'a@b.co', password: 'whatever1' })
      .expect(401);

    expect(res.body).toEqual({
      statusCode: 401,
      code: 'UNAUTHENTICATED',
      message: 'Invalid email or password',
    });
  });
});
