import { HttpException } from '@nestjs/common';

/** HTTP error carrying a stable machine-readable `code` for the API error envelope. */
export class AppException extends HttpException {
  constructor(status: number, code: string, message: string) {
    super({ code, message }, status);
  }
}
