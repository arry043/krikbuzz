import { z } from "zod";

export const nodeEnvSchema = z.enum(["development", "test", "production"]);
export type NodeEnv = z.infer<typeof nodeEnvSchema>;

export const logLevelSchema = z.enum(["fatal", "error", "warn", "info", "debug", "trace"]);
export type LogLevel = z.infer<typeof logLevelSchema>;

const portSchema = z.preprocess((value) => {
  if (typeof value === "number") return value;
  if (typeof value === "string" && /^\d+$/.test(value.trim())) return Number(value.trim());
  return value;
}, z.number().int().min(1).max(65535));

const optionalNonEmptyString = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().min(1).optional(),
);

const modelWithDefault = (fallback: string) =>
  z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().min(1).default(fallback),
  );

const booleanStringSchema = z.preprocess((value) => {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (normalized === "true" || normalized === "1") return true;
    if (normalized === "false" || normalized === "0" || normalized === "") return false;
  }
  return value;
}, z.boolean());

const postgresUrlSchema = z
  .string()
  .min(1)
  .refine(
    (value) => {
      try {
        const parsed = new URL(value);
        return (
          (parsed.protocol === "postgresql:" || parsed.protocol === "postgres:") &&
          Boolean(parsed.hostname)
        );
      } catch {
        return false;
      }
    },
    { message: "must be a valid postgresql:// URL" },
  );

const redisUrlSchema = z
  .string()
  .min(1)
  .refine(
    (value) => {
      try {
        const parsed = new URL(value);
        return (
          (parsed.protocol === "redis:" || parsed.protocol === "rediss:") &&
          Boolean(parsed.hostname)
        );
      } catch {
        return false;
      }
    },
    { message: "must be a valid redis:// or rediss:// URL" },
  );

const httpUrlSchema = z
  .string()
  .min(1)
  .refine(
    (value) => {
      try {
        const parsed = new URL(value);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
      } catch {
        return false;
      }
    },
    { message: "must be a valid http:// or https:// URL" },
  );

export class ConfigValidationError extends Error {
  public readonly issues: string[];

  constructor(service: string, issues: string[]) {
    super(`Invalid configuration for ${service}: ${issues.join("; ")}`);
    this.name = "ConfigValidationError";
    this.issues = issues;
  }
}

/**
 * Formats Zod issues without EVER including the offending environment value.
 */
function formatSafeIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const key = issue.path.join(".") || "env";
    if (issue.code === "invalid_type" && issue.received === "undefined") {
      return `${key} is required`;
    }
    if (issue.code === "invalid_enum_value") {
      return `${key} must be one of [${issue.options.join(", ")}]`;
    }
    return `${key}: ${issue.message}`;
  });
}

function parseWithSafeErrors<T extends z.ZodTypeAny>(
  service: string,
  schema: T,
  rawEnv: Record<string, string | undefined>,
): z.infer<T> {
  const result = schema.safeParse(rawEnv);
  if (!result.success) {
    throw new ConfigValidationError(service, formatSafeIssues(result.error));
  }
  return result.data;
}

const baseServiceSchema = z.object({
  NODE_ENV: nodeEnvSchema.default("development"),
  APP_NAME: z.string().min(1).default("Krikbuzz Live"),
  APP_PHASE: z.string().min(1).default("PHASE-00"),
  LOG_LEVEL: logLevelSchema.default("info"),
  INSTANCE_ID: z.string().min(1).default("api-a"),
});

export const apiEnvSchema = baseServiceSchema
  .extend({
    API_PORT: portSchema.default(4000),
    WEB_PORT: portSchema.default(3000),
    APP_URL: httpUrlSchema.default("http://localhost:8080"),
    APP_ORIGIN: z.string().min(1).default("http://localhost:8080,http://localhost:3000"),
    DATABASE_URL: postgresUrlSchema,
    REDIS_URL: redisUrlSchema,
    JWT_ACCESS_SECRET: optionalNonEmptyString,
    JWT_REFRESH_SECRET: optionalNonEmptyString,
    JWT_ACCESS_EXPIRES_IN: z.string().min(1).default("15m"),
    JWT_REFRESH_EXPIRES_IN: z.string().min(1).default("7d"),
    AUTH_RATE_LIMIT_MAX: z.preprocess((v) => {
      if (v === undefined || v === "") return 10;
      if (typeof v === "number") return v;
      if (typeof v === "string" && /^\d+$/.test(v.trim())) return Number(v.trim());
      return v;
    }, z.number().int().min(1).max(1000).default(10)),
    AUTH_RATE_LIMIT_WINDOW_MS: z.preprocess((v) => {
      if (v === undefined || v === "") return 60000;
      if (typeof v === "number") return v;
      if (typeof v === "string" && /^\d+$/.test(v.trim())) return Number(v.trim());
      return v;
    }, z.number().int().min(1000).max(3600000).default(60000)),
    GEMINI_API_KEY: optionalNonEmptyString,
    GEMINI_MODEL: modelWithDefault("gemini-3.5-flash-lite"),
    GROQ_API_KEY: optionalNonEmptyString,
    GROQ_MODEL: modelWithDefault("openai/gpt-oss-20b"),
    MODERATION_ALLOW_LOCAL_RULES: booleanStringSchema.default(false),
    VAPID_PUBLIC_KEY: optionalNonEmptyString,
    VAPID_PRIVATE_KEY: optionalNonEmptyString,
    VAPID_SUBJECT: z.string().min(1).default("mailto:notifications@krikbuzz.arrry.in"),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === "production") {
      if (!env.JWT_ACCESS_SECRET || env.JWT_ACCESS_SECRET.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["JWT_ACCESS_SECRET"],
          message: "must be at least 32 characters in production",
        });
      }
      if (!env.JWT_REFRESH_SECRET || env.JWT_REFRESH_SECRET.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["JWT_REFRESH_SECRET"],
          message: "must be at least 32 characters in production",
        });
      }
      if (
        env.JWT_ACCESS_SECRET &&
        env.JWT_REFRESH_SECRET &&
        env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["JWT_REFRESH_SECRET"],
          message: "must differ from JWT_ACCESS_SECRET",
        });
      }
    }
  });

export type ApiEnv = z.infer<typeof apiEnvSchema>;

export const workerEnvSchema = baseServiceSchema.extend({
  DATABASE_URL: postgresUrlSchema,
  REDIS_URL: redisUrlSchema,
  AI_PROVIDER: z.enum(["gemini", "groq"]).default("gemini"),
  AI_MODEL: modelWithDefault("gemini-3.5-flash-lite"),
  AI_TIMEOUT_MS: z.preprocess((v) => {
    if (typeof v === "number") return v;
    if (typeof v === "string" && /^\d+$/.test(v.trim())) return Number(v.trim());
    return v;
  }, z.number().int().min(500).max(60000).default(8000)),
  GEMINI_API_KEY: optionalNonEmptyString,
  GEMINI_MODEL: modelWithDefault("gemini-3.5-flash-lite"),
  GROQ_API_KEY: optionalNonEmptyString,
  GROQ_MODEL: modelWithDefault("openai/gpt-oss-20b"),
  VAPID_PUBLIC_KEY: optionalNonEmptyString,
  VAPID_PRIVATE_KEY: optionalNonEmptyString,
  VAPID_SUBJECT: z.string().min(1).default("mailto:notifications@krikbuzz.arrry.in"),
});

export type WorkerEnv = z.infer<typeof workerEnvSchema>;

export const simulatorEnvSchema = baseServiceSchema.extend({
  DATABASE_URL: postgresUrlSchema,
  SIMULATOR_ENABLED: booleanStringSchema.default(false),
  SIMULATOR_INTERVAL_MS: z.preprocess((v) => {
    if (typeof v === "number") return v;
    if (typeof v === "string" && /^\d+$/.test(v.trim())) return Number(v.trim());
    return v;
  }, z.number().int().min(500).max(60000).default(2500)),
});

export type SimulatorEnv = z.infer<typeof simulatorEnvSchema>;

export const webEnvSchema = z.object({
  NODE_ENV: nodeEnvSchema.default("development"),
  WEB_PORT: portSchema.default(3000),
  NEXT_PUBLIC_APP_URL: httpUrlSchema.default("http://localhost:8080"),
  NEXT_PUBLIC_APP_PHASE: z.string().min(1).default("PHASE-00"),
});

export type WebEnv = z.infer<typeof webEnvSchema>;

export function loadApiEnv(rawEnv: Record<string, string | undefined> = process.env): ApiEnv {
  return parseWithSafeErrors("api", apiEnvSchema, rawEnv);
}

export function loadWorkerEnv(rawEnv: Record<string, string | undefined> = process.env): WorkerEnv {
  return parseWithSafeErrors("worker", workerEnvSchema, rawEnv);
}

export function loadSimulatorEnv(
  rawEnv: Record<string, string | undefined> = process.env,
): SimulatorEnv {
  return parseWithSafeErrors("simulator", simulatorEnvSchema, rawEnv);
}

export function loadWebEnv(rawEnv: Record<string, string | undefined> = process.env): WebEnv {
  return parseWithSafeErrors("web", webEnvSchema, rawEnv);
}

export function parseAllowedOrigins(raw: string): string[] {
  return raw
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}
