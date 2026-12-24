import { Prisma } from "@prisma/client";

export class DatabaseOperationError extends Error {
  public readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "DatabaseOperationError";
    this.code = code;
  }
}

export function isPrismaKnownError(
  error: unknown,
  code?: string,
): error is Prisma.PrismaClientKnownRequestError {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
    return false;
  }
  return code ? error.code === code : true;
}

export function isUniqueConstraintError(error: unknown, fieldOrConstraint?: string): boolean {
  if (!isPrismaKnownError(error, "P2002")) {
    return false;
  }
  if (!fieldOrConstraint) {
    return true;
  }
  const target = error.meta?.target;
  if (Array.isArray(target)) {
    return target.some((item) => String(item).includes(fieldOrConstraint));
  }
  if (typeof target === "string") {
    return target.includes(fieldOrConstraint);
  }
  return false;
}

export function isTransientConflictError(error: unknown): boolean {
  if (isPrismaKnownError(error, "P2034")) {
    return true;
  }
  if (error instanceof Error) {
    const msg = error.message;
    // PostgreSQL serialization_failure (40001) or deadlock_detected (40P01)
    return msg.includes("40001") || msg.includes("40P01") || msg.includes("could not serialize");
  }
  return false;
}

export function isDatabaseUnavailableError(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientInitializationError) {
    return true;
  }
  if (isPrismaKnownError(error)) {
    return ["P1001", "P1002", "P1008", "P1017", "P2024"].includes(error.code);
  }
  return false;
}

/**
 * Produces a safe, redacted error message without SQL, connection URLs, or parameters.
 */
export function sanitizeDatabaseError(error: unknown): DatabaseOperationError {
  if (error instanceof DatabaseOperationError) {
    return error;
  }
  if (isUniqueConstraintError(error)) {
    return new DatabaseOperationError("UNIQUE_VIOLATION", "A conflicting record already exists.");
  }
  if (isDatabaseUnavailableError(error)) {
    return new DatabaseOperationError(
      "DATABASE_UNAVAILABLE",
      "Database service is temporarily unavailable.",
    );
  }
  if (isTransientConflictError(error)) {
    return new DatabaseOperationError(
      "TRANSACTION_CONFLICT",
      "Concurrent database transaction conflict.",
    );
  }
  return new DatabaseOperationError("DATABASE_ERROR", "Database operation failed.");
}
