import { loadEnv, runCommand } from "../utilities/lib.mjs";

const env = loadEnv();
const testEnv = {
  ...process.env,
  ...env,
  DATABASE_URL:
    process.env.TEST_DATABASE_URL ||
    "postgresql://krikbuzz_test:krikbuzz_test_local_only@127.0.0.1:55432/krikbuzz_test?schema=public",
  REDIS_URL: process.env.TEST_REDIS_URL || "redis://127.0.0.1:56379",
};

const suites = [
  ["npm", ["run", "db:validate"]],
  ["npm", ["run", "test:migrations"]],
  ["npm", ["run", "test:constraints"]],
  ["npm", ["run", "test:database"]],
  ["npm", ["run", "test:auth"]],
  ["npm", ["run", "test:roles"]],
  ["npm", ["run", "test:sessions"]],
  ["npm", ["run", "test:components"]],
];

for (const [cmd, args] of suites) {
  console.log(`\n==> Running: ${cmd} ${args.join(" ")}`);
  const res = runCommand(cmd, args, { stdio: "inherit", env: testEnv });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

console.log("\nAll PHASE-02 automated suites passed.");
