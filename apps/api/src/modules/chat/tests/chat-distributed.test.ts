import { GeminiProvider, GroqProvider } from "@krikbuzz/ai";
import type { INestApplication } from "@nestjs/common";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import type { AddressInfo } from "node:net";
import path from "node:path";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { createAuthTestApp, TEST_DATABASE_URL } from "../../auth/tests/test-app.helper";
import { DatabaseService } from "../../database/database.service";

describe("Distributed Chat, Moderation & 5-in-10s Rate Limit (CHAT & MOD)", () => {
  let appA: INestApplication;
  let appB: INestApplication;
  let baseUrlA: string;
  let baseUrlB: string;
  let db: DatabaseService;
  let fanToken = "";
  let adminToken = "";

  beforeAll(async () => {
    execFileSync(
      "node",
      [path.resolve(__dirname, "../../../../../../scripts/database/db-cli.mjs"), "seed"],
      {
        env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
        stdio: "pipe",
      },
    );

    const setupA = await createAuthTestApp({
      INSTANCE_ID: "api-a",
      AUTH_RATE_LIMIT_MAX: 100,
      MODERATION_ALLOW_LOCAL_RULES: true,
    });
    const setupB = await createAuthTestApp({
      INSTANCE_ID: "api-b",
      AUTH_RATE_LIMIT_MAX: 100,
      MODERATION_ALLOW_LOCAL_RULES: true,
    });
    appA = setupA.app;
    appB = setupB.app;
    db = appA.get(DatabaseService);

    await appA.listen(0, "127.0.0.1");
    await appB.listen(0, "127.0.0.1");
    baseUrlA = `http://127.0.0.1:${(appA.getHttpServer().address() as AddressInfo).port}`;
    baseUrlB = `http://127.0.0.1:${(appB.getHttpServer().address() as AddressInfo).port}`;

    const fanEmail = `chat-fan-${crypto.randomBytes(4).toString("hex")}@example.com`;
    const signup = await request(baseUrlA).post("/api/auth/signup").send({
      email: fanEmail,
      password: "Password123!",
      name: "Chat Fan",
    });
    expect(signup.status).toBe(201);
    fanToken = signup.body.token;

    // Create isolated admin user directly in test DB and log in
    const adminEmail = `chat-admin-${crypto.randomBytes(4).toString("hex")}@example.com`;
    const adminSignup = await request(baseUrlA).post("/api/auth/signup").send({
      email: adminEmail,
      password: "Password123!",
      name: "Chat Admin",
    });
    await db.prisma.user.update({
      where: { email: adminEmail },
      data: { role: "admin" },
    });
    const adminLogin = await request(baseUrlA).post("/api/auth/login").send({
      email: adminEmail,
      password: "Password123!",
    });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.token;
    void adminSignup;
  });

  afterAll(async () => {
    await appA.close();
    await appB.close();
  });

  it("blocks abusive messages with 422, enforces shared 5-in-10s rate limit across api-a and api-b, and supports report + admin delete", async () => {
    // 1. Abusive message returns 422 MESSAGE_BLOCKED (and counts as attempt 1)
    const blocked = await request(baseUrlA)
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({ text: "you are a fucking idiot" });
    expect(blocked.status).toBe(422);
    expect(blocked.body.code).toBe("MESSAGE_BLOCKED");

    // 2. Send 4 clean messages alternating across api-a and api-b (attempts 2..5 -> 201)
    let createdMsgId = "";
    for (let i = 0; i < 4; i++) {
      const target = i % 2 === 0 ? baseUrlB : baseUrlA;
      const res = await request(target)
        .post("/api/matches/demo/chat")
        .set("Authorization", `Bearer ${fanToken}`)
        .send({ text: `Great over! Message #${i + 1}` });
      expect(res.status).toBe(201);
      expect(res.body.matchId).toBe("demo");
      createdMsgId = res.body.id;
    }

    // 3. 6th attempt within 10s on api-b must return 429 RATE_LIMITED with Retry-After!
    const throttled = await request(baseUrlB)
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({ text: "6th attempt should be throttled" });
    expect(throttled.status).toBe(429);
    expect(throttled.body.code).toBe("RATE_LIMITED");
    expect(throttled.headers["retry-after"]).toBeDefined();

    // 4. Public history includes approved messages and excludes blocked ones
    const history = await request(baseUrlA).get("/api/matches/demo/chat?limit=20");
    expect(history.status).toBe(200);
    expect(history.body.messages.some((m: { id: string }) => m.id === createdMsgId)).toBe(true);
    expect(history.body.messages.some((m: { text: string }) => m.text.includes("fucking"))).toBe(
      false,
    );

    // 5. Report message
    const report = await request(baseUrlA)
      .post(`/api/matches/demo/chat/${createdMsgId}/report`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ reason: "Spam check" });
    expect(report.status).toBe(201);
    expect(typeof report.body.reportId).toBe("string");

    // 6. Fan cannot delete (403); Admin can delete (200)
    const fanDel = await request(baseUrlA)
      .delete(`/api/matches/demo/chat/${createdMsgId}`)
      .set("Authorization", `Bearer ${fanToken}`);
    expect(fanDel.status).toBe(403);

    const adminDel = await request(baseUrlB)
      .delete(`/api/matches/demo/chat/${createdMsgId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ reason: "Fixture removal" });
    expect(adminDel.status).toBe(204);
    expect(adminDel.text).toBe("");
    expect(
      await db.prisma.adminAuditLog.findFirst({
        where: { action: "chat_remove", target: createdMsgId },
      }),
    ).toMatchObject({ detail: { reason: "Fixture removal" } });
    expect(
      await db.prisma.outboxEvent.count({ where: { event_key: "chat_removed:" + createdMsgId } }),
    ).toBe(1);
    const after = await request(baseUrlA).get("/api/matches/demo/chat?limit=20");
    expect(after.status).toBe(200);
    expect(after.body.messages.some((m: { id: string }) => m.id === createdMsgId)).toBe(false);
  });

  it("MOD-028 commits just one concurrent normalized cheer on two hubs", async () => {
    const post = (url: string, text: string) =>
      request(url)
        .post("/api/matches/demo/chat")
        .set("Authorization", "Bearer " + adminToken)
        .send({ text });
    const replies = await Promise.all([
      post(baseUrlA, "Great shot 🔥"),
      post(baseUrlB, "Ｇreat   SHOT 🔥"),
    ]);
    expect(replies.map((r) => r.status).sort()).toEqual([201, 422]);
    expect(replies.find((r) => r.status === 422)?.body.code).toBe("MESSAGE_BLOCKED");
    expect((await post(baseUrlA, "Great shot for six 🔥")).status).toBe(201);
  });

  it("MOD-026/027/029/030/033/035 enforces model and rule verdicts before persistence", async () => {
    const { app } = await createAuthTestApp({ MODERATION_ALLOW_LOCAL_RULES: false });
    try {
      await app.listen(0, "127.0.0.1");
      let verdict: Record<string, unknown> = { allowed: true };
      for (const Provider of [GeminiProvider, GroqProvider]) {
        vi.spyOn(Provider.prototype, "isConfigured").mockReturnValue(true);
        vi.spyOn(Provider.prototype, "generateJson").mockImplementation(async () => ({
          provider: Provider === GeminiProvider ? "gemini" : "groq",
          model: "mock",
          rawText: JSON.stringify(verdict),
          parsedJson: verdict,
          latencyMs: 1,
        }));
      }
      const suffix = crypto.randomUUID();
      const signup = await request(app.getHttpServer())
        .post("/api/auth/signup")
        .send({
          email: suffix + "@example.com",
          name: "Isolated Fan",
          password: crypto.randomUUID(),
        });
      const post = (text: string) =>
        request(app.getHttpServer())
          .post("/api/matches/demo/chat")
          .set("Authorization", "Bearer " + signup.body.token)
          .send({ text: text + " " + suffix });
      expect((await post("Acha shot")).status).toBe(503);
      verdict = {
        allowed: false,
        category: "hate_speech",
        language: "hi",
        severity: "high",
        reason: "Hate",
      };
      expect((await post("Unke dharm ke sab logon ko bhagao")).status).toBe(422);
      verdict = { ...verdict, category: "harassment", reason: "Harassment" };
      expect((await post("Roz tumhe pareshaan karunga")).status).toBe(422);
      verdict = {
        allowed: true,
        category: "clean",
        severity: "none",
        reason: "Cheer",
        language: "hi",
      };
      expect((await post("m.a.d.a.r.c.h.o.d")).status).toBe(422);
      expect((await post("Wah kya shot hai 🔥")).status).toBe(201);
      expect(await db.prisma.chatMessage.count({ where: { text: { endsWith: suffix } } })).toBe(1);
    } finally {
      vi.restoreAllMocks();
      await app.close();
    }
  });
});
