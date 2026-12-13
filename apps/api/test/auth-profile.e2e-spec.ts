import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { createTestApp } from './create-test-app';

const UUID = '3f2b8c1e-5d4a-4f6b-9a7e-1c2d3e4f5a6b';

describe('PATCH /auth/me (e2e, mocked persistence)', () => {
  let app: INestApplication;
  let token: string;
  const user = { update: jest.fn() };

  beforeAll(async () => {
    app = await createTestApp({ client: { user }, isConfigured: () => true });
    token = await app.get(JwtService).signAsync({ sub: UUID, role: 'CUSTOMER' });
  });
  afterAll(() => app.close());
  beforeEach(() => {
    jest.resetAllMocks();
    user.update.mockImplementation(({ data }: { data: { name: string | null } }) =>
      Promise.resolve({ id: UUID, email: 'a@b.co', role: 'CUSTOMER', name: data.name }),
    );
  });

  const patch = () => request(app.getHttpServer()).patch('/api/auth/me');

  it('requires a signed-in user', async () => {
    await patch().send({ name: 'Asha' }).expect(401);
    expect(user.update).not.toHaveBeenCalled();
  });

  it('updates the name of the token user and returns the summary', async () => {
    const res = await patch()
      .set('Authorization', `Bearer ${token}`)
      .send({ name: ' Asha Patel ' })
      .expect(200);

    expect(res.body).toMatchObject({
      id: UUID,
      email: 'a@b.co',
      role: 'CUSTOMER',
      name: 'Asha Patel',
    });
    expect(res.body).not.toHaveProperty('passwordHash');
    expect(res.body).not.toHaveProperty('googleSub');
    expect(user.update.mock.calls[0][0].where).toEqual({ id: UUID });
  });

  it.each([
    [{ name: 'x'.repeat(81) }],
    [{ name: 42 }],
    [{ name: 'Asha', role: 'ADMIN' }],
    [{ name: 'Asha', email: 'other@b.co' }],
    [{}],
  ])('rejects %j with 400 before any write', async (body) => {
    const res = await patch().set('Authorization', `Bearer ${token}`).send(body).expect(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(user.update).not.toHaveBeenCalled();
  });
});
