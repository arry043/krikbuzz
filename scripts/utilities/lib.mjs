import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const ROOT_DIR = path.resolve(__dirname, "../..");
export const ENV_PATH = path.join(ROOT_DIR, ".env");
export const ENV_EXAMPLE_PATH = path.join(ROOT_DIR, ".env.example");
export const PID_FILE = path.join(ROOT_DIR, ".pids", "dev.pids.json");

export function parseEnvFile(filePath) {
  const result = {};
  if (!fs.existsSync(filePath)) return result;
  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    result[key] = val;
  }
  return result;
}

export function loadEnv() {
  return { ...parseEnvFile(ENV_PATH), ...process.env };
}

export function runCommand(cmd, args, options = {}) {
  return spawnSync(cmd, args, {
    cwd: ROOT_DIR,
    stdio: options.stdio ?? "pipe",
    encoding: "utf8",
    env: options.env ?? process.env,
    shell: false,
  });
}

export function commandVersion(cmd, args = ["--version"]) {
  const res = runCommand(cmd, args);
  if (res.error || res.status !== 0) return null;
  return (res.stdout || res.stderr || "").trim().split(/\r?\n/)[0] || null;
}

export function isDockerDaemonRunning() {
  const res = runCommand("docker", ["info", "--format", "{{.ServerVersion}}"]);
  return res.status === 0 && Boolean(res.stdout.trim());
}

export function isPortInUse(port, host = "127.0.0.1") {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port: Number(port), host });
    const done = (busy) => {
      socket.destroy();
      resolve(busy);
    };
    socket.setTimeout(500);
    socket.once("connect", () => done(true));
    socket.once("timeout", () => done(false));
    socket.once("error", () => done(false));
  });
}

export async function waitForHttp(url, { timeoutMs = 45_000, intervalMs = 500, matchBody } = {}) {
  const deadline = Date.now() + timeoutMs;
  let lastError = "timeout";
  while (Date.now() < deadline) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      const res = await fetch(url, { signal: controller.signal, cache: "no-store" });
      clearTimeout(timer);
      if (res.ok) {
        if (!matchBody) return { ok: true, status: res.status };
        const text = await res.text();
        if (matchBody(text)) return { ok: true, status: res.status, body: text };
        lastError = `unexpected body: ${text.slice(0, 120)}`;
      } else {
        lastError = `HTTP ${res.status}`;
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  return { ok: false, error: lastError };
}

export async function waitForComposeHealth(composeArgs, service, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const res = runCommand("docker", [
      "compose",
      ...composeArgs,
      "ps",
      "--format",
      "json",
      service,
    ]);
    if (res.status === 0 && res.stdout.trim()) {
      const lines = res.stdout.trim().split(/\r?\n/);
      for (const line of lines) {
        try {
          const obj = JSON.parse(line);
          if (obj.Health === "healthy") return true;
          if (obj.State === "running" && (!obj.Health || obj.Health === "")) return true;
        } catch {
          // ignore malformed line
        }
      }
    }
    await new Promise((r) => setTimeout(r, 750));
  }
  return false;
}

export function getComposeRunningServices(composeArgs = []) {
  const res = runCommand("docker", [
    "compose",
    ...composeArgs,
    "ps",
    "--status",
    "running",
    "--services",
  ]);
  if (res.status !== 0) return [];
  return res.stdout
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function spawnPrefixed(name, cmd, args, env, colorCode = "36") {
  const child = spawn(cmd, args, {
    cwd: ROOT_DIR,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });

  const prefix = `\x1b[${colorCode}m[${name.padEnd(9)}]\x1b[0m `;
  const forward = (stream, dest) => {
    let buffer = "";
    stream.on("data", (chunk) => {
      buffer += chunk.toString("utf8");
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (line.length > 0) dest.write(`${prefix}${line}\n`);
      }
    });
    stream.on("end", () => {
      if (buffer.length > 0) dest.write(`${prefix}${buffer}\n`);
    });
  };

  forward(child.stdout, process.stdout);
  forward(child.stderr, process.stderr);
  return child;
}

export function ensureLocalEnv() {
  const res = spawnSync(process.execPath, [path.join(ROOT_DIR, "scripts/setup/setup-env.mjs")], {
    cwd: ROOT_DIR,
    stdio: "inherit",
  });
  return res.status === 0;
}

export function checkDockerOrExit() {
  if (!commandVersion("docker")) {
    console.error("ERROR: Docker CLI is not installed or not in PATH.");
    process.exit(1);
  }
  if (!isDockerDaemonRunning()) {
    console.error("ERROR: Docker daemon is not running. Start Docker Desktop and retry.");
    process.exit(1);
  }
}
