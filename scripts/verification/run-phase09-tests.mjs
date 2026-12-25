import { runCommand } from "../utilities/lib.mjs";

const suites = [
  ["npm", ["run", "test:ai"]],
  ["npm", ["run", "test:chat"]],
];

for (const [cmd, args] of suites) {
  console.log(`\n==> Running: ${cmd} ${args.join(" ")}`);
  const res = runCommand(cmd, args, { stdio: "inherit" });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

console.log("\nAll PHASE-09 automated Vitest suites passed.");
