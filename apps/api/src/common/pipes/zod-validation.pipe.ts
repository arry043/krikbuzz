import { ArgumentMetadata, HttpStatus, Injectable, PipeTransform } from "@nestjs/common";

import { ERROR_CODES, type ErrorCode } from "@krikbuzz/contracts";

import { AppApiException } from "../exceptions/api.exception";

export interface ZodLikeIssue {
  path: Array<string | number>;
  message: string;
}

export interface ZodLikeSchema<T = unknown> {
  safeParse(
    input: unknown,
  ): { success: true; data: T } | { success: false; error: { issues: ZodLikeIssue[] } };
}

@Injectable()
export class ZodValidationPipe<T = unknown> implements PipeTransform<unknown, T> {
  constructor(
    private readonly schema: ZodLikeSchema<T>,
    private readonly errorCodeOverride?: ErrorCode,
  ) {}

  transform(value: unknown, metadata: ArgumentMetadata): T {
    const result = this.schema.safeParse(value);
    if (result.success) {
      return result.data;
    }

    const code =
      this.errorCodeOverride ??
      (metadata.type === "query" ? ERROR_CODES.INVALID_QUERY : ERROR_CODES.INVALID_BODY);

    const fieldErrors = result.error.issues.map((issue) => ({
      path: issue.path.join(".") || "root",
      message: issue.message,
    }));

    throw new AppApiException(HttpStatus.BAD_REQUEST, code, "Request validation failed.", {
      errors: fieldErrors,
    });
  }
}
