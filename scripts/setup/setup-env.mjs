import crypto from "node:crypto";
import fs from "node:fs";

import {
  ENV_EXAMPLE_PATH,
  ENV_PATH,
  getComposeRunningServices,
  isDockerDaemonRunning,
  isPortInUse,
  parseEnvFile,
} from "../utilities/lib.mjs";

function randomHex(bytes = 32) {
  return crypto.randomBytes(bytes).toString("hex");
}

function isPlaceholder(value) {
  if (!value) return true;
  return value.startsWith("change_me_") || value === "your-secret-here" || value === "replace_me";
}

async function pickFreePort(preferred, fallback) {
  if (!(await isPortInUse(preferred))) return String(preferred);
  if (!(await isPortInUse(fallback))) return String(fallback);
  return String(preferred);
}

async function main() {
  if (!fs.existsSync(ENV_EXAMPLE_PATH)) {
    console.error("ERROR: .env.example not found.");
    process.exit(1);
  }

  const exampleLines = fs.readFileSync(ENV_EXAMPLE_PATH, "utf8").split(/\r?\n/);
  const existing = fs.existsSync(ENV_PATH) ? parseEnvFile(ENV_PATH) : {};
  const fileExisted = fs.existsSync(ENV_PATH);

  const runningDockerServices = isDockerDaemonRunning() ? getComposeRunningServices() : [];
  const hasRunningPg = runningDockerServices.includes("postgres");
  const hasRunningRedis = runningDockerServices.includes("redis");

  let postgresPort = existing.POSTGRES_PORT;
  let redisPort = existing.REDIS_PORT;

  if (!fileExisted) {
    postgresPort = hasRunningPg ? "5432" : await pickFreePort(5432, 5433);
    redisPort = hasRunningRedis ? "6379" : await pickFreePort(6379, 6380);
    if (postgresPort !== "5432") {
      console.log(
        `NOTE: Port 5432 is already in use on localhost. Using POSTGRES_PORT=${postgresPort} in local .env (host process untouched).`,
      );
    }
    if (redisPort !== "6379") {
      console.log(
        `NOTE: Port 6379 is already in use on localhost. Using REDIS_PORT=${redisPort} in local .env (host process untouched).`,
      );
    }
  }

  const resolvedUser = existing.POSTGRES_USER || "krikbuzz";
  const resolvedDb = existing.POSTGRES_DB || "krikbuzz_live";
  const resolvedPgPort = postgresPort || "5432";
  const resolvedRedisPort = redisPort || "6379";
  const resolvedPgPassword = isPlaceholder(existing.POSTGRES_PASSWORD)
    ? randomHex(20)
    : existing.POSTGRES_PASSWORD;
  const resolvedAccessSecret = isPlaceholder(existing.JWT_ACCESS_SECRET)
    ? randomHex(32)
    : existing.JWT_ACCESS_SECRET;
  const resolvedRefreshSecret = isPlaceholder(existing.JWT_REFRESH_SECRET)
    ? randomHex(32)
    : existing.JWT_REFRESH_SECRET;

  const updates = {
    POSTGRES_PORT: resolvedPgPort,
    REDIS_PORT: resolvedRedisPort,
    POSTGRES_PASSWORD: resolvedPgPassword,
    DATABASE_URL:
      existing.DATABASE_URL && !existing.DATABASE_URL.includes("change_me_")
        ? existing.DATABASE_URL
        : `postgresql://${encodeURIComponent(resolvedUser)}:${encodeURIComponent(resolvedPgPassword)}@127.0.0.1:${resolvedPgPort}/${encodeURIComponent(resolvedDb)}?schema=public`,
    REDIS_URL:
      existing.REDIS_URL && existing.REDIS_URL.trim() !== ""
        ? existing.REDIS_URL
        : `redis://127.0.0.1:${resolvedRedisPort}`,
    JWT_ACCESS_SECRET: resolvedAccessSecret,
    JWT_REFRESH_SECRET: resolvedRefreshSecret,
  };

  if (fileExisted) {
    // Only fill in missing keys or placeholder secrets — NEVER overwrite user values!
    let content = fs.readFileSync(ENV_PATH, "utf8");
    const addedKeys = [];
    for (const [key, defaultValue] of Object.entries(updates)) {
      if (!(key in existing)) {
        content = `${content.replace(/\s*$/, "")}\n${key}=${defaultValue}\n`;
        addedKeys.push(key);
      } else if (isPlaceholder(existing[key])) {
        const regex = new RegExp(`^${key}=.*$`, "m");
        content = content.replace(regex, `${key}=${defaultValue}`);
        addedKeys.push(key);
      }
    }
    if (addedKeys.length > 0) {
      fs.writeFileSync(ENV_PATH, content, { mode: 0o600 });
      console.log(`Updated .env with missing/placeholder keys: ${addedKeys.join(", ")}`);
    } else {
      console.log("Existing .env preserved (no secrets rotated, no values overwritten).");
    }
    return;
  }

  const outLines = exampleLines.map((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return line;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) return line;
    const key = line.slice(0, eqIdx).trim();
    if (key in updates) {
      return `${key}=${updates[key]}`;
    }
    return line;
  });

  fs.writeFileSync(ENV_PATH, `${outLines.join("\n").replace(/\n+$/, "")}\n`, { mode: 0o600 });
  console.log("Created local .env with freshly generated development secrets (mode 0600).");
}

main().catch((err) => {
  console.error("setup:env failed:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
