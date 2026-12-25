const BASE_URL = process.env.VERIFY_BASE_URL || "http://127.0.0.1:8080";
const CLIENTS = Number(process.env.MIXED_CLIENTS || 15);
const DURATION_MS = Number(process.env.MIXED_DURATION_MS || 8000);

async function main() {
  const snapRes = await fetch(`${BASE_URL}/api/matches/demo`);
  if (!snapRes.ok) throw new Error(`Failed to fetch /api/matches/demo: ${snapRes.status}`);
  const snap = await snapRes.json();
  const since = Math.max(0, Number(snap.lastSeq || 0) - 5);
  const wsUrl = `${BASE_URL.replace(/^http/, "ws")}/ws?matchId=demo&since=${since}`;

  console.warn(
    `Running mixed realtime check (${CLIENTS} WS clients for ${DURATION_MS}ms) on ${wsUrl}`,
  );
  let ballEvents = 0;
  let syncs = 0;
  const sockets = [];

  await Promise.all(
    Array.from({ length: CLIENTS }, () => {
      return new Promise((resolve, reject) => {
        const ws = new WebSocket(wsUrl);
        sockets.push(ws);
        ws.addEventListener("open", () => resolve(null));
        ws.addEventListener("error", reject);
        ws.addEventListener("message", (event) => {
          try {
            const msg = JSON.parse(String(event.data));
            if (msg.type === "ball") ballEvents += 1;
            if (msg.type === "sync_complete") syncs += 1;
          } catch {
            // ignore
          }
        });
      });
    }),
  );

  await new Promise((r) => setTimeout(r, DURATION_MS));
  for (const ws of sockets) ws.close();

  console.warn(JSON.stringify({ clients: CLIENTS, since, syncs, ballEvents }, null, 2));
  if (syncs < CLIENTS) {
    throw new Error(`Expected ${CLIENTS} sync_complete events, got ${syncs}`);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
