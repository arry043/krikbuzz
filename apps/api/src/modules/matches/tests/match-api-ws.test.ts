import type { INestApplication } from "@nestjs/common";
import { execFileSync } from "node:child_process";
import type { AddressInfo } from "node:net";
import path from "node:path";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import WebSocket from "ws";

import { commitNextDelivery } from "@krikbuzz/database";

import { createAuthTestApp, TEST_DATABASE_URL } from "../../auth/tests/test-app.helper";
import { DatabaseService } from "../../database/database.service";
import { WebsocketService } from "../../websocket/websocket.service";

describe("Match REST API & Native WebSocket Hub A", () => {
  let app: INestApplication;
  let baseUrl: string;
  let wsUrl: string;
  let db: DatabaseService;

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

    const wsService = app.get(WebsocketService);
    wsService.attachToServer(app.getHttpServer());

    await app.listen(0, "127.0.0.1");
    const addr = app.getHttpServer().address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
    wsUrl = `ws://127.0.0.1:${addr.port}`;

    // Ensure at least 3 balls exist in test DB for demo
    const st = await db.prisma.matchState.findUnique({ where: { match_id: "demo" } });
    if (st && st.last_seq < 3n) {
      for (let i = 0; i < 3; i++) {
        await commitNextDelivery(db.prisma, { matchId: "demo", trigger: "test" });
      }
    }
  });

  afterAll(async () => {
    await app.close();
  });

  it("GET /api/matches and GET /api/matches/demo return consistent live snapshots", async () => {
    const listRes = await request(baseUrl).get("/api/matches");
    expect(listRes.status).toBe(200);
    expect(Array.isArray(listRes.body.matches)).toBe(true);
    expect(listRes.body.matches.some((m: { id: string }) => m.id === "demo")).toBe(true);

    const singleRes = await request(baseUrl).get("/api/matches/demo");
    expect(singleRes.status).toBe(200);
    expect(singleRes.body.id).toBe("demo");
    expect(singleRes.body.simulated).toBe(true);
  });

  it("GET /api/matches/demo/balls enforces strict cursor rules (0, omitted, invalid 400, future 409, unknown 404)", async () => {
    const snap = await request(baseUrl).get("/api/matches/demo");
    const lastSeq = snap.body.lastSeq as number;

    const allRes = await request(baseUrl).get("/api/matches/demo/balls?since=0");
    expect(allRes.status).toBe(200);
    expect(allRes.body.balls.length).toBe(lastSeq);

    expect(allRes.body.balls.map((b: { seq: number }) => b.seq)).toEqual(
      Array.from({ length: lastSeq }, (_, i) => i + 1),
    );
    expect((await request(baseUrl).get("/api/matches/demo/balls?since=1&since=2")).status).toBe(
      400,
    );
    const one = await request(baseUrl).get("/api/matches/demo/balls?since=" + (lastSeq - 1));
    expect(one.body.balls).toEqual([allRes.body.balls.at(-1)]);
    const omittedRes = await request(baseUrl).get("/api/matches/demo/balls");
    expect(omittedRes.status).toBe(200);
    expect(omittedRes.body.balls.length).toBe(lastSeq);

    const atLatest = await request(baseUrl).get(`/api/matches/demo/balls?since=${lastSeq}`);
    expect(atLatest.status).toBe(200);
    expect(atLatest.body.balls).toEqual([]);

    const badNeg = await request(baseUrl).get("/api/matches/demo/balls?since=-1");
    expect(badNeg.status).toBe(400);
    expect(badNeg.body.code).toBe("INVALID_CURSOR");

    const badFloat = await request(baseUrl).get("/api/matches/demo/balls?since=1.5");
    expect(badFloat.status).toBe(400);

    const future = await request(baseUrl).get(`/api/matches/demo/balls?since=${lastSeq + 5}`);
    expect(future.body.details.lastSeq).toBe(lastSeq);
    expect(future.status).toBe(409);
    expect(future.body.code).toBe("CURSOR_AHEAD");

    const missing = await request(baseUrl).get("/api/matches/no-such-match/balls?since=0");
    expect(missing.status).toBe(404);
  });

  it("GET /api/matches/demo/scorecard, /partnerships, /statistics return valid persisted structures", async () => {
    const [sc, pt, st] = await Promise.all([
      request(baseUrl).get("/api/matches/demo/scorecard"),
      request(baseUrl).get("/api/matches/demo/partnerships"),
      request(baseUrl).get("/api/matches/demo/statistics"),
    ]);
    expect(sc.status).toBe(200);
    expect(Array.isArray(sc.body.innings)).toBe(true);
    expect(pt.status).toBe(200);
    expect(Array.isArray(pt.body.partnerships)).toBe(true);
    expect(st.status).toBe(200);
    expect(Array.isArray(st.body.overs)).toBe(true);
  });

  it("WS /ws?matchId=demo&since=0 replays ordered balls and emits sync_complete", async () => {
    const snap = await request(baseUrl).get("/api/matches/demo");
    const lastSeq = snap.body.lastSeq as number;

    const frames = await new Promise<Array<Record<string, unknown>>>((resolve, reject) => {
      const ws = new WebSocket(`${wsUrl}/ws?matchId=demo&since=0`);
      ws.on("upgrade", (res) => {
        if (res.statusCode !== 101) reject(new Error("upgrade failed"));
      });
      const collected: Array<Record<string, unknown>> = [];
      const timer = setTimeout(() => {
        ws.close();
        reject(new Error("WS replay timeout"));
      }, 5000);

      ws.on("message", (data) => {
        const parsed = JSON.parse(data.toString()) as Record<string, unknown>;
        collected.push(parsed);
        if (parsed.type === "sync_complete") {
          clearTimeout(timer);
          ws.close(1000);
          resolve(collected);
        }
      });
      ws.on("error", reject);
    });

    const ballSeqs = frames.filter((f) => f.type === "ball").map((f) => f.seq as number);
    expect(ballSeqs.length).toBe(lastSeq);
    expect(ballSeqs).toEqual(Array.from({ length: lastSeq }, (_, i) => i + 1));

    const syncFrame = frames.find((f) => f.type === "sync_complete");
    expect(syncFrame?.lastSeq).toBe(lastSeq);
  });

  it("WS rejects missing matchId (400), unknown match (404), and future cursor (409) before upgrade", async () => {
    const checkReject = (path: string, expectedStatus: number) =>
      new Promise<void>((resolve, reject) => {
        const ws = new WebSocket(`${wsUrl}${path}`);
        ws.on("unexpected-response", (_req, res) => {
          try {
            expect(res.statusCode).toBe(expectedStatus);
            resolve();
          } catch (e) {
            reject(e);
          }
        });
        ws.on("open", () => {
          ws.close();
          reject(new Error(`Expected ${expectedStatus} rejection for ${path}`));
        });
      });

    await checkReject("/ws", 400);
    await checkReject("/ws?matchId=demo&since=1.2", 400);
    await checkReject("/ws?matchId=unknown-xyz&since=0", 404);
    await checkReject("/ws?matchId=demo&since=9999999", 409);
  });
});
