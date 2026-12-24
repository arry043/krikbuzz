import fs from "node:fs";
import path from "node:path";

const BASE_URL = process.env.LOAD_BASE_URL || "http://127.0.0.1:8080";
const WS_BASE = BASE_URL.replace(/^http/, "ws");
const CLIENT_COUNT = Number(process.env.LOAD_CLIENTS || 50);
const TARGET_LIVE_BALLS = Number(process.env.LOAD_DELIVERIES || 10);

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, idx)];
}

async function main() {
  console.log(
    `Running ${CLIENT_COUNT}-client native WebSocket baseline against ${WS_BASE}/ws (${TARGET_LIVE_BALLS} live deliveries)...`,
  );

  const snapRes = await fetch(`${BASE_URL}/api/matches/demo`);
  const snap = await snapRes.json();
  const startSeq = snap.lastSeq;

  const latencies = [];
  const receivedPerClient = new Map();
  let duplicates = 0;
  let reversed = 0;
  let foreign = 0;
  let connectionFailures = 0;
  let unexpectedCloses = 0;

  const clients = [];
  let completedClients = 0;

  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      for (const c of clients) c.close();
      reject(new Error(`50-client test timed out (${completedClients}/${CLIENT_COUNT} done)`));
    }, 90_000);

    for (let i = 0; i < CLIENT_COUNT; i++) {
      const ws = new WebSocket(`${WS_BASE}/ws?matchId=demo&since=${startSeq}`);
      clients.push(ws);
      const clientSeqs = new Set();
      let lastSeenSeq = startSeq;
      let synced = false;
      let done = false;

      ws.addEventListener("message", (event) => {
        const msg = JSON.parse(String(event.data));
        if (msg.type === "sync_complete") {
          synced = true;
          return;
        }
        if (msg.type !== "ball") return;

        if (msg.matchId !== "demo") {
          foreign++;
          return;
        }
        if (!synced || msg.seq <= startSeq) return;

        if (clientSeqs.has(msg.seq)) {
          duplicates++;
          return;
        }
        if (msg.seq < lastSeenSeq) {
          reversed++;
        }
        lastSeenSeq = msg.seq;
        clientSeqs.add(msg.seq);

        const latency = Math.max(0, Date.now() - Date.parse(msg.timestamp));
        latencies.push(latency);

        if (clientSeqs.size >= TARGET_LIVE_BALLS && !done) {
          done = true;
          receivedPerClient.set(i, clientSeqs.size);
          completedClients++;
          ws.close(1000);
          if (completedClients === CLIENT_COUNT) {
            clearTimeout(timeout);
            resolve();
          }
        }
      });

      ws.addEventListener("error", () => {
        connectionFailures++;
      });

      ws.addEventListener("close", (evt) => {
        if (!done && evt.code !== 1000) {
          unexpectedCloses++;
        }
      });
    }
  });

  latencies.sort((a, b) => a - b);
  const expected = CLIENT_COUNT * TARGET_LIVE_BALLS;
  const actual = latencies.length;
  const missing = Math.max(0, expected - actual);
  const avg = Math.round(latencies.reduce((a, b) => a + b, 0) / Math.max(1, actual));
  const min = latencies[0] ?? 0;
  const p50 = percentile(latencies, 50);
  const p95 = percentile(latencies, 95);
  const p99 = percentile(latencies, 99);
  const max = latencies[latencies.length - 1] ?? 0;

  const report = `# PHASE-04 Early 50-Client Local WebSocket Fan-Out Baseline

> Local Docker baseline against \`${WS_BASE}/ws\` (not a substitute for PHASE-16 public 50-client evaluation).

- **Clients**: ${CLIENT_COUNT}
- **Live Deliveries Observed**: ${TARGET_LIVE_BALLS} (after \`since=${startSeq}\`)
- **Expected Receipts**: ${expected}
- **Actual Receipts**: ${actual}
- **Missing / Duplicates / Reversed / Foreign**: ${missing} / ${duplicates} / ${reversed} / ${foreign}
- **Connection Failures / Unexpected Closes**: ${connectionFailures} / ${unexpectedCloses}
- **Latency (ms)**: min=${min}, avg=${avg}, p50=${p50}, p95=${p95}, p99=${p99}, max=${max}
`;

  fs.mkdirSync(path.resolve("docs/reports"), { recursive: true });
  fs.writeFileSync(path.resolve("docs/reports/phase-04-realtime-baseline.md"), report);
  console.log(report);

  if (missing > 0 || duplicates > 0 || reversed > 0 || foreign > 0 || max >= 1000) {
    process.exit(1);
  }
}

await main();
