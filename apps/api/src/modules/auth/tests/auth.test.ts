import crypto from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import jwt from "jsonwebtoken";
import type { Server } from "node:http";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { DatabaseService } from "../../database/database.service";
import { createAuthTestApp } from "./test-app.helper";

describe("Authentication API (AUTH-001 to AUTH-025)", () => {
  let app: INestApplication;
  let server: Server;
  let db: DatabaseService;
  const createdUserIds: string[] = [];
  const runId = crypto.randomBytes(4).toString("hex");

  beforeAll(async () => {
    const setup = await createAuthTestApp({
      AUTH_RATE_LIMIT_MAX: 100,
    });
    app = setup.app;
    server = setup.server;
    db = app.get(DatabaseService);
  });

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await db.prisma.session.deleteMany({ where: { user_id: { in: createdUserIds } } });
      await db.prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await app.close();
  });

  it("AUTH-001 & AUTH-024: fresh signup returns 201 session, Argon2id hash, and HttpOnly SameSite=Lax cookie", async () => {
    const email = `auth001-${runId}@krikbuzz.test`;
    const res = await request(server).post("/api/auth/signup").send({
      email,
      password: "ValidPassword!123",
      name: "Arif Khan",
    });

    expect(res.status).toBe(201);
    expect(typeof res.body.token).toBe("string");
    expect(res.body.user).toMatchObject({
      email,
      name: "Arif Khan",
      role: "fan",
      avatar: null,
    });
    expect(res.body.user.password_hash).toBeUndefined();
    createdUserIds.push(res.body.user.id);

    const setCookie = res.headers["set-cookie"] as string[] | undefined;
    expect(setCookie).toBeDefined();
    const refreshCookie = setCookie!.find((c) => c.startsWith("kb_refresh_token="));
    expect(refreshCookie).toBeDefined();
    expect(refreshCookie).toContain("HttpOnly");
    expect(refreshCookie).toContain("SameSite=Lax");
    expect(refreshCookie).toContain("Path=/api/auth");

    const dbUser = await db.prisma.user.findUnique({ where: { id: res.body.user.id } });
    expect(dbUser?.password_hash.startsWith("$argon2id$")).toBe(true);
  });

  it("AUTH-002 & AUTH-003: normalizes email case and trims whitespace", async () => {
    const res = await request(server)
      .post("/api/auth/signup")
      .send({
        email: `  MiXeD-${runId}@KrikBuzz.Test  `,
        password: "ValidPassword!123",
        name: "  Trimmed Name  ",
      });

    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe(`mixed-${runId}@krikbuzz.test`);
    expect(res.body.user.name).toBe("Trimmed Name");
    createdUserIds.push(res.body.user.id);
  });

  it("AUTH-004: repeat signup with same normalized email returns 409 EMAIL_TAKEN", async () => {
    const email = `auth004-${runId}@krikbuzz.test`;
    const first = await request(server).post("/api/auth/signup").send({
      email,
      password: "ValidPassword!123",
      name: "First User",
    });
    expect(first.status).toBe(201);
    createdUserIds.push(first.body.user.id);

    const second = await request(server).post("/api/auth/signup").send({
      email: email.toUpperCase(),
      password: "AnotherPassword!123",
      name: "Second User",
    });
    expect(second.status).toBe(409);
    expect(second.body.code).toBe("EMAIL_TAKEN");
  });

  it("AUTH-005: simultaneous duplicate signups produce exactly one 201 and one 409", async () => {
    const email = `auth005-${runId}@krikbuzz.test`;
    const [r1, r2] = await Promise.all([
      request(server).post("/api/auth/signup").send({
        email,
        password: "ValidPassword!123",
        name: "Race A",
      }),
      request(server).post("/api/auth/signup").send({
        email,
        password: "ValidPassword!123",
        name: "Race B",
      }),
    ]);

    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const winner = r1.status === 201 ? r1 : r2;
    createdUserIds.push(winner.body.user.id);

    const count = await db.prisma.user.count({ where: { email } });
    expect(count).toBe(1);
  });

  it("AUTH-006 to AUTH-013: validates email, display name boundaries (1..50), and password boundaries (8..128)", async () => {
    const badEmail = await request(server).post("/api/auth/signup").send({
      email: "not-an-email",
      password: "ValidPassword!123",
      name: "Fan",
    });
    expect(badEmail.status).toBe(400);

    const blankName = await request(server)
      .post("/api/auth/signup")
      .send({
        email: `blank-${runId}@krikbuzz.test`,
        password: "ValidPassword!123",
        name: "   ",
      });
    expect(blankName.status).toBe(400);

    const name50 = await request(server)
      .post("/api/auth/signup")
      .send({
        email: `name50-${runId}@krikbuzz.test`,
        password: "ValidPassword!123",
        name: "A".repeat(50),
      });
    expect(name50.status).toBe(201);
    createdUserIds.push(name50.body.user.id);

    const name51 = await request(server)
      .post("/api/auth/signup")
      .send({
        email: `name51-${runId}@krikbuzz.test`,
        password: "ValidPassword!123",
        name: "A".repeat(51),
      });
    expect(name51.status).toBe(400);

    const pw7 = await request(server)
      .post("/api/auth/signup")
      .send({
        email: `pw7-${runId}@krikbuzz.test`,
        password: "1234567",
        name: "Fan",
      });
    expect(pw7.status).toBe(400);

    const pw8 = await request(server)
      .post("/api/auth/signup")
      .send({
        email: `pw8-${runId}@krikbuzz.test`,
        password: "12345678",
        name: "Fan",
      });
    expect(pw8.status).toBe(201);
    createdUserIds.push(pw8.body.user.id);

    const pw128 = await request(server)
      .post("/api/auth/signup")
      .send({
        email: `pw128-${runId}@krikbuzz.test`,
        password: "x".repeat(128),
        name: "Fan",
      });
    expect(pw128.status).toBe(201);
    createdUserIds.push(pw128.body.user.id);

    const pw129 = await request(server)
      .post("/api/auth/signup")
      .send({
        email: `pw129-${runId}@krikbuzz.test`,
        password: "x".repeat(129),
        name: "Fan",
      });
    expect(pw129.status).toBe(400);
  });

  it("AUTH-014 to AUTH-017: preserves password whitespace and returns generic 401 INVALID_CREDENTIALS", async () => {
    const email = `auth014-${runId}@krikbuzz.test`;
    const passwordWithSpace = "SecretPass123 ";
    const signup = await request(server).post("/api/auth/signup").send({
      email,
      password: passwordWithSpace,
      name: "Space Fan",
    });
    expect(signup.status).toBe(201);
    createdUserIds.push(signup.body.user.id);

    const trimmedLogin = await request(server).post("/api/auth/login").send({
      email,
      password: passwordWithSpace.trim(),
    });
    expect(trimmedLogin.status).toBe(401);
    expect(trimmedLogin.body.code).toBe("INVALID_CREDENTIALS");

    const okLogin = await request(server).post("/api/auth/login").send({
      email,
      password: passwordWithSpace,
    });
    expect(okLogin.status).toBe(200);
    expect(typeof okLogin.body.token).toBe("string");

    const unknownLogin = await request(server)
      .post("/api/auth/login")
      .send({
        email: `unknown-${runId}@krikbuzz.test`,
        password: "any-password",
      });
    expect(unknownLogin.status).toBe(401);
    expect(unknownLogin.body.code).toBe("INVALID_CREDENTIALS");
  });

  it("AUTH-018: rejects expired access token with 401 INVALID_TOKEN", async () => {
    const expiredToken = jwt.sign(
      { sub: crypto.randomUUID(), role: "fan", sid: crypto.randomUUID() },
      "test_access_secret_at_least_32_characters_long_01",
      {
        algorithm: "HS256",
        issuer: "krikbuzz-live",
        audience: "krikbuzz-api",
        expiresIn: -10,
      },
    );

    const res = await request(server)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${expiredToken}`);
    expect(res.status).toBe(401);
    expect(res.body.code).toBe("INVALID_TOKEN");
  });

  it("AUTH-019 to AUTH-023: refresh rotation, reuse family revocation, logout, and foreign origin denial", async () => {
    const email = `auth019-${runId}@krikbuzz.test`;
    const agent = request.agent(server);

    const signup = await agent.post("/api/auth/signup").send({
      email,
      password: "ValidPassword!123",
      name: "Refresh Fan",
    });
    expect(signup.status).toBe(201);
    createdUserIds.push(signup.body.user.id);

    const firstCookie = (signup.headers["set-cookie"] as unknown as string[]).find((c) =>
      c.startsWith("kb_refresh_token="),
    )!;

    // AUTH-023: Foreign origin denied
    const foreign = await agent.post("/api/auth/refresh").set("Origin", "https://evil.example.com");
    expect(foreign.status).toBe(403);

    // AUTH-019: Valid refresh rotates token and cookie
    const refreshed = await agent.post("/api/auth/refresh").set("Origin", "http://localhost:8080");
    expect(refreshed.status).toBe(200);
    expect(typeof refreshed.body.token).toBe("string");

    // AUTH-020: Reusing old refresh token returns 401 and revokes entire family
    const reuse = await request(server)
      .post("/api/auth/refresh")
      .set("Cookie", firstCookie)
      .set("Origin", "http://localhost:8080");
    expect(reuse.status).toBe(401);

    // Subsequent refresh with the newer cookie in the same revoked family must also fail
    const afterRevoke = await agent
      .post("/api/auth/refresh")
      .set("Origin", "http://localhost:8080");
    expect(afterRevoke.status).toBe(401);

    // Fresh login, then AUTH-021 logout + AUTH-022 refresh after logout
    const relogin = await agent.post("/api/auth/login").send({
      email,
      password: "ValidPassword!123",
    });
    expect(relogin.status).toBe(200);

    const logout = await agent.post("/api/auth/logout").set("Origin", "http://localhost:8080");
    expect(logout.status).toBe(204);

    const afterLogout = await agent
      .post("/api/auth/refresh")
      .set("Origin", "http://localhost:8080");
    expect(afterLogout.status).toBe(401);
  });

  it("supports GET /api/auth/me and PATCH /api/auth/profile with safe avatar validation", async () => {
    const email = `profile-${runId}@krikbuzz.test`;
    const signup = await request(server).post("/api/auth/signup").send({
      email,
      password: "ValidPassword!123",
      name: "Profile Fan",
    });
    expect(signup.status).toBe(201);
    createdUserIds.push(signup.body.user.id);
    const token = signup.body.token as string;

    const me = await request(server).get("/api/auth/me").set("Authorization", `Bearer ${token}`);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe(email);
    const notifications = await request(server)
      .get("/api/notifications/status")
      .set("Authorization", `Bearer ${token}`);
    expect(notifications.status).toBe(200);
    expect(notifications.headers["cache-control"]).toContain("no-store");
    const denied = await request(server).get("/api/notifications/status");
    expect(denied.status).toBe(401);
    expect(denied.headers["cache-control"]).toContain("no-store");

    // Reject javascript: avatar URL
    const badAvatar = await request(server)
      .patch("/api/auth/profile")
      .set("Authorization", `Bearer ${token}`)
      .send({ avatar: "javascript:alert(1)" });
    expect(badAvatar.status).toBe(400);

    const updated = await request(server)
      .patch("/api/auth/profile")
      .set("Authorization", `Bearer ${token}`)
      .send({
        name: "Updated Profile Fan",
        preferences: { dataSaver: true, language: "hi" },
      });
    expect(updated.status).toBe(200);
    expect(updated.body.user.name).toBe("Updated Profile Fan");
    expect(updated.body.preferences.dataSaver).toBe(true);
    expect(updated.body.preferences.language).toBe("hi");
  });

  it("AUTH-025: throttles failed login bursts with 429 RATE_LIMITED and Retry-After", async () => {
    const { createRedisClient } = await import("@krikbuzz/redis");
    const redis = createRedisClient({
      url: process.env.TEST_REDIS_URL || "redis://127.0.0.1:56379",
    });
    await redis.connect();
    const keys = await redis.keys("rl:auth:*");
    if (keys.length > 0) await redis.del(...keys);
    await redis.quit();

    const throttledSetup = await createAuthTestApp({
      AUTH_RATE_LIMIT_MAX: 3,
      AUTH_RATE_LIMIT_WINDOW_MS: 60000,
    });
    const tServer = throttledSetup.server;

    try {
      const email = `throttle-${runId}@krikbuzz.test`;
      for (let i = 0; i < 3; i++) {
        const res = await request(tServer).post("/api/auth/login").send({
          email,
          password: "WrongPassword!123",
        });
        expect(res.status).toBe(401);
      }

      const limited = await request(tServer).post("/api/auth/login").send({
        email,
        password: "WrongPassword!123",
      });
      expect(limited.status).toBe(429);
      expect(limited.body.code).toBe("RATE_LIMITED");
      expect(Number(limited.headers["retry-after"])).toBeGreaterThanOrEqual(1);
    } finally {
      await throttledSetup.app.close();
    }
  });
});
