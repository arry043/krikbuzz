/**
 * Safely converts a PostgreSQL BIGINT (Prisma BigInt) to a JSON-safe JS integer.
 * Throws if the value exceeds Number.MAX_SAFE_INTEGER or is negative.
 */
export function toSafeNumber(value: bigint | number, fieldName = "seq"): number {
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new RangeError(`${fieldName} is outside the safe nonnegative integer range.`);
    }
    return value;
  }

  if (value < 0n || value > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new RangeError(`${fieldName} exceeds JavaScript safe integer range.`);
  }

  return Number(value);
}

export function toOptionalSafeNumber(
  value: bigint | number | null | undefined,
  fieldName = "seq",
): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  return toSafeNumber(value, fieldName);
}
