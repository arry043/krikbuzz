import "reflect-metadata";

import type { INestApplication } from "@nestjs/common";
import { APP_FILTER } from "@nestjs/core";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createLogger } from "@krikbuzz/logger";

import { ApiExceptionFilter } from "../../src/common/filters/api-exception.filter";
import { requestIdMiddleware } from "../../src/common/middleware/request-id.middleware";
import { DEPENDENCY_PROBE_TOKEN, LOGGER_TOKEN } from "../../src/config/app-config.tokens";
import type {
  DependencyProbe,
  ReadinessChecks,
} from "../../src/modules/health/dependency-probe.service";
import { HealthController } from "../../src/modules/health/health.controller";

describe("GET /api/health & /api/health/ready contract", () => {
  let app: INestApplication;
  let nextChecks: ReadinessChecks = { postgres: "ok", redis: "ok" };

  const fakeProbe: DependencyProbe = {
    async check() {
      return nextChecks;
    },
  };

  beforeAll(async () => {
    const logger = createLogger({
      service: "api-test",
      env: "test",
      level: "fatal",
      sink: () => {},
    });

    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        { provide: DEPENDENCY_PROBE_TOKEN, useValue: fakeProbe },
        { provide: LOGGER_TOKEN, useValue: logger },
        { provide: APP_FILTER, useClass: ApiExceptionFilter },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix("api");
    app.use(requestIdMiddleware);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns HTTP 200 and EXACT {"status":"ok"} with JSON Content-Type and no wrapper', async () => {
    const res = await request(app.getHttpServer()).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/application\/json/i);
    expect(res.headers["x-request-id"]).toBeTruthy();
    expect(res.text).toBe('{"status":"ok"}');
    expect(res.body).toEqual({ status: "ok" });
    expect(Object.keys(res.body as object)).toEqual(["status"]);
  });

  it("returns HTTP 404 with standardized error envelope on unknown routes", async () => {
    const res = await request(app.getHttpServer()).get("/api/does-not-exist");
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({
      statusCode: 404,
      code: "RESOURCE_NOT_FOUND",
    });
    expect(typeof (res.body as { requestId: unknown }).requestId).toBe("string");
  });

  it('returns HTTP 200 {"status":"ready"} when dependencies are healthy', async () => {
    nextChecks = { postgres: "ok", redis: "ok" };
    const res = await request(app.getHttpServer()).get("/api/health/ready");
    expect(res.status).toBe(200);
    expect(res.text).toBe('{"status":"ready"}');
  });

  it("returns HTTP 503 when PostgreSQL is unavailable while liveness remains 200", async () => {
    nextChecks = { postgres: "unavailable", redis: "ok" };
    const readyRes = await request(app.getHttpServer()).get("/api/health/ready");
    expect(readyRes.status).toBe(503);
    expect(readyRes.body).toEqual({
      status: "not_ready",
      checks: { postgres: "unavailable", redis: "ok" },
    });

    const liveRes = await request(app.getHttpServer()).get("/api/health");
    expect(liveRes.status).toBe(200);
    expect(liveRes.text).toBe('{"status":"ok"}');
  });

  it("returns HTTP 503 when Redis is unavailable while liveness remains 200", async () => {
    nextChecks = { postgres: "ok", redis: "unavailable" };
    const readyRes = await request(app.getHttpServer()).get("/api/health/ready");
    expect(readyRes.status).toBe(503);
    expect(readyRes.body).toEqual({
      status: "not_ready",
      checks: { postgres: "ok", redis: "unavailable" },
    });

    const liveRes = await request(app.getHttpServer()).get("/api/health");
    expect(liveRes.status).toBe(200);
    expect(liveRes.text).toBe('{"status":"ok"}');
  });
});
