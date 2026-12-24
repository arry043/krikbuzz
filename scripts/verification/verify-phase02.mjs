import { loadEnv, waitForHttp } from "../utilities/lib.mjs";

const env = loadEnv();
const proxyPort = env.PROXY_PORT || "8080";
const baseUrl = `http://127.0.0.1:${proxyPort}`;

async function main() {
  console.log(`Verifying running PHASE-02 stack at ${baseUrl}...`);

  const health = await waitForHttp(`${baseUrl}/api/health`, {
    timeoutMs: 10_000,
    matchBody: (body) => body.trim() === '{"status":"ok"}',
  });
  if (!health.ok) {
    console.error(`FAIL /api/health: ${health.error}`);
    process.exit(1);
  }
  console.log("  [PASS] GET /api/health");

  const ready = await waitForHttp(`${baseUrl}/api/health/ready`, {
    timeoutMs: 10_000,
    matchBody: (body) => body.trim() === '{"status":"ready"}',
  });
  if (!ready.ok) {
    console.error(`FAIL /api/health/ready: ${ready.error}`);
    process.exit(1);
  }
  console.log("  [PASS] GET /api/health/ready");

  for (const route of ["/", "/login", "/signup", "/profile"]) {
    const res = await fetch(`${baseUrl}${route}`);
    if (!res.ok) {
      console.error(`FAIL GET ${route} -> HTTP ${res.status}`);
      process.exit(1);
    }
    console.log(`  [PASS] GET ${route} -> HTTP ${res.status}`);
  }

  // Verify protected endpoint rejects unauthenticated guest
  const meRes = await fetch(`${baseUrl}/api/auth/me`);
  if (meRes.status !== 401) {
    console.error(`FAIL GET /api/auth/me without token -> expected 401, got ${meRes.status}`);
    process.exit(1);
  }
  console.log("  [PASS] GET /api/auth/me (guest) -> HTTP 401");

  // Verify simulate endpoint rejects unauthenticated guest
  const simRes = await fetch(`${baseUrl}/api/matches/demo/simulate`, { method: "POST" });
  if (simRes.status !== 401) {
    console.error(
      `FAIL POST /api/matches/demo/simulate (guest) -> expected 401, got ${simRes.status}`,
    );
    process.exit(1);
  }
  console.log("  [PASS] POST /api/matches/demo/simulate (guest) -> HTTP 401");

  console.log("\nPHASE-02 live verification passed.");
}

await main();
