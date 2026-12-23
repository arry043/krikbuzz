import fs from "node:fs";

import { PID_FILE } from "../utilities/lib.mjs";

if (!fs.existsSync(PID_FILE)) {
  console.log("No managed host dev processes recorded (.pids/dev.pids.json not found).");
  process.exit(0);
}

let data;
try {
  data = JSON.parse(fs.readFileSync(PID_FILE, "utf8"));
} catch {
  console.error("Failed to parse PID file; removing stale file.");
  fs.unlinkSync(PID_FILE);
  process.exit(1);
}

let stopped = 0;
for (const entry of data.pids ?? []) {
  if (!entry.pid) continue;
  try {
    process.kill(entry.pid, "SIGTERM");
    console.log(`Sent SIGTERM to ${entry.name} (pid ${entry.pid})`);
    stopped += 1;
  } catch (err) {
    if (err && err.code === "ESRCH") {
      console.log(`${entry.name} (pid ${entry.pid}) already exited.`);
    } else {
      console.warn(`Could not stop ${entry.name} (pid ${entry.pid}): ${err.message}`);
    }
  }
}

fs.unlinkSync(PID_FILE);
console.log(`dev:stop finished (${stopped} process(es) signaled).`);
