import { runCommand } from "../utilities/lib.mjs";

const suites = [
  ["npm", ["run", "test:predictions:engine"]],
  ["npm", ["run", "test:predictions:race"]],
  ["npm", ["run", "test:predictions:api"]],
];

for (const [cmd, args] of suites) {
  console.log(`\n==> Running: ${cmd} ${args.join(" ")}`);
  const res = runCommand(cmd, args, { stdio: "inherit" });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

console.log("\nAll PHASE-07 automated Vitest suites passed.");
