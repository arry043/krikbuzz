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
  console.log(`PHASE-10 AI Commentary & Innings Summary Verification against ${BASE_URL}...`);
  await checkUrl("/api/matches/demo/commentary");
  await checkUrl("/api/matches/demo/innings/1/summary");
  await checkUrl("/api/matches/demo/innings/1/highlights");
  await checkUrl("/matches/demo/commentary");
  await checkUrl("/matches/demo/scorecard");

  const aiStatus = runCommand("npm", ["run", "ai:status"], { stdio: "inherit" });
  if (aiStatus.status !== 0) process.exit(aiStatus.status ?? 1);

  const rec = runCommand("npm", ["run", "ai:reconcile"], { stdio: "inherit" });
  if (rec.status !== 0) process.exit(rec.status ?? 1);

  console.log("\nPHASE-10 live verification passed.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
