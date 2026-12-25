import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashPassword } from "@krikbuzz/database";
import type { INestApplication } from "@nestjs/common";
import type { Server } from "node:http";
import { DatabaseService } from "../../database/database.service";
import { createAuthTestApp } from "../../auth/tests/test-app.helper";

describe("PHASE-14 Admin Authorization, Restrictions & Audited Single-Step", () => {
  let app: INestApplication;
  let server: Server;
  let db: DatabaseService;
  let fanToken = "";
  let adminToken = "";
  let fanId = "";

  beforeAll(async () => {
    const setup = await createAuthTestApp({ AUTH_RATE_LIMIT_MAX: 100 });
    app = setup.app;
    server = setup.server;
    db = app.get(DatabaseService);

    const fanEmail = `fan-admin-test-${Date.now()}@example.com`;
    const adminEmail = `admin-test-${Date.now()}@example.com`;
    const passHash = await hashPassword("StrongPass!12345");

    const fan = await db.prisma.user.create({
      data: { email: fanEmail, password_hash: passHash, name: "Fan Tester", role: "fan" },
    });
    await db.prisma.user.create({
      data: { email: adminEmail, password_hash: passHash, name: "Admin Tester", role: "admin" },
    });
    fanId = fan.id;

    const fanLogin = await request(server)
      .post("/api/auth/login")
      .send({ email: fanEmail, password: "StrongPass!12345" });
    expect(fanLogin.status).toBe(200);
    fanToken = fanLogin.body.token as string;

    const adminLogin = await request(server)
      .post("/api/auth/login")
      .send({ email: adminEmail, password: "StrongPass!12345" });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.token as string;
  });

  afterAll(async () => {
    await db.prisma.adminAuditLog
      .deleteMany({
        where: {
          target: { in: [fanId, "demo"] },
          action: { in: ["restrict_user_chat", "revoke_user_chat_restriction", "simulator_step"] },
        },
      })
      .catch(() => {});
    await db.prisma.session.deleteMany({ where: { user_id: fanId } }).catch(() => {});
    await db.prisma.user.deleteMany({ where: { id: fanId } }).catch(() => {});
    await app.close();
  });

  it("denies guest (401) and fan (403) from all admin routes while allowing verified admin", async () => {
    const guestRes = await request(server).get("/api/admin/system");
    expect(guestRes.status).toBe(401);

    const fanRes = await request(server)
      .get("/api/admin/system")
      .set("Authorization", `Bearer ${fanToken}`);
    expect(fanRes.status).toBe(403);

    const fanStep = await request(server)
      .post("/api/admin/simulator/step")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({ matchId: "demo", commandId: "unauth-1", reason: "test" });
    expect(fanStep.status).toBe(403);

    const adminRes = await request(server)
      .get("/api/admin/system")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.dependencies.postgres.ok).toBe(true);
  });

  it("enforces posting restrictions in chat and audited single-step idempotency", async () => {
    const restrictRes = await request(server)
      .post(`/api/admin/users/${fanId}/restriction`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ durationMinutes: 30, reason: "Abusive spam" });
    expect(restrictRes.status).toBe(201);
    expect(restrictRes.body.restrictedUntil).toBeTruthy();

    const blockedChat = await request(server)
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({ text: "Hello while muted" });
    expect(blockedChat.status).toBe(403);
    expect(blockedChat.body.code).toBe("CHAT_RESTRICTED");

    const liftRes = await request(server)
      .post(`/api/admin/users/${fanId}/restriction`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ durationMinutes: null, reason: "Mute lifted" });
    expect(liftRes.status).toBe(201);
    expect(liftRes.body.restrictedUntil).toBeNull();

    const commandId = `cmd-${Date.now()}`;
    const step1 = await request(server)
      .post("/api/admin/simulator/step")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ matchId: "demo", commandId, reason: "Audit step" });
    expect(step1.status).toBe(201);
    expect(step1.body.idempotentReplay).toBe(false);

    const step2 = await request(server)
      .post("/api/admin/simulator/step")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ matchId: "demo", commandId, reason: "Audit step retry" });
    expect(step2.status).toBe(201);
    expect(step2.body.idempotentReplay).toBe(true);
    expect(step2.body.detail.resultingSeq).toBe(step1.body.detail.resultingSeq);
  });
});
