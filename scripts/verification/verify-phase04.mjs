import { runCommand } from "../utilities/lib.mjs";

const checks = [
  ["npm", ["run", "simulator:status"]],
  ["npm", ["run", "db:verify:match"]],
  ["npm", ["run", "verify:phase03"]],
  ["npm", ["run", "test:ws:50"]],
  ["npm", ["run", "simulator:benchmark"]],
];

for (const [cmd, args] of checks) {
  console.log(`\n==> Verifying: ${cmd} ${args.join(" ")}`);
  const res = runCommand(cmd, args, { stdio: "inherit" });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

console.log("\nPHASE-04 live & benchmark verification passed.");
