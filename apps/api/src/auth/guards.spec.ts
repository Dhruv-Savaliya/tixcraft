import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { JwtAuthGuard } from './jwt-auth.guard';
import { Roles } from './roles.decorator';
import { RolesGuard } from './roles.guard';

const jwt = new JwtService({ secret: 'x'.repeat(32) });

function ctx(request: object, handler: object = () => undefined): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => handler,
    getClass: () => class {},
  } as unknown as ExecutionContext;
}

describe('JwtAuthGuard', () => {
  const guard = new JwtAuthGuard(jwt);

  it('rejects a missing Authorization header with 401', async () => {
    await expect(guard.canActivate(ctx({ headers: {} }))).rejects.toMatchObject({ status: 401 });
  });

  it('rejects a token signed with another secret', async () => {
    const forged = await new JwtService({ secret: 'y'.repeat(32) }).signAsync({
      sub: 'u',
      role: 'ADMIN',
    });
    await expect(
      guard.canActivate(ctx({ headers: { authorization: `Bearer ${forged}` } })),
    ).rejects.toMatchObject({ status: 401 });
  });

  it('rejects an expired token', async () => {
    const expired = await jwt.signAsync({ sub: 'u', role: 'CUSTOMER' }, { expiresIn: -10 });
    await expect(
      guard.canActivate(ctx({ headers: { authorization: `Bearer ${expired}` } })),
    ).rejects.toMatchObject({ status: 401 });
  });

  it('attaches the verified identity to the request', async () => {
    const token = await jwt.signAsync({ sub: 'u1', role: 'CUSTOMER' });
    const req: { headers: object; user?: unknown } = {
      headers: { authorization: `Bearer ${token}` },
    };
    await expect(guard.canActivate(ctx(req))).resolves.toBe(true);
    expect(req.user).toEqual({ id: 'u1', role: 'CUSTOMER' });
  });
});

describe('RolesGuard', () => {
  class Probe {
    @Roles('ADMIN')
    adminOnly() {}
    open() {}
  }
  const guard = new RolesGuard(new Reflector());

  it('forbids a CUSTOMER on an admin route with 403', () => {
    expect(() =>
      guard.canActivate(ctx({ user: { id: 'u', role: 'CUSTOMER' } }, Probe.prototype.adminOnly)),
    ).toThrow(expect.objectContaining({ status: 403 }));
  });

  it('allows an ADMIN and routes without role metadata', () => {
    expect(
      guard.canActivate(ctx({ user: { id: 'u', role: 'ADMIN' } }, Probe.prototype.adminOnly)),
    ).toBe(true);
    expect(
      guard.canActivate(ctx({ user: { id: 'u', role: 'CUSTOMER' } }, Probe.prototype.open)),
    ).toBe(true);
  });
});
