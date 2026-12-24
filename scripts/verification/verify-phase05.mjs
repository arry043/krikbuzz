import { runCommand } from "../utilities/lib.mjs";

const checks = [
  ["npm", ["run", "realtime:verify"]],
  ["npm", ["run", "db:verify:match"]],
  ["npm", ["run", "test:ws:50"]],
];

for (const [cmd, args] of checks) {
  console.log(`\n==> Verifying: ${cmd} ${args.join(" ")}`);
  const res = runCommand(cmd, args, { stdio: "inherit" });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

console.log("\nPHASE-05 distributed live verification passed.");
