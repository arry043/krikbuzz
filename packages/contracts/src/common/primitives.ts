import { z } from "zod";

export const MatchIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9][a-z0-9_-]*$/, "Invalid matchId format");
export type MatchId = z.infer<typeof MatchIdSchema>;

export const UuidSchema = z.string().uuid();
export type Uuid = z.infer<typeof UuidSchema>;

export const UserIdSchema = UuidSchema;
export const PredictionIdSchema = UuidSchema;
export const MessageIdSchema = UuidSchema;
export const SubscriptionIdSchema = UuidSchema;
export const ReportIdSchema = UuidSchema;
export const RequestIdSchema = z.string().min(1).max(128);
export const EventIdSchema = z.string().min(1).max(128);

export const PlayerNameSchema = z.string().trim().min(1).max(80);
export const TeamNameSchema = z.string().trim().min(1).max(80);
export const TeamShortCodeSchema = z.string().trim().min(2).max(8);

/**
 * Positive safe integer representing public per-match cycle number (1, 2, 3...).
 * Never expose internal database cycle UUIDs over the wire.
 */
export const CycleIdSchema = z
  .number()
  .int()
  .min(1)
  .max(Number.MAX_SAFE_INTEGER)
  .refine((v) => Number.isSafeInteger(v), "cycleId must be a safe integer");
export type CycleId = z.infer<typeof CycleIdSchema>;

/**
 * Nonnegative safe integer cursor for `since=<seq>` queries.
 */
export const CursorSeqSchema = z
  .number()
  .int()
  .min(0)
  .max(Number.MAX_SAFE_INTEGER)
  .refine((v) => Number.isSafeInteger(v), "Cursor must be a safe nonnegative integer");
export type CursorSeq = z.infer<typeof CursorSeqSchema>;

/**
 * Positive safe integer sequence assigned to each committed ball (starts at 1).
 */
export const BallSeqSchema = z
  .number()
  .int()
  .min(1)
  .max(Number.MAX_SAFE_INTEGER)
  .refine((v) => Number.isSafeInteger(v), "seq must be a safe positive integer");
export type BallSeq = z.infer<typeof BallSeqSchema>;

export const NonNegativeIntSchema = z
  .number()
  .int()
  .min(0)
  .max(Number.MAX_SAFE_INTEGER)
  .refine((v) => Number.isSafeInteger(v), "Must be a safe nonnegative integer");

export const PositiveIntSchema = z
  .number()
  .int()
  .min(1)
  .max(Number.MAX_SAFE_INTEGER)
  .refine((v) => Number.isSafeInteger(v), "Must be a safe positive integer");

export const InningsNoSchema = z.union([z.literal(1), z.literal(2)]);
export type InningsNo = z.infer<typeof InningsNoSchema>;

export const OverNoSchema = z.number().int().min(1).max(20);
export type OverNo = z.infer<typeof OverNoSchema>;

export const LegalBallInOverSchema = z.number().int().min(0).max(6);
export type LegalBallInOver = z.infer<typeof LegalBallInOverSchema>;

export const InningsLegalBallsSchema = z.number().int().min(0).max(120);
export type InningsLegalBalls = z.infer<typeof InningsLegalBallsSchema>;

export const DeliveryInOverSchema = z.number().int().min(1).max(100);
export type DeliveryInOver = z.infer<typeof DeliveryInOverSchema>;

/**
 * Strict T20 cricket overs string: "0.0" through "19.5" or "20.0".
 * Rejects decimal ambiguities such as "1.6", "20.1", "21.0", "-1.2", "01.2", or "abc".
 */
export const OversStringSchema = z
  .string()
  .regex(/^(?:(?:[0-9]|1[0-9])\.[0-5]|20\.0)$/, "Invalid cricket overs notation");
export type OversString = z.infer<typeof OversStringSchema>;

export const IsoTimestampSchema = z
  .string()
  .datetime({ offset: true })
  .refine((val) => !Number.isNaN(Date.parse(val)), "Invalid ISO UTC timestamp");
export type IsoTimestamp = z.infer<typeof IsoTimestampSchema>;

/**
 * Email normalized by trimming and lowercasing.
 */
export const EmailSchema = z
  .string()
  .transform((val) => val.trim().toLowerCase())
  .pipe(z.string().email().max(254));

/**
 * Display name: trimmed, 1–50 characters. Rejects whitespace-only strings.
 */
export const DisplayNameSchema = z
  .string()
  .transform((val) => val.trim())
  .pipe(z.string().min(1).max(50));

/**
 * Password: 8–128 characters, NEVER trimmed.
 */
export const PasswordSchema = z.string().min(8).max(128);

export const UserRoleSchema = z.enum(["fan", "admin"]);
export type UserRole = z.infer<typeof UserRoleSchema>;

/**
 * Prediction buckets on the wire use ASCII hyphens exclusively ("0-5", "6-10", "11+").
 */
export const PredictionBucketSchema = z.enum(["0-5", "6-10", "11+"]);
export type PredictionBucket = z.infer<typeof PredictionBucketSchema>;

export const NullableRateSchema = z.number().finite().nonnegative().nullable();
export type NullableRate = z.infer<typeof NullableRateSchema>;

export const PaginationCursorSchema = z.string().min(1).max(256);
export const PaginationLimitSchema = z.number().int().min(1).max(100).default(30);

export const PaginationQuerySchema = z
  .object({
    cursor: PaginationCursorSchema.optional(),
    limit: z
      .preprocess((v) => {
        if (v === undefined || v === "") return undefined;
        if (typeof v === "string" && /^\d+$/.test(v)) return Number(v);
        return v;
      }, PaginationLimitSchema)
      .optional(),
  })
  .strict();

/**
 * Parses `since` query parameter strictly according to API_CONTRACT.md Section 3:
 * - Omitted (`undefined`) -> 0
 * - Rejects empty strings, arrays, negative numbers, decimals, leading/trailing garbage, or unsafe ints.
 */
export function parseCursorQueryParam(
  raw: unknown,
): { ok: true; value: CursorSeq } | { ok: false; error: string } {
  if (raw === undefined) {
    return { ok: true, value: 0 };
  }
  if (typeof raw !== "string" || !/^(?:0|[1-9]\d*)$/.test(raw)) {
    return { ok: false, error: "since must be a nonnegative decimal integer" };
  }
  const num = Number(raw);
  if (!Number.isSafeInteger(num) || num < 0) {
    return { ok: false, error: "since exceeds JavaScript safe integer range" };
  }
  return { ok: true, value: num };
}

export function formatOversFromLegalBalls(legalBalls: number): OversString {
  if (!Number.isInteger(legalBalls) || legalBalls < 0 || legalBalls > 120) {
    throw new RangeError(`legalBalls out of T20 range (0..120): ${legalBalls}`);
  }
  const completedOvers = Math.floor(legalBalls / 6);
  const ballInOver = legalBalls % 6;
  return `${completedOvers}.${ballInOver}` as OversString;
}
