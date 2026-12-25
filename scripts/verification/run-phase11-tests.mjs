import { runCommand } from "../utilities/lib.mjs";

const suites = [
  ["npm", ["run", "test:ai"]],
  ["npm", ["run", "test:ask:oracle"]],
  ["npm", ["run", "test:voice"]],
];

for (const [cmd, args] of suites) {
  console.log(`\n==> Running: ${cmd} ${args.join(" ")}`);
  const res = runCommand(cmd, args, { stdio: "inherit" });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

console.log("\nAll PHASE-11 automated Vitest suites passed.");
