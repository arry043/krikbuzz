import { z } from "zod";

/**
 * Exact contract for GET /api/health
 * Must match {"status":"ok"} with no additional fields or wrapper.
 */
export const healthResponseSchema = z
  .object({
    status: z.literal("ok"),
  })
  .strict();

export type HealthResponse = z.infer<typeof healthResponseSchema>;

/**
 * Operational readiness response for GET /api/health/ready
 */
export const readinessResponseSchema = z
  .object({
    status: z.literal("ready"),
  })
  .strict();

export type ReadinessResponse = z.infer<typeof readinessResponseSchema>;

export const dependencyStatusSchema = z.enum(["ok", "unavailable", "skipped"]);
export type DependencyStatus = z.infer<typeof dependencyStatusSchema>;

export const readinessErrorResponseSchema = z
  .object({
    status: z.literal("not_ready"),
    checks: z.object({
      postgres: dependencyStatusSchema,
      redis: dependencyStatusSchema,
    }),
  })
  .strict();

export type ReadinessErrorResponse = z.infer<typeof readinessErrorResponseSchema>;

/**
 * Standardized error shape defined in API_CONTRACT.md Section 8
 */
export const apiErrorResponseSchema = z.object({
  statusCode: z.number().int().min(400).max(599),
  code: z.string().min(1),
  message: z.string().min(1),
  requestId: z.string().min(1),
  details: z.record(z.unknown()).optional(),
});

export type ApiErrorResponse = z.infer<typeof apiErrorResponseSchema>;

export const APP_CONSTANTS = {
  APP_NAME: "Krikbuzz Live",
  TAGLINE: "Every Ball. Every Moment. Live.",
  CURRENT_PHASE: "PHASE-00",
  DEFAULT_REQUEST_ID_HEADER: "x-request-id",
  HEALTH_PATH: "/api/health",
  READINESS_PATH: "/api/health/ready",
  WS_PATH: "/ws",
} as const;
