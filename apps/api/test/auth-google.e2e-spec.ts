import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { createTestApp } from './create-test-app';

describe('Google OAuth routes (e2e, no network)', () => {
  let app: INestApplication;
  const user = { findUnique: jest.fn(), update: jest.fn() };
  beforeAll(async () => {
    app = await createTestApp({ client: { user }, isConfigured: () => true });
  });
  afterAll(() => app.close());

  it('GET /auth/google redirects to Google with PKCE/state/nonce and sets a HttpOnly state cookie', async () => {
    const res = await request(app.getHttpServer()).get('/api/auth/google').expect(302);
    const u = new URL(String(res.headers.location));
    expect(u.origin).toBe('https://accounts.google.com');
    expect(u.searchParams.get('client_id')).toBe(String(process.env.GOOGLE_CLIENT_ID));
    expect(u.searchParams.get('redirect_uri')).toBe(String(process.env.GOOGLE_CALLBACK_URL));
    expect(u.searchParams.get('response_type')).toBe('code');
    expect(u.searchParams.get('code_challenge_method')).toBe('S256');
    for (const k of ['state', 'nonce', 'code_challenge'])
      expect(u.searchParams.get(k)).toBeTruthy();
    const cookie = (res.headers['set-cookie'] as unknown as string[]).find((c) =>
      c.startsWith('tix_oauth='),
    )!;
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/Path=\/api\/auth/);
    expect(cookie).not.toContain(u.searchParams.get('code_challenge')!.slice(0, 0) + 'verifier');
  });

  it('callback without a matching state cookie goes back to /login with an error, creating nothing', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/auth/google/callback?code=abc&state=forged')
      .expect(302);
    expect(res.headers.location).toBe('https://app.example/login?error=GOOGLE_STATE_INVALID');
    expect(user.findUnique).not.toHaveBeenCalled();
    expect(res.headers.location).not.toMatch(/token|access/i);
  });

  it('a denied consent screen returns to /login', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/auth/google/callback?error=access_denied')
      .expect(302);
    expect(res.headers.location).toBe('https://app.example/login?error=GOOGLE_DENIED');
  });

  it('never redirects anywhere but APP_URL, whatever the query says', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/auth/google/callback?error=https://evil.example')
      .expect(302);
    expect(new URL(String(res.headers.location)).origin).toBe('https://app.example');
  });

  it('linking requires a signed-in user', async () => {
    await request(app.getHttpServer()).post('/api/auth/google/link').expect(401);
    const token = await app
      .get(JwtService)
      .signAsync({ sub: '3f2b8c1e-5d4a-4f6b-9a7e-1c2d3e4f5a6b', role: 'CUSTOMER' });
    const res = await request(app.getHttpServer())
      .post('/api/auth/google/link')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(res.body.url).toContain('accounts.google.com');
  });
});
