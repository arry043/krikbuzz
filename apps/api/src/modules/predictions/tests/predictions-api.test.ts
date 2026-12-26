import type { INestApplication } from "@nestjs/common";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import type { AddressInfo } from "node:net";
import path from "node:path";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { commitNextDelivery } from "@krikbuzz/database";

import { createAuthTestApp, TEST_DATABASE_URL } from "../../auth/tests/test-app.helper";
import { DatabaseService } from "../../database/database.service";

describe("Predictions & Leaderboard REST API (PICK & RANK)", () => {
  let app: INestApplication;
  let baseUrl: string;
  let db: DatabaseService;
  let fanToken = "";
  let currentCycleId = 1;
  let openInnings: 1 | 2 = 1;
  let openOver = 1;

  beforeAll(async () => {
    execFileSync(
      "node",
      [path.resolve(__dirname, "../../../../../../scripts/database/db-cli.mjs"), "seed"],
      {
        env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
        stdio: "pipe",
      },
    );
    const setup = await createAuthTestApp({ AUTH_RATE_LIMIT_MAX: 100 });
    app = setup.app;
    db = app.get(DatabaseService);
    await app.listen(0, "127.0.0.1");
    const addr = app.getHttpServer().address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;

    // Register a fresh fan for isolated API verification
    const email = `pred-api-${crypto.randomBytes(4).toString("hex")}@example.com`;
    const signupRes = await request(baseUrl).post("/api/auth/signup").send({
      email,
      password: "Password123!",
      name: "Pred API Fan",
    });
    expect(signupRes.status).toBe(201);
    fanToken = signupRes.body.token;

    await commitNextDelivery(db.prisma, { matchId: "demo", trigger: "admin" });
    const snap = await request(baseUrl).get("/api/matches/demo");
    expect(snap.status).toBe(200);
    currentCycleId = snap.body.cycleId;
    if (snap.body.predictionWindow) {
      openInnings = snap.body.predictionWindow.innings;
      openOver = snap.body.predictionWindow.over;
    }
  });

  afterAll(async () => {
    await app.close();
  });

  it("rejects unauthenticated submission (401), unknown fields (400), and invalid bucket (400)", async () => {
    const unauth = await request(baseUrl).post("/api/matches/demo/predictions").send({
      innings: openInnings,
      over: openOver,
      bucket: "6-10",
    });
    expect(unauth.status).toBe(401);

    const extraField = await request(baseUrl)
      .post("/api/matches/demo/predictions")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({
        innings: openInnings,
        over: openOver,
        bucket: "6-10",
        userId: "spoofed-user",
      });
    expect(extraField.status).toBe(400);

    for (const invalid of [{ over: 0 }, { over: 21 }, { innings: 3 }, { over: "1" }]) {
      const response = await request(baseUrl)
        .post("/api/matches/demo/predictions")
        .set("Authorization", `Bearer ${fanToken}`)
        .send({ innings: openInnings, over: openOver, bucket: "6-10", ...invalid });
      expect(response.status).toBe(400);
    }
    const badBucket = await request(baseUrl)
      .post("/api/matches/demo/predictions")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({
        innings: openInnings,
        over: openOver,
        bucket: "0–5",
      });
    expect(badBucket.status).toBe(400);
  });

  it("accepts valid prediction (201), rejects duplicate (409), and returns /me, /me/stats, /distribution & /leaderboard", async () => {
    const submitRes = await request(baseUrl)
      .post("/api/matches/demo/predictions")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({
        innings: openInnings,
        over: openOver,
        bucket: "6-10",
        cycleId: currentCycleId,
      });
    expect(submitRes.status, JSON.stringify(submitRes.body)).toBe(201);
    expect(submitRes.body.matchId).toBe("demo");
    expect(submitRes.body.bucket).toBe("6-10");
    expect(submitRes.body.status).toBe("pending");

    const same = await request(baseUrl)
      .post("/api/matches/demo/predictions")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({ innings: openInnings, over: openOver, bucket: "6-10", cycleId: currentCycleId });
    expect(same.status).toBe(409);
    // Duplicate pick for same over rejected with 409 DUPLICATE_PREDICTION
    const dupRes = await request(baseUrl)
      .post("/api/matches/demo/predictions")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({
        innings: openInnings,
        over: openOver,
        bucket: "0-5",
        cycleId: currentCycleId,
      });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.code).toBe("DUPLICATE_PREDICTION");

    const meRes = await request(baseUrl)
      .get("/api/matches/demo/predictions/me")
      .set("Authorization", `Bearer ${fanToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.predictions[0].bucket).toBe("6-10");
    expect(meRes.body.predictions.length).toBeGreaterThanOrEqual(1);

    const statsRes = await request(baseUrl)
      .get("/api/matches/demo/predictions/me/stats")
      .set("Authorization", `Bearer ${fanToken}`);
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.totalSubmitted).toBeGreaterThanOrEqual(1);
    expect(Array.isArray(statsRes.body.achievements)).toBe(true);

    // X6 crowd distribution requires user prediction while over is open (403 for unauth open over)
    const distUnauth = await request(baseUrl).get(
      `/api/matches/demo/predictions/distribution?cycleId=${currentCycleId}&innings=${openInnings}&over=${openOver}`,
    );
    expect(distUnauth.status).toBe(403);

    const distAuth = await request(baseUrl)
      .get(
        `/api/matches/demo/predictions/distribution?cycleId=${currentCycleId}&innings=${openInnings}&over=${openOver}`,
      )
      .set("Authorization", `Bearer ${fanToken}`);
    expect(distAuth.status).toBe(200);
    expect(distAuth.body.total).toBeGreaterThanOrEqual(1);

    // Advance one delivery so at least one delivery commits cleanly alongside leaderboard reads
    await commitNextDelivery(db.prisma, { matchId: "demo", trigger: "admin" });

    const lbCycle = await request(baseUrl).get("/api/matches/demo/leaderboard?scope=cycle");
    expect(lbCycle.status).toBe(200);
    expect(typeof lbCycle.body.cycleId).toBe("number");
    expect(Array.isArray(lbCycle.body.leaderboard)).toBe(true);

    const lbAll = await request(baseUrl).get("/api/matches/demo/leaderboard?scope=all");
    expect(lbAll.status).toBe(200);
    expect(lbAll.body.cycleId).toBeNull();
    expect(Array.isArray(lbAll.body.leaderboard)).toBe(true);
  });
});
