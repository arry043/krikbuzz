import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Inject,
} from "@nestjs/common";
import type { Response } from "express";

import type { ApiErrorResponse } from "@krikbuzz/contracts";
import type { Logger } from "@krikbuzz/logger";

import { LOGGER_TOKEN } from "../../config/app-config.tokens";
import type { RequestWithId } from "../middleware/request-id.middleware";

const STATUS_CODE_MAP: Partial<Record<number, string>> = {
  [HttpStatus.BAD_REQUEST]: "INVALID_BODY",
  [HttpStatus.UNAUTHORIZED]: "AUTH_REQUIRED",
  [HttpStatus.FORBIDDEN]: "FORBIDDEN",
  [HttpStatus.NOT_FOUND]: "RESOURCE_NOT_FOUND",
  [HttpStatus.CONFLICT]: "CONFLICT",
  [HttpStatus.UNPROCESSABLE_ENTITY]: "UNPROCESSABLE_ENTITY",
  [HttpStatus.TOO_MANY_REQUESTS]: "RATE_LIMITED",
  [HttpStatus.SERVICE_UNAVAILABLE]: "SERVICE_UNAVAILABLE",
};

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  constructor(@Inject(LOGGER_TOKEN) private readonly logger: Logger) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<RequestWithId>();
    const requestId = request.requestId ?? "unknown";

    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const raw = exception.getResponse();

      // Allow endpoints like GET /api/health/ready to return their exact structured payload
      if (
        typeof raw === "object" &&
        raw !== null &&
        "status" in raw &&
        (raw as Record<string, unknown>).status === "not_ready"
      ) {
        response.status(statusCode).json(raw);
        return;
      }

      let message = exception.message;
      let code = STATUS_CODE_MAP[statusCode] ?? "HTTP_ERROR";
      let details: Record<string, unknown> | undefined;

      if (typeof raw === "object" && raw !== null) {
        const record = raw as Record<string, unknown>;
        if (typeof record.code === "string") {
          code = record.code;
        }
        if (typeof record.message === "string") {
          message = record.message;
        } else if (Array.isArray(record.message)) {
          message = "Request validation failed";
          details = { errors: record.message };
        }
      }

      const body: ApiErrorResponse = {
        statusCode,
        code,
        message,
        requestId,
        ...(details ? { details } : {}),
      };

      response.status(statusCode).json(body);
      return;
    }

    this.logger.error("Unhandled API exception", {
      requestId,
      method: request.method,
      path: request.path,
      error: exception,
    });

    const body: ApiErrorResponse = {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: "INTERNAL_ERROR",
      message: "An unexpected error occurred.",
      requestId,
    };

    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json(body);
  }
}
