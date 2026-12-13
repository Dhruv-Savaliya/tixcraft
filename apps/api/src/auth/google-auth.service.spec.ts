import { JwtService } from '@nestjs/jwt';
import { GoogleAuthService } from './google-auth.service';

const mockClient = {
  generateCodeVerifierAsync: jest.fn(),
  generateAuthUrl: jest.fn(),
  getToken: jest.fn(),
  verifyIdToken: jest.fn(),
};
jest.mock('google-auth-library', () => ({
  OAuth2Client: jest.fn(() => mockClient),
  CodeChallengeMethod: { S256: 'S256' },
}));

const config = {
  get: (k: string) =>
    ({
      GOOGLE_CLIENT_ID: 'cid',
      GOOGLE_CLIENT_SECRET: 'sec',
      GOOGLE_CALLBACK_URL: 'https://app.example/api/auth/google/callback',
      JWT_SECRET: 'x'.repeat(32),
    })[k],
};
const jwt = new JwtService({ secret: 'x'.repeat(32) });

function make() {
  mockClient.generateCodeVerifierAsync.mockResolvedValue({
    codeVerifier: 'ver',
    codeChallenge: 'chal',
  });
  mockClient.generateAuthUrl.mockImplementation(
    (o: Record<string, string>) =>
      `https://accounts.google.com/o/oauth2/v2/auth?state=${o.state}&code_challenge=${o.code_challenge}&code_challenge_method=${o.code_challenge_method}`,
  );
  return new GoogleAuthService(config as never, jwt);
}

describe('GoogleAuthService.start', () => {
  it('uses the code flow with S256 PKCE, a random state and a nonce, and keeps secrets in a signed cookie', async () => {
    const service = make();
    const { url, cookie } = await service.start();
    const u = new URL(url);
    expect(u.hostname).toBe('accounts.google.com');
    expect(u.searchParams.get('code_challenge_method')).toBe('S256');
    expect(u.searchParams.get('code_challenge')).toBe('chal');
    expect(u.searchParams.get('nonce')).toBeTruthy();
    expect(u.searchParams.get('state')).toBeTruthy();
    expect(url).not.toContain('ver&'); // the verifier never leaves the server/cookie
    expect(cookie.split('.')).toHaveLength(3);
  });

  it('two starts never share a state', async () => {
    const service = make();
    const a = new URL((await service.start()).url).searchParams.get('state');
    const b = new URL((await service.start()).url).searchParams.get('state');
    expect(a).not.toBe(b);
  });
});

describe('GoogleAuthService.complete', () => {
  async function started() {
    const service = make();
    const { url, cookie } = await service.start();
    const u = new URL(url);
    return { service, cookie, state: u.searchParams.get('state')! };
  }
  const idPayload = (nonce: string, over = {}) => ({
    getPayload: () => ({
      sub: 'g-123',
      email: 'Dhruv@Example.com',
      email_verified: true,
      name: 'Dhruv',
      nonce,
      ...over,
    }),
  });
  async function nonceOf(cookie: string) {
    return (await jwt.verifyAsync(cookie, { secret: 'x'.repeat(32) + ':oauth' })).nonce as string;
  }

  it('exchanges the code with the PKCE verifier and returns the verified profile', async () => {
    const { service, cookie, state } = await started();
    mockClient.getToken.mockResolvedValue({ tokens: { id_token: 'idt' } });
    mockClient.verifyIdToken.mockResolvedValue(idPayload(await nonceOf(cookie)));

    const result = await service.complete('code1', state, cookie);

    expect(mockClient.getToken).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'code1', codeVerifier: expect.any(String) }),
    );
    expect(mockClient.verifyIdToken).toHaveBeenCalledWith({ idToken: 'idt', audience: 'cid' });
    expect(result.profile).toEqual({ sub: 'g-123', email: 'dhruv@example.com', name: 'Dhruv' });
    expect(result.linkUserId).toBeNull();
  });

  it.each([
    ['no cookie', (s: string) => ({ state: s, cookie: undefined })],
    ['tampered cookie', (s: string) => ({ state: s, cookie: 'a.b.c' })],
    ['state mismatch', () => ({ state: 'other', cookie: 'KEEP' })],
  ])('refuses %s without calling Google', async (_n, mutate) => {
    const { service, cookie, state } = await started();
    mockClient.getToken.mockClear();
    const m = mutate(state);
    await expect(
      service.complete('code1', m.state, m.cookie === 'KEEP' ? cookie : m.cookie),
    ).rejects.toMatchObject({ response: { code: 'GOOGLE_STATE_INVALID' } });
    expect(mockClient.getToken).not.toHaveBeenCalled();
  });

  it('refuses a wrong nonce (replayed id token)', async () => {
    const { service, cookie, state } = await started();
    mockClient.getToken.mockResolvedValue({ tokens: { id_token: 'idt' } });
    mockClient.verifyIdToken.mockResolvedValue(idPayload('different'));
    await expect(service.complete('c', state, cookie)).rejects.toMatchObject({
      response: { code: 'GOOGLE_AUTH_FAILED' },
    });
  });

  it('refuses an unverified Google email', async () => {
    const { service, cookie, state } = await started();
    mockClient.getToken.mockResolvedValue({ tokens: { id_token: 'idt' } });
    mockClient.verifyIdToken.mockResolvedValue(
      idPayload(await nonceOf(cookie), { email_verified: false }),
    );
    await expect(service.complete('c', state, cookie)).rejects.toMatchObject({
      response: { code: 'GOOGLE_EMAIL_UNVERIFIED' },
    });
  });

  it('turns provider failures (bad code, invalid token) into GOOGLE_AUTH_FAILED', async () => {
    const { service, cookie, state } = await started();
    mockClient.getToken.mockRejectedValue(new Error('invalid_grant'));
    await expect(service.complete('c', state, cookie)).rejects.toMatchObject({
      response: { code: 'GOOGLE_AUTH_FAILED' },
    });
  });

  it('carries the signed-in user id for account linking', async () => {
    const service = make();
    const { url, cookie } = await service.start('user-9');
    const state = new URL(url).searchParams.get('state')!;
    mockClient.getToken.mockResolvedValue({ tokens: { id_token: 'idt' } });
    mockClient.verifyIdToken.mockResolvedValue(idPayload(await nonceOf(cookie)));
    expect((await service.complete('c', state, cookie)).linkUserId).toBe('user-9');
  });
});
