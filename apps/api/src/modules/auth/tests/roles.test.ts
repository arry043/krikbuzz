import crypto from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import type { Server } from "node:http";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { hashPassword } from "@krikbuzz/database";

import { DatabaseService } from "../../database/database.service";
import { createAuthTestApp } from "./test-app.helper";

describe("Authorization & RBAC (ROLE-001 to ROLE-006, Privilege Revocation)", () => {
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
      await db.prisma.adminAuditLog.deleteMany({ where: { actor_id: { in: createdUserIds } } });
      await db.prisma.session.deleteMany({ where: { user_id: { in: createdUserIds } } });
      await db.prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await app.close();
  });

  it("ROLE-001: signup with injected role=admin is rejected with 400", async () => {
    const res = await request(server)
      .post("/api/auth/signup")
      .send({
        email: `role001-${runId}@krikbuzz.test`,
        password: "ValidPassword!123",
        name: "Escalator",
        role: "admin",
      });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("INVALID_BODY");
  });

  it("ROLE-002: PATCH /api/auth/profile with role=admin is rejected with 400", async () => {
    const signup = await request(server)
      .post("/api/auth/signup")
      .send({
        email: `role002-${runId}@krikbuzz.test`,
        password: "ValidPassword!123",
        name: "Fan User",
      });
    expect(signup.status).toBe(201);
    createdUserIds.push(signup.body.user.id);

    const patch = await request(server)
      .patch("/api/auth/profile")
      .set("Authorization", `Bearer ${signup.body.token}`)
      .send({ role: "admin" });
    expect(patch.status).toBe(400);
    expect(patch.body.code).toBe("INVALID_BODY");

    const dbUser = await db.prisma.user.findUnique({ where: { id: signup.body.user.id } });
    expect(dbUser?.role).toBe("fan");
  });

  it("ROLE-003, ROLE-004, ROLE-006: guest gets 401 and fan gets 403 on POST /api/matches/demo/simulate", async () => {
    // ROLE-003: Guest
    const guestRes = await request(server).post("/api/matches/demo/simulate").send({});
    expect(guestRes.status).toBe(401);
    expect(guestRes.body.code).toBe("AUTH_REQUIRED");

    // Create fan
    const signup = await request(server)
      .post("/api/auth/signup")
      .send({
        email: `role004-${runId}@krikbuzz.test`,
        password: "ValidPassword!123",
        name: "Regular Fan",
      });
    expect(signup.status).toBe(201);
    createdUserIds.push(signup.body.user.id);

    // ROLE-004: Fan denied with 403 ADMIN_REQUIRED
    const fanRes = await request(server)
      .post("/api/matches/demo/simulate")
      .set("Authorization", `Bearer ${signup.body.token}`)
      .send({});
    expect(fanRes.status).toBe(403);
    expect(fanRes.body.code).toBe("ADMIN_REQUIRED");

    // ROLE-006: Fan with malformed body still gets 403 before validation
    const fanMalformed = await request(server)
      .post("/api/matches/demo/simulate")
      .set("Authorization", `Bearer ${signup.body.token}`)
      .send({ unexpectedField: "bad" });
    expect(fanMalformed.status).toBe(403);
  });

  it("allows authenticated admin past RolesGuard and enforces live DB role revocation", async () => {
    const adminEmail = `admin-${runId}@krikbuzz.test`;
    const adminPassword = "AdminPassword!123";
    const passwordHash = await hashPassword(adminPassword);

    const admin = await db.prisma.user.create({
      data: {
        email: adminEmail,
        password_hash: passwordHash,
        name: "Test Admin",
        role: "admin",
      },
    });
    createdUserIds.push(admin.id);

    const login = await request(server).post("/api/auth/login").send({
      email: adminEmail,
      password: adminPassword,
    });
    expect(login.status).toBe(200);
    expect(login.body.user.role).toBe("admin");

    // Passes AccessTokenGuard + RolesGuard; commits one real ball and returns 200
    const adminSim = await request(server)
      .post("/api/matches/demo/simulate")
      .set("Authorization", `Bearer ${login.body.token}`)
      .send({});
    expect(adminSim.status).toBe(200);
    expect(adminSim.body.type).toBe("ball");
    expect(adminSim.body.matchId).toBe("demo");

    // Revoke admin privilege in DB -> stale JWT claim must immediately get 403!
    await db.prisma.user.update({
      where: { id: admin.id },
      data: { role: "fan" },
    });

    const afterRevoke = await request(server)
      .post("/api/matches/demo/simulate")
      .set("Authorization", `Bearer ${login.body.token}`)
      .send({});
    expect(afterRevoke.status).toBe(403);
    expect(afterRevoke.body.code).toBe("ADMIN_REQUIRED");
  });

  it("keeps public health accessible without authentication", async () => {
    const res = await request(server).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });
});
