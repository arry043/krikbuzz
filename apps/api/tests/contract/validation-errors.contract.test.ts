import "reflect-metadata";

import {
  Body,
  Controller,
  HttpStatus,
  Post,
  UsePipes,
  type INestApplication,
} from "@nestjs/common";
import { APP_FILTER } from "@nestjs/core";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { ERROR_CODES, SignupRequestSchema, type SignupRequest } from "@krikbuzz/contracts";
import { createLogger } from "@krikbuzz/logger";

import { AppApiException } from "../../src/common/exceptions/api.exception";
import { ApiExceptionFilter } from "../../src/common/filters/api-exception.filter";
import { requestIdMiddleware } from "../../src/common/middleware/request-id.middleware";
import { ZodValidationPipe } from "../../src/common/pipes/zod-validation.pipe";
import { LOGGER_TOKEN } from "../../src/config/app-config.tokens";

@Controller("test-validation")
class TestValidationController {
  @Post("signup-echo")
  @UsePipes(new ZodValidationPipe(SignupRequestSchema))
  signup(@Body() body: SignupRequest) {
    return { normalizedEmail: body.email, trimmedName: body.name };
  }

  @Post("blocked")
  blocked() {
    throw new AppApiException(
      HttpStatus.UNPROCESSABLE_ENTITY,
      ERROR_CODES.MESSAGE_BLOCKED,
      "Please keep the conversation respectful.",
    );
  }
}

describe("NestJS ZodValidationPipe & Standardized ApiExceptionFilter", () => {
  let app: INestApplication;

  beforeAll(async () => {
    const logger = createLogger({
      service: "api-test",
      env: "test",
      level: "fatal",
      sink: () => {},
    });

    const moduleRef = await Test.createTestingModule({
      controllers: [TestValidationController],
      providers: [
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

  it("rejects role injection and unknown properties with standardized 400 INVALID_BODY", async () => {
    const res = await request(app.getHttpServer())
      .post("/api/test-validation/signup-echo")
      .set("X-Request-Id", "req-test-400")
      .send({
        email: "fan@example.com",
        password: "valid-password-123",
        name: "Arif",
        role: "admin",
      });

    expect(res.status).toBe(400);
    expect(res.headers["x-request-id"]).toBe("req-test-400");
    expect(res.body).toMatchObject({
      statusCode: 400,
      code: "INVALID_BODY",
      requestId: "req-test-400",
    });
  });

  it("normalizes valid inputs through ZodValidationPipe without wrapping response", async () => {
    const res = await request(app.getHttpServer()).post("/api/test-validation/signup-echo").send({
      email: " Fan@Example.COM ",
      password: "valid-password-123",
      name: "  Arif  ",
    });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      normalizedEmail: "fan@example.com",
      trimmedName: "Arif",
    });
  });

  it("formats AppApiException with machine code and requestId", async () => {
    const res = await request(app.getHttpServer()).post("/api/test-validation/blocked");
    expect(res.status).toBe(422);
    expect(res.body).toMatchObject({
      statusCode: 422,
      code: "MESSAGE_BLOCKED",
      message: "Please keep the conversation respectful.",
    });
    expect(typeof (res.body as { requestId: unknown }).requestId).toBe("string");
  });
});
