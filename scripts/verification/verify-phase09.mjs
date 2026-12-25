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
  console.log(`PHASE-09 AI Moderation & Chat Verification against ${BASE_URL}...`);
  await checkUrl("/matches/demo/chat");
  await checkUrl("/api/matches/demo/chat");

  const aiStatus = runCommand("npm", ["run", "ai:status"], { stdio: "inherit" });
  if (aiStatus.status !== 0) process.exit(aiStatus.status ?? 1);

  const e2e = runCommand("npm", ["run", "test:chat:e2e"], {
    stdio: "inherit",
    env: { ...process.env, PLAYWRIGHT_BASE_URL: BASE_URL },
  });
  if (e2e.status !== 0) process.exit(e2e.status ?? 1);

  console.log("\nPHASE-09 live verification passed.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
