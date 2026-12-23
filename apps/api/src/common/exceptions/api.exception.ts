import { HttpException, HttpStatus } from "@nestjs/common";
import type { ErrorCode } from "@krikbuzz/contracts";

export class AppApiException extends HttpException {
  public readonly code: ErrorCode;
  public readonly details?: Record<string, unknown>;

  constructor(
    statusCode: HttpStatus | number,
    code: ErrorCode,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(
      {
        statusCode,
        code,
        message,
        ...(details ? { details } : {}),
      },
      statusCode,
    );
    this.code = code;
    this.details = details;
  }
}
