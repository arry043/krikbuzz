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
  console.log(`PHASE-07 Predictions & Leaderboard Verification against ${BASE_URL}...`);
  await checkUrl("/matches/demo/predictions");
  await checkUrl("/matches/demo/leaderboard");
  await checkUrl("/profile/predictions");
  await checkUrl("/profile/achievements");
  await checkUrl("/api/matches/demo/leaderboard?scope=cycle");
  await checkUrl("/api/matches/demo/leaderboard?scope=all");

  const recon = runCommand("npm", ["run", "predictions:reconcile"], {
    stdio: "inherit",
    env: { ...process.env, VERIFY_BASE_URL: BASE_URL },
  });
  if (recon.status !== 0) {
    process.exit(recon.status ?? 1);
  }

  const e2e = runCommand("npm", ["run", "test:predictions:e2e"], {
    stdio: "inherit",
    env: { ...process.env, PLAYWRIGHT_BASE_URL: BASE_URL },
  });
  if (e2e.status !== 0) {
    process.exit(e2e.status ?? 1);
  }

  console.log("\nPHASE-07 live verification passed.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
