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
          include: [
            "tests/integration/**/*.test.ts",
            "apps/api/tests/integration/**/*.test.ts",
            "packages/database/tests/integration/**/*.test.ts",
          ],
          fileParallelism: false,
        },
      },
      {
        test: {
          name: "database",
          environment: "node",
          include: ["packages/database/tests/integration/**/*.test.ts"],
          exclude: [
            "**/simulation.test.ts",
            "**/predictions-race.test.ts",
            "**/ai-reconciliation.test.ts",
          ],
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
      {
        test: {
          name: "engine",
          environment: "node",
          include: ["packages/cricket-engine/tests/engine*.test.ts"],
        },
      },
      {
        test: {
          name: "engine-golden",
          environment: "node",
          include: ["packages/cricket-engine/tests/golden*.test.ts"],
        },
      },
      {
        test: {
          name: "engine-property",
          environment: "node",
          include: ["packages/cricket-engine/tests/property*.test.ts"],
        },
      },
      {
        test: {
          name: "simulation",
          environment: "node",
          include: ["packages/database/tests/integration/simulation*.test.ts"],
          fileParallelism: false,
        },
      },
      {
        test: {
          name: "match-api-ws",
          environment: "node",
          include: ["apps/api/src/modules/matches/tests/**/*.test.ts"],
          fileParallelism: false,
        },
      },
      {
        test: {
          name: "distributed-realtime",
          environment: "node",
          include: ["apps/api/src/modules/websocket/tests/**/*.test.ts"],
          fileParallelism: false,
        },
      },
      {
        test: {
          name: "checkpoint",
          environment: "node",
          include: [
            "apps/web/tests/unit/checkpoint.test.ts",
            "apps/web/tests/unit/live-match-store.test.ts",
          ],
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
          name: "match-centre",
          environment: "jsdom",
          setupFiles: ["./packages/ui/tests/setup.ts"],
          include: ["apps/web/tests/components/match-centre.test.tsx"],
        },
      },
      {
        test: {
          name: "predictions-engine",
          environment: "node",
          include: ["packages/cricket-engine/tests/predictions*.test.ts"],
        },
      },
      {
        test: {
          name: "predictions-db",
          environment: "node",
          include: ["packages/database/tests/integration/predictions*.test.ts"],
          fileParallelism: false,
        },
      },
      {
        test: {
          name: "predictions-api",
          environment: "node",
          include: ["apps/api/src/modules/predictions/tests/**/*.test.ts"],
          fileParallelism: false,
        },
      },
      {
        test: {
          name: "ai",
          environment: "node",
          include: ["packages/ai/tests/**/*.test.ts"],
        },
      },
      {
        test: {
          name: "chat",
          environment: "node",
          include: ["apps/api/src/modules/chat/tests/**/*.test.ts"],
          fileParallelism: false,
        },
      },
      {
        test: {
          name: "ai-db",
          environment: "node",
          include: ["packages/database/tests/integration/ai-reconciliation.test.ts"],
          fileParallelism: false,
        },
      },
      {
        test: {
          name: "ask-oracle",
          environment: "node",
          include: ["apps/api/src/modules/ask/tests/**/*.test.ts"],
          fileParallelism: false,
        },
      },
      {
        test: {
          name: "voice",
          environment: "node",
          include: ["apps/web/tests/unit/voice.test.ts"],
        },
      },
      {
        test: {
          name: "push",
          environment: "node",
          include: [
            "packages/database/tests/integration/push.test.ts",
            "apps/worker/tests/*.test.ts",
          ],
          fileParallelism: false,
        },
      },
      {
        test: {
          name: "analytics",
          environment: "node",
          include: ["packages/cricket-engine/tests/analytics.test.ts"],
        },
      },
      {
        test: {
          name: "i18n",
          environment: "node",
          include: ["apps/web/tests/unit/i18n.test.ts"],
        },
      },
      {
        test: {
          name: "admin",
          environment: "node",
          include: ["apps/api/src/modules/admin/tests/**/*.test.ts"],
          fileParallelism: false,
        },
      },
    ],
  },
});
