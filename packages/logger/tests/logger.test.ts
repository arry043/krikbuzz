import { describe, expect, it } from "vitest";

import { createLogger, redactString, redactValue } from "../src/index";

describe("@krikbuzz/logger", () => {
  it("redacts sensitive keys including password, authorization, token, apiKey, and cookie", () => {
    const input = {
      password: "my-secret-password",
      authorization: "Bearer eyJhbGciOiJIUzI1NiJ9.payload12345.sig12345",
      refreshToken: "rt-12345",
      apiKey: "gem-secret-key",
      vapidPrivateKey: "priv-key",
      cookie: "session=abc",
      safeField: "visible-value",
    };

    const redacted = redactValue(input) as Record<string, unknown>;
    expect(redacted.password).toBe("[REDACTED]");
    expect(redacted.authorization).toBe("[REDACTED]");
    expect(redacted.refreshToken).toBe("[REDACTED]");
    expect(redacted.apiKey).toBe("[REDACTED]");
    expect(redacted.vapidPrivateKey).toBe("[REDACTED]");
    expect(redacted.cookie).toBe("[REDACTED]");
    expect(redacted.safeField).toBe("visible-value");
  });

  it("redacts database and redis URL credentials in free text", () => {
    const dbMsg = "Connecting to postgresql://krikbuzz:topsecret@127.0.0.1:5432/krikbuzz_live";
    const redisMsg = "Connecting to redis://default:redissecret@redis:6379";

    expect(redactString(dbMsg)).not.toContain("topsecret");
    expect(redactString(dbMsg)).toContain("[REDACTED]");
    expect(redactString(redisMsg)).not.toContain("redissecret");
    expect(redactString(redisMsg)).toContain("[REDACTED]");
  });

  it("emits structured JSON in production with redaction applied", () => {
    const lines: string[] = [];
    const logger = createLogger({
      service: "api",
      instanceId: "api-a",
      env: "production",
      level: "info",
      sink: (line) => lines.push(line),
    });

    logger.info("request handled", {
      requestId: "req-1",
      password: "never-show-this",
      databaseUrl: "postgresql://user:dbsecret@postgres:5432/app",
    });

    expect(lines).toHaveLength(1);
    const parsed = JSON.parse(lines[0] ?? "{}") as Record<string, unknown>;
    expect(parsed.service).toBe("api");
    expect(parsed.instanceId).toBe("api-a");
    expect(parsed.level).toBe("info");
    expect(parsed.message).toBe("request handled");
    const ctx = parsed.context as Record<string, unknown>;
    expect(ctx.requestId).toBe("req-1");
    expect(ctx.password).toBe("[REDACTED]");
    expect(ctx.databaseUrl).toBe("[REDACTED]");
  });

  it("filters messages below configured log level", () => {
    const lines: string[] = [];
    const logger = createLogger({
      service: "worker",
      env: "development",
      level: "warn",
      sink: (line) => lines.push(line),
    });

    logger.debug("debug ignored");
    logger.info("info ignored");
    logger.warn("warn kept");
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain("warn kept");
  });
});
