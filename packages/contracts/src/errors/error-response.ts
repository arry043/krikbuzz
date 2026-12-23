import { z } from "zod";
import { ERROR_CODES } from "./error-codes";

const ALL_ERROR_CODES = Object.values(ERROR_CODES) as [string, ...string[]];

export const ErrorCodeSchema = z.enum(ALL_ERROR_CODES);

export const ApiErrorDetailsSchema = z.record(z.unknown());

/**
 * Standardized error shape defined in API_CONTRACT.md Section 8.
 */
export const ApiErrorResponseSchema = z
  .object({
    statusCode: z.number().int().min(400).max(599),
    code: z.string().min(1),
    message: z.string().min(1),
    requestId: z.string().min(1),
    details: ApiErrorDetailsSchema.optional(),
  })
  .strict();

export type ApiErrorResponse = z.infer<typeof ApiErrorResponseSchema>;
