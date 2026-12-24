import { runCommand } from "../utilities/lib.mjs";

const BASE_URL = process.env.VERIFY_BASE_URL || "http://127.0.0.1:8080";

async function checkUrl(pathname) {
  const res = await fetch(`${BASE_URL}${pathname}`);
  if (!res.ok) {
    throw new Error(`Expected 200 for ${pathname}, got ${res.status}`);
  }
  console.log(`  [PASS] ${pathname} -> ${res.status}`);
}

async function main() {
  console.log(`PHASE-06 Live Match Centre Verification against ${BASE_URL}...`);
  await checkUrl("/");
  await checkUrl("/matches");
  await checkUrl("/matches/demo");
  await checkUrl("/matches/demo/scorecard");
  await checkUrl("/matches/demo/commentary");
  await checkUrl("/api/matches");
  await checkUrl("/api/matches/demo");
  await checkUrl("/api/matches/demo/cycles");
  await checkUrl("/api/matches/demo/scorecard");
  await checkUrl("/api/matches/demo/partnerships");
  await checkUrl("/api/matches/demo/commentary");

  const e2e = runCommand("npm", ["run", "test:match:e2e"], {
    stdio: "inherit",
    env: { ...process.env, PLAYWRIGHT_BASE_URL: BASE_URL },
  });
  if (e2e.status !== 0) {
    process.exit(e2e.status ?? 1);
  }
  console.log("\nPHASE-06 live match centre verification passed.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
