import fs from "node:fs";
import path from "node:path";

const BASE_URL = process.env.VERIFY_BASE_URL || "http://127.0.0.1:8080";
const WS_URL = BASE_URL.replace(/^http/, "ws");

async function main() {
  console.log(`PHASE-03 Live Delivery Verification against ${BASE_URL}...`);

  // 1. Verify REST snapshot
  const snapRes = await fetch(`${BASE_URL}/api/matches/demo`);
  if (!snapRes.ok) throw new Error(`GET /api/matches/demo failed: ${snapRes.status}`);
  const snap = await snapRes.json();
  console.log(`  [PASS] Snapshot: ${snap.title}, cycleId=${snap.cycleId}, lastSeq=${snap.lastSeq}`);

  // 2. Connect native WebSocket at since=max(0, lastSeq - 5), observe sync_complete + 3 live balls
  const startSince = Math.max(0, snap.lastSeq - 5);
  const receivedBalls = [];

  await new Promise((resolve, reject) => {
    const ws = new WebSocket(`${WS_URL}/ws?matchId=demo&since=${startSince}`);
    let synced = false;
    let liveCount = 0;
    const timeout = setTimeout(() => {
      ws.close();
      reject(new Error("Timed out waiting for live deliveries over /ws"));
    }, 20_000);

    ws.addEventListener("message", (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.type === "sync_complete") {
        synced = true;
        return;
      }
      if (msg.type === "ball") {
        const now = Date.now();
        const tsMs = Date.parse(String(msg.timestamp));
        const score = msg.score;
        receivedBalls.push({
          matchId: String(msg.matchId),
          cycleId: Number(msg.cycleId),
          seq: Number(msg.seq),
          innings: Number(msg.innings),
          over: Number(msg.over),
          deliveryInOver: Number(msg.deliveryInOver),
          timestamp: String(msg.timestamp),
          receivedAt: new Date(now).toISOString(),
          latencyMs: Math.max(0, now - tsMs),
          runs: score.runs,
          wickets: score.wickets,
          legalBalls: score.legalBalls,
        });
        if (synced) {
          liveCount += 1;
          if (liveCount >= 3) {
            clearTimeout(timeout);
            ws.close(1000, "Verified");
            resolve();
          }
        }
      }
    });

    ws.addEventListener("error", () => {
      clearTimeout(timeout);
      reject(new Error("WebSocket error during PHASE-03 verification"));
    });
  });

  // Verify strict increasing seq & compare against REST /balls
  for (let i = 1; i < receivedBalls.length; i++) {
    if (receivedBalls[i].seq !== receivedBalls[i - 1].seq + 1) {
      throw new Error(
        `Non-contiguous seq in WS stream: ${receivedBalls[i - 1].seq} -> ${receivedBalls[i].seq}`,
      );
    }
  }
  const lastWsSeq = receivedBalls[receivedBalls.length - 1].seq;
  const restRes = await fetch(`${BASE_URL}/api/matches/demo/balls?since=${startSince}`);
  const restJson = await restRes.json();
  const restSeqs = restJson.balls.filter((b) => b.seq <= lastWsSeq).map((b) => b.seq);
  const wsSeqs = receivedBalls.map((b) => b.seq);
  if (JSON.stringify(restSeqs) !== JSON.stringify(wsSeqs)) {
    throw new Error(`WS vs REST mismatch: WS=${wsSeqs.join(",")} REST=${restSeqs.join(",")}`);
  }
  console.log(
    `  [PASS] Native /ws replay + live stream (${wsSeqs.length} balls, seq ${wsSeqs[0]}..${lastWsSeq}) matches REST /balls`,
  );

  // 3. Write delivery trace CSV
  const csvDir = path.resolve("docs/reports");
  fs.mkdirSync(csvDir, { recursive: true });
  const header =
    "matchId,cycleId,seq,innings,over,deliveryInOver,timestamp,clientReceivedAt,deliveryLatencyMs,scoreRuns,wickets,legalBalls";
  const rows = receivedBalls.map(
    (b) =>
      `${b.matchId},${b.cycleId},${b.seq},${b.innings},${b.over},${b.deliveryInOver},${b.timestamp},${b.receivedAt},${b.latencyMs},${b.runs},${b.wickets},${b.legalBalls}`,
  );
  fs.writeFileSync(
    path.join(csvDir, "phase-03-delivery-trace.csv"),
    [header, ...rows].join("\n") + "\n",
  );
  console.log("  [PASS] Recorded docs/reports/phase-03-delivery-trace.csv");
}

await main();
