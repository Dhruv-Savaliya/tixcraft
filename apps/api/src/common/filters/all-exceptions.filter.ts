import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type { ApiErrorResponse } from '@tixcraft/contracts';

interface HttpExceptionBody {
  message?: string | string[];
  code?: string;
}

const STATUS_CODE_MAP: Record<number, string> = {
  [HttpStatus.BAD_REQUEST]: 'VALIDATION_ERROR',
  [HttpStatus.UNAUTHORIZED]: 'UNAUTHENTICATED',
  [HttpStatus.FORBIDDEN]: 'FORBIDDEN',
  [HttpStatus.NOT_FOUND]: 'NOT_FOUND',
  [HttpStatus.CONFLICT]: 'CONFLICT',
  [HttpStatus.TOO_MANY_REQUESTS]: 'RATE_LIMITED',
  [HttpStatus.SERVICE_UNAVAILABLE]: 'SERVICE_UNAVAILABLE',
};

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const { statusCode, code, message } = this.normalizeException(exception);

    if (statusCode >= 500) {
      const requestId = request.headers['x-request-id'] ?? 'unknown';
      const errorName = exception instanceof Error ? exception.name : 'UnknownError';
      this.logger.error(
        `[${String(requestId)}] ${request.method} ${request.url} -> ${statusCode} (${errorName})`,
      );
    }

    const payload: ApiErrorResponse = {
      statusCode,
      code,
      message,
    };

    response.status(statusCode).json(payload);
  }

  private normalizeException(exception: unknown): ApiErrorResponse {
    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const rawResponse = exception.getResponse();

      if (typeof rawResponse === 'string') {
        return {
          statusCode,
          code: STATUS_CODE_MAP[statusCode] ?? 'HTTP_ERROR',
          message: rawResponse,
        };
      }

      if (typeof rawResponse === 'object' && rawResponse !== null) {
        const body = rawResponse as HttpExceptionBody;
        const message = Array.isArray(body.message)
          ? body.message.join('; ')
          : (body.message ?? exception.message);
        return {
          statusCode,
          code: body.code ?? STATUS_CODE_MAP[statusCode] ?? 'HTTP_ERROR',
          message,
        };
      }
    }

    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'INTERNAL_ERROR',
      message: 'An unexpected internal error occurred',
    };
  }
}
