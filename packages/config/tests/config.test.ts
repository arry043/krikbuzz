import { describe, expect, it } from "vitest";

import {
  ConfigValidationError,
  loadApiEnv,
  loadSimulatorEnv,
  loadWorkerEnv,
  parseAllowedOrigins,
} from "../src/index";

const VALID_DEV_ENV: Record<string, string> = {
  NODE_ENV: "development",
  API_PORT: "4000",
  WEB_PORT: "3000",
  LOG_LEVEL: "info",
  DATABASE_URL: "postgresql://krikbuzz:secret-pass@127.0.0.1:5432/krikbuzz_live?schema=public",
  REDIS_URL: "redis://127.0.0.1:6379",
};

describe("@krikbuzz/config", () => {
  it("accepts a valid development configuration without optional AI keys", () => {
    const env = loadApiEnv(VALID_DEV_ENV);
    expect(env.NODE_ENV).toBe("development");
    expect(env.API_PORT).toBe(4000);
    expect(env.WEB_PORT).toBe(3000);
    expect(env.LOG_LEVEL).toBe("info");
    expect(env.GEMINI_API_KEY).toBeUndefined();
    expect(env.GROQ_API_KEY).toBeUndefined();
    expect(env.GEMINI_MODEL).toBe("gemini-3.5-flash-lite");
    expect(env.GROQ_MODEL).toBe("openai/gpt-oss-20b");
    expect(env.MODERATION_ALLOW_LOCAL_RULES).toBe(false);
  });

  it("rejects missing required DATABASE_URL and REDIS_URL", () => {
    expect(() => loadApiEnv({ NODE_ENV: "development" })).toThrowError(ConfigValidationError);
    try {
      loadApiEnv({ NODE_ENV: "development" });
    } catch (err) {
      const msg = (err as Error).message;
      expect(msg).toContain("DATABASE_URL");
      expect(msg).toContain("REDIS_URL");
    }
  });

  it("rejects invalid API_PORT", () => {
    expect(() => loadApiEnv({ ...VALID_DEV_ENV, API_PORT: "99999" })).toThrowError(
      ConfigValidationError,
    );
    expect(() => loadApiEnv({ ...VALID_DEV_ENV, API_PORT: "not-a-port" })).toThrowError(
      ConfigValidationError,
    );
  });

  it("rejects invalid WEB_PORT", () => {
    expect(() => loadApiEnv({ ...VALID_DEV_ENV, WEB_PORT: "0" })).toThrowError(
      ConfigValidationError,
    );
  });

  it("rejects invalid DATABASE_URL without leaking secret values", () => {
    const secretVal = "SUPER_SECRET_PASSWORD_12345";
    try {
      loadApiEnv({ ...VALID_DEV_ENV, DATABASE_URL: `http://user:${secretVal}@localhost:5432/db` });
      expect.unreachable("Should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(ConfigValidationError);
      expect((err as Error).message).toContain("DATABASE_URL");
      expect((err as Error).message).not.toContain(secretVal);
    }
  });

  it("rejects invalid REDIS_URL without leaking credentials", () => {
    const secretVal = "REDIS_SECRET_XYZ_987";
    try {
      loadApiEnv({ ...VALID_DEV_ENV, REDIS_URL: `https://default:${secretVal}@localhost:6379` });
      expect.unreachable("Should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(ConfigValidationError);
      expect((err as Error).message).toContain("REDIS_URL");
      expect((err as Error).message).not.toContain(secretVal);
    }
  });

  it("rejects invalid LOG_LEVEL", () => {
    expect(() => loadApiEnv({ ...VALID_DEV_ENV, LOG_LEVEL: "loud" })).toThrowError(
      ConfigValidationError,
    );
  });

  it("enforces distinct 32+ char JWT secrets in production mode", () => {
    expect(() =>
      loadApiEnv({
        ...VALID_DEV_ENV,
        NODE_ENV: "production",
        JWT_ACCESS_SECRET: "short",
        JWT_REFRESH_SECRET: "short",
      }),
    ).toThrowError(ConfigValidationError);

    const same = "a".repeat(40);
    expect(() =>
      loadApiEnv({
        ...VALID_DEV_ENV,
        NODE_ENV: "production",
        JWT_ACCESS_SECRET: same,
        JWT_REFRESH_SECRET: same,
      }),
    ).toThrowError(ConfigValidationError);

    const prod = loadApiEnv({
      ...VALID_DEV_ENV,
      NODE_ENV: "production",
      JWT_ACCESS_SECRET: "a".repeat(40),
      JWT_REFRESH_SECRET: "b".repeat(40),
    });
    expect(prod.NODE_ENV).toBe("production");
  });

  it("parses worker and simulator configs with defaults", () => {
    const worker = loadWorkerEnv(VALID_DEV_ENV);
    expect(worker.AI_PROVIDER).toBe("gemini");
    expect(worker.AI_MODEL).toBe("gemini-3.5-flash-lite");
    expect(worker.GEMINI_MODEL).toBe("gemini-3.5-flash-lite");
    expect(worker.GROQ_MODEL).toBe("openai/gpt-oss-20b");
    expect(worker.AI_TIMEOUT_MS).toBe(8000);
    expect(
      loadApiEnv({ ...VALID_DEV_ENV, MODERATION_ALLOW_LOCAL_RULES: "true" })
        .MODERATION_ALLOW_LOCAL_RULES,
    ).toBe(true);

    const sim = loadSimulatorEnv({
      ...VALID_DEV_ENV,
      SIMULATOR_ENABLED: "false",
      SIMULATOR_INTERVAL_MS: "2500",
    });
    expect(sim.SIMULATOR_ENABLED).toBe(false);
    expect(sim.SIMULATOR_INTERVAL_MS).toBe(2500);
  });

  it("splits and trims comma-separated origins", () => {
    expect(parseAllowedOrigins("http://localhost:8080, http://localhost:3000 ,")).toEqual([
      "http://localhost:8080",
      "http://localhost:3000",
    ]);
  });
});
