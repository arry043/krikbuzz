import crypto from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import type { Server } from "node:http";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { consumeAndRotateSession, createPrismaClient } from "@krikbuzz/database";

import { DatabaseService } from "../../database/database.service";
import { SessionService } from "../services/session.service";
import { TokenService } from "../services/token.service";
import { createAuthTestApp, TEST_DATABASE_URL } from "./test-app.helper";

describe("Concurrent Refresh Session Rotation & Reuse Policy", () => {
  let app: INestApplication;
  let server: Server;
  let db: DatabaseService;
  let sessionService: SessionService;
  let tokenService: TokenService;
  const createdUserIds: string[] = [];
  const runId = crypto.randomBytes(4).toString("hex");

  beforeAll(async () => {
    const setup = await createAuthTestApp({
      AUTH_RATE_LIMIT_MAX: 100,
    });
    app = setup.app;
    server = setup.server;
    db = app.get(DatabaseService);
    sessionService = app.get(SessionService);
    tokenService = app.get(TokenService);
  });

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await db.prisma.session.deleteMany({ where: { user_id: { in: createdUserIds } } });
      await db.prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await app.close();
  });

  it("serializes concurrent refresh rotation across two separate database connections", async () => {
    const email = `session-race-${runId}@krikbuzz.test`;
    const signup = await request(server).post("/api/auth/signup").send({
      email,
      password: "ValidPassword!123",
      name: "Concurrent Fan",
    });
    expect(signup.status).toBe(201);
    createdUserIds.push(signup.body.user.id);

    const issued = await sessionService.createNewSession(signup.body.user.id);
    const tokenHash = tokenService.hashRefreshToken(issued.refreshToken);

    const connA = createPrismaClient({ connectionString: TEST_DATABASE_URL });
    const connB = createPrismaClient({ connectionString: TEST_DATABASE_URL });
    await Promise.all([connA.$connect(), connB.$connect()]);

    try {
      const hashA = tokenService.hashRefreshToken(tokenService.generateOpaqueRefreshToken());
      const hashB = tokenService.hashRefreshToken(tokenService.generateOpaqueRefreshToken());
      const expiresAt = new Date(Date.now() + 3600_000);

      const [resA, resB] = await Promise.all([
        consumeAndRotateSession(connA, {
          tokenHash,
          newTokenHash: hashA,
          newExpiresAt: expiresAt,
        }),
        consumeAndRotateSession(connB, {
          tokenHash,
          newTokenHash: hashB,
          newExpiresAt: expiresAt,
        }),
      ]);

      const statuses = [resA.status, resB.status].sort();
      expect(statuses).toEqual(["reused", "rotated"]);

      // Both the consumed token and any successor in the family are now revoked
      const activeFamilySessions = await db.prisma.session.count({
        where: { family: issued.family, revoked_at: null },
      });
      expect(activeFamilySessions).toBe(0);
    } finally {
      await Promise.all([connA.$disconnect(), connB.$disconnect()]);
    }
  });
});
