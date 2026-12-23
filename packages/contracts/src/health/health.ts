import { z } from "zod";

/**
 * Exact contract for GET /api/health (API_CONTRACT.md Section 2).
 * Must return {"status":"ok"} with no additional keys or envelope.
 */
export const HealthResponseSchema = z
  .object({
    status: z.literal("ok"),
  })
  .strict();
export type HealthResponse = z.infer<typeof HealthResponseSchema>;

export const DependencyStatusSchema = z.enum(["ok", "unavailable", "skipped"]);
export type DependencyStatus = z.infer<typeof DependencyStatusSchema>;

export const ReadinessResponseSchema = z
  .object({
    status: z.literal("ready"),
  })
  .strict();
export type ReadinessResponse = z.infer<typeof ReadinessResponseSchema>;

export const ReadinessErrorResponseSchema = z
  .object({
    status: z.literal("not_ready"),
    checks: z.object({
      postgres: DependencyStatusSchema,
      redis: DependencyStatusSchema,
    }),
  })
  .strict();
export type ReadinessErrorResponse = z.infer<typeof ReadinessErrorResponseSchema>;

// Backwards-compatible aliases from PHASE-00
export const healthResponseSchema = HealthResponseSchema;
export const dependencyStatusSchema = DependencyStatusSchema;
export const readinessResponseSchema = ReadinessResponseSchema;
export const readinessErrorResponseSchema = ReadinessErrorResponseSchema;
export const apiErrorResponseSchema = z.object({
  statusCode: z.number().int().min(400).max(599),
  code: z.string().min(1),
  message: z.string().min(1),
  requestId: z.string().min(1),
  details: z.record(z.unknown()).optional(),
});
