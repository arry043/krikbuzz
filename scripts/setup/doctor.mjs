import fs from "node:fs";
import path from "node:path";

import {
  ENV_PATH,
  ROOT_DIR,
  commandVersion,
  getComposeRunningServices,
  isDockerDaemonRunning,
  isPortInUse,
  parseEnvFile,
} from "../utilities/lib.mjs";

const REQUIRED_ENV_KEYS = [
  "NODE_ENV",
  "WEB_PORT",
  "API_PORT",
  "PROXY_PORT",
  "POSTGRES_PORT",
  "REDIS_PORT",
  "POSTGRES_USER",
  "POSTGRES_PASSWORD",
  "POSTGRES_DB",
  "DATABASE_URL",
  "REDIS_URL",
];

async function main() {
  console.log("KRIKBUZZ LIVE — Environment Doctor\n");
  let hasError = false;

  const checkTool = (label, version, required = true) => {
    if (version) {
      console.log(`  [OK]   ${label.padEnd(18)} ${version}`);
    } else if (required) {
      console.log(`  [FAIL] ${label.padEnd(18)} missing`);
      hasError = true;
    } else {
      console.log(`  [WARN] ${label.padEnd(18)} missing`);
    }
  };

  console.log("Toolchain:");
  checkTool("Node.js", commandVersion("node"));
  checkTool("npm", commandVersion("npm"));
  checkTool("pnpm", commandVersion("pnpm"));
  checkTool("Docker", commandVersion("docker"));
  checkTool("Docker Compose", commandVersion("docker", ["compose", "version", "--short"]));

  const daemonUp = isDockerDaemonRunning();
  console.log(
    `  [${daemonUp ? "OK" : "FAIL"}]   ${"Docker Daemon".padEnd(18)} ${daemonUp ? "running" : "unreachable"}`,
  );
  if (!daemonUp) hasError = true;

  console.log("\nEnvironment Configuration (.env):");
  const envExists = fs.existsSync(ENV_PATH);
  const env = envExists ? parseEnvFile(ENV_PATH) : {};
  if (!envExists) {
    console.log("  [WARN] .env missing — run `npm run setup:env`");
  } else {
    const missing = REQUIRED_ENV_KEYS.filter((key) => !env[key] || env[key].trim() === "");
    if (missing.length === 0) {
      console.log(
        `  [OK]   Required keys present (${REQUIRED_ENV_KEYS.length}/${REQUIRED_ENV_KEYS.length})`,
      );
    } else {
      console.log(`  [FAIL] Missing keys: ${missing.join(", ")}`);
      hasError = true;
    }
    const optionalKeys = [
      "GEMINI_API_KEY",
      "GROQ_API_KEY",
      "VAPID_PUBLIC_KEY",
      "VAPID_PRIVATE_KEY",
    ];
    for (const key of optionalKeys) {
      const present = Boolean(env[key] && env[key].trim() !== "");
      console.log(
        `  [INFO] ${key.padEnd(18)} ${present ? "configured" : "not set (optional in PHASE-00)"}`,
      );
    }
  }

  console.log("\nWorkspace Integrity:");
  const hasLockfile = fs.existsSync(path.join(ROOT_DIR, "pnpm-lock.yaml"));
  const hasNodeModules = fs.existsSync(path.join(ROOT_DIR, "node_modules"));
  const hasStrayNpmLock = fs.existsSync(path.join(ROOT_DIR, "package-lock.json"));
  console.log(
    `  [${hasLockfile ? "OK" : "WARN"}]   pnpm-lock.yaml     ${hasLockfile ? "present" : "missing (run pnpm install)"}`,
  );
  console.log(
    `  [${hasNodeModules ? "OK" : "WARN"}]   node_modules       ${hasNodeModules ? "present" : "missing (run pnpm install)"}`,
  );
  if (hasStrayNpmLock) {
    console.log("  [FAIL] package-lock.json  stray npm lockfile detected (remove it)");
    hasError = true;
  }

  console.log("\nConfigured Ports:");
  const runningServices = daemonUp ? getComposeRunningServices() : [];
  const ports = [
    ["WEB_PORT", Number(env.WEB_PORT || 3000), runningServices.includes("web")],
    ["API_PORT", Number(env.API_PORT || 4000), runningServices.includes("api-a")],
    ["PROXY_PORT", Number(env.PROXY_PORT || 8080), runningServices.includes("proxy")],
    ["POSTGRES_PORT", Number(env.POSTGRES_PORT || 5432), runningServices.includes("postgres")],
    ["REDIS_PORT", Number(env.REDIS_PORT || 6379), runningServices.includes("redis")],
  ];

  for (const [label, port, ownedByCompose] of ports) {
    const busy = await isPortInUse(port);
    const status = busy
      ? ownedByCompose
        ? "in use by Krikbuzz Compose"
        : "occupied by another process"
      : "free";
    console.log(`  [INFO] ${label.padEnd(18)} ${String(port).padEnd(6)} ${status}`);
  }

  console.log(
    `\nDocker Stack: ${runningServices.length > 0 ? runningServices.join(", ") : "not running"}`,
  );

  if (hasError) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("doctor failed:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
