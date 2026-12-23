import {
  commandVersion,
  ensureLocalEnv,
  isDockerDaemonRunning,
  runCommand,
} from "../utilities/lib.mjs";

function main() {
  console.log("KRIKBUZZ LIVE — Idempotent Workspace Setup\n");

  const nodeVer = commandVersion("node");
  const pnpmVer = commandVersion("pnpm");
  const dockerVer = commandVersion("docker");

  if (!nodeVer) {
    console.error("ERROR: Node.js >= 22 is required.");
    process.exit(1);
  }
  console.log(`Node.js  : ${nodeVer}`);

  if (!pnpmVer) {
    console.error("ERROR: pnpm >= 10 is required. Run: corepack enable pnpm");
    process.exit(1);
  }
  console.log(`pnpm     : ${pnpmVer}`);
  console.log(`Docker   : ${dockerVer ?? "not installed"}`);

  console.log("\n1. Ensuring local environment file (.env)...");
  if (!ensureLocalEnv()) {
    process.exit(1);
  }

  console.log("\n2. Installing workspace dependencies with pnpm...");
  const installArgs = ["install"];
  const installRes = runCommand("pnpm", installArgs, { stdio: "inherit" });
  if (installRes.status !== 0) {
    console.error("ERROR: pnpm install failed.");
    process.exit(installRes.status ?? 1);
  }

  console.log("\n3. Validating workspace packages...");
  const listRes = runCommand("pnpm", ["list", "-r", "--depth", "0"]);
  if (listRes.status !== 0) {
    console.error("ERROR: Workspace package validation failed.");
    process.exit(listRes.status ?? 1);
  }

  console.log("\n4. Validating Docker Compose configuration...");
  if (dockerVer && isDockerDaemonRunning()) {
    const cfgRes = runCommand("docker", ["compose", "config", "--quiet"]);
    if (cfgRes.status !== 0) {
      console.error("ERROR: docker compose config failed:", cfgRes.stderr);
      process.exit(cfgRes.status ?? 1);
    }
    console.log("Docker Compose config: VALID");
  } else {
    console.log("Docker daemon not running — skipped live Compose validation.");
  }

  console.log("\nSetup complete. Next steps:");
  console.log("  • Run diagnostics     : npm run doctor");
  console.log("  • Start full Docker   : npm run docker:up  (http://localhost:8080)");
  console.log("  • Start host dev mode : npm run dev        (http://localhost:3000)");
  console.log("  • Verify environment  : npm run verify:setup");
}

main();
