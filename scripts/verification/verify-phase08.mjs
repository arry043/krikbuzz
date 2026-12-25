import { runCommand } from "../utilities/lib.mjs";

const BASE_URL = process.env.VERIFY_BASE_URL || "http://127.0.0.1:8080";
const PUBLIC_URL = process.env.PUBLIC_APP_URL || "";

async function main() {
  console.log(`PHASE-08 Deployment Readiness Verification (local origin: ${BASE_URL})...`);

  const check = runCommand("npm", ["run", "deploy:check"], { stdio: "inherit" });
  if (check.status !== 0) process.exit(check.status ?? 1);

  const backup = runCommand("npm", ["run", "db:backup"], { stdio: "inherit" });
  if (backup.status !== 0) process.exit(backup.status ?? 1);

  const backupVerify = runCommand("npm", ["run", "db:backup:verify"], { stdio: "inherit" });
  if (backupVerify.status !== 0) process.exit(backupVerify.status ?? 1);

  const smoke = runCommand("npm", ["run", "deploy:smoke"], {
    stdio: "inherit",
    env: { ...process.env, VERIFY_BASE_URL: BASE_URL },
  });
  if (smoke.status !== 0) process.exit(smoke.status ?? 1);

  if (PUBLIC_URL) {
    console.log(`\nVerifying public origin: ${PUBLIC_URL}`);
    const pubSmoke = runCommand("npm", ["run", "deploy:smoke"], {
      stdio: "inherit",
      env: { ...process.env, VERIFY_BASE_URL: PUBLIC_URL },
    });
    if (pubSmoke.status !== 0) process.exit(pubSmoke.status ?? 1);
  } else {
    console.log(
      "\n[PARTIALLY COMPLETE] PUBLIC_APP_URL is unset and external VPS/DNS credentials are not configured; public HTTPS/WSS & 50-client public baseline deferred.",
    );
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
