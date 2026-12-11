import { ServiceUnavailableException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../database/prisma.service';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  it('returns liveness status ok', () => {
    const mockPrisma = { checkConnection: jest.fn() };
    const controller = new HealthController(mockPrisma as unknown as PrismaService);

    expect(controller.getHealth()).toEqual({ status: 'ok' });
  });

  it('returns readiness ok when database connection succeeds', async () => {
    const checkConnection = jest.fn().mockResolvedValue(true);
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: PrismaService, useValue: { checkConnection } }],
    }).compile();

    const controller = moduleRef.get(HealthController);
    await expect(controller.getReadiness()).resolves.toEqual({
      status: 'ok',
      database: 'up',
    });
    expect(checkConnection).toHaveBeenCalledTimes(1);
  });

  it('throws ServiceUnavailableException when database connection fails', async () => {
    const checkConnection = jest.fn().mockResolvedValue(false);
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: PrismaService, useValue: { checkConnection } }],
    }).compile();

    const controller = moduleRef.get(HealthController);
    await expect(controller.getReadiness()).rejects.toThrow(ServiceUnavailableException);
    expect(checkConnection).toHaveBeenCalledTimes(1);
  });
});
