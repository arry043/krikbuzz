import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    testTimeout: 15000,
    hookTimeout: 15000,
    projects: [
      {
        test: {
          name: "unit",
          environment: "node",
          include: [
            "packages/*/src/**/*.test.ts",
            "packages/*/tests/**/*.test.ts",
            "apps/api/tests/unit/**/*.test.ts",
            "apps/web/tests/**/*.test.ts",
            "apps/simulator/tests/**/*.test.ts",
            "apps/worker/tests/**/*.test.ts",
            "tests/unit/**/*.test.ts",
          ],
        },
      },
      {
        test: {
          name: "contract",
          environment: "node",
          include: ["tests/contract/**/*.test.ts", "apps/api/tests/contract/**/*.test.ts"],
        },
      },
      {
        test: {
          name: "integration",
          environment: "node",
          include: ["tests/integration/**/*.test.ts", "apps/api/tests/integration/**/*.test.ts"],
          fileParallelism: false,
        },
      },
    ],
  },
});
