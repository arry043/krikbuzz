import { runCommand } from "../utilities/lib.mjs";

const BASE_URL = process.env.VERIFY_BASE_URL || "http://127.0.0.1:8080";

async function main() {
  console.log(`PHASE-11 Ask the Match & Voice Verification against ${BASE_URL}...`);
  const pageRes = await fetch(`${BASE_URL}/matches/demo/ask`);
  if (!pageRes.ok) throw new Error(`Expected 200 for /matches/demo/ask, got ${pageRes.status}`);
  console.log(`  [PASS] /matches/demo/ask -> ${pageRes.status}`);

  const askRes = await fetch(`${BASE_URL}/api/matches/demo/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question: "Who is the top scorer?" }),
  });
  if (!askRes.ok)
    throw new Error(`Expected 200 for POST /api/matches/demo/ask, got ${askRes.status}`);
  const askBody = await askRes.json();
  if (!askBody?.answer) throw new Error("Missing answer in Ask response");
  console.log(
    `  [PASS] POST /api/matches/demo/ask -> ${askRes.status} (seq=${askRes.headers.get("x-ask-source-seq")})`,
  );

  const e2e = runCommand("npm", ["run", "test:e2e:ai"], {
    stdio: "inherit",
    env: { ...process.env, PLAYWRIGHT_BASE_URL: BASE_URL },
  });
  if (e2e.status !== 0) process.exit(e2e.status ?? 1);

  console.log("\nPHASE-11 live verification passed.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
