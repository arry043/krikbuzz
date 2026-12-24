import react from "@vitejs/plugin-react";
import path from "node:path";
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
            "packages/config/tests/**/*.test.ts",
            "packages/logger/tests/**/*.test.ts",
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
          name: "contracts",
          environment: "node",
          include: ["packages/contracts/tests/**/*.test.ts"],
        },
      },
      {
        test: {
          name: "api-client",
          environment: "node",
          include: ["apps/web/tests/api-client/**/*.test.ts"],
        },
        resolve: {
          alias: {
            "@": path.resolve(__dirname, "apps/web/src"),
          },
        },
      },
      {
        plugins: [react()],
        resolve: {
          alias: {
            "@": path.resolve(__dirname, "apps/web/src"),
          },
        },
        test: {
          name: "components",
          environment: "jsdom",
          setupFiles: ["./packages/ui/tests/setup.ts"],
          include: ["packages/ui/tests/**/*.test.tsx", "apps/web/tests/components/**/*.test.tsx"],
          exclude: ["**/*.a11y.test.tsx"],
        },
      },
      {
        plugins: [react()],
        test: {
          name: "accessibility",
          environment: "jsdom",
          setupFiles: ["./packages/ui/tests/setup.ts"],
          include: ["packages/ui/tests/**/*.a11y.test.ts", "packages/ui/tests/**/*.a11y.test.tsx"],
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
      {
        test: {
          name: "database",
          environment: "node",
          include: ["packages/database/tests/integration/**/*.test.ts"],
          fileParallelism: false,
        },
      },
      {
        test: {
          name: "migrations",
          environment: "node",
          include: ["packages/database/tests/migrations/**/*.test.ts"],
          fileParallelism: false,
        },
      },
      {
        test: {
          name: "constraints",
          environment: "node",
          include: ["packages/database/tests/constraints/**/*.test.ts"],
          fileParallelism: false,
        },
      },
      {
        test: {
          name: "auth",
          environment: "node",
          include: ["apps/api/src/modules/auth/tests/auth*.test.ts"],
          fileParallelism: false,
        },
      },
      {
        test: {
          name: "roles",
          environment: "node",
          include: ["apps/api/src/modules/auth/tests/roles*.test.ts"],
          fileParallelism: false,
        },
      },
      {
        test: {
          name: "sessions",
          environment: "node",
          include: ["apps/api/src/modules/auth/tests/sessions*.test.ts"],
          fileParallelism: false,
        },
      },
    ],
  },
});
