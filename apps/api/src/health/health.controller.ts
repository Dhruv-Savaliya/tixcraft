import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { HealthResponse, ReadinessResponse } from '@tixcraft/contracts';
import { PrismaService } from '../database/prisma.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Check API liveness' })
  @ApiOkResponse({
    description: 'API process is responsive',
    schema: {
      type: 'object',
      properties: {
        status: { type: 'string', example: 'ok' },
      },
    },
  })
  getHealth(): HealthResponse {
    return { status: 'ok' };
  }

  @Get('ready')
  @ApiOperation({ summary: 'Check database readiness with a lightweight PostgreSQL query' })
  @ApiOkResponse({
    description: 'API and PostgreSQL database are ready',
    schema: {
      type: 'object',
      properties: {
        status: { type: 'string', example: 'ok' },
        database: { type: 'string', example: 'up' },
      },
    },
  })
  @ApiServiceUnavailableResponse({
    description: 'Database is unconfigured or unreachable',
  })
  async getReadiness(): Promise<ReadinessResponse> {
    const isDatabaseUp = await this.prisma.checkConnection();
    if (!isDatabaseUp) {
      throw new ServiceUnavailableException({
        code: 'DATABASE_UNAVAILABLE',
        message: 'Database connection is unavailable',
      });
    }

    return {
      status: 'ok',
      database: 'up',
    };
  }
}
