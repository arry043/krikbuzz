import { runCommand } from "../utilities/lib.mjs";

const steps = [
  ["npm", ["run", "deploy:check"]],
  ["npm", ["run", "deploy:validate"]],
  ["npm", ["run", "db:backup:verify"]],
  ["npm", ["run", "db:restore:check"]],
];

for (const [cmd, args] of steps) {
  console.log(`\n==> Running: ${cmd} ${args.join(" ")}`);
  const res = runCommand(cmd, args, { stdio: "inherit" });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

console.log("\nAll PHASE-08 local production-readiness checks passed.");
