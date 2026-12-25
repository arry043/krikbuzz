import { describe, expect, it } from "vitest";

import { AI_PACKAGE_STATUS } from "../../packages/ai/src/index";
import { loadApiEnv } from "../../packages/config/src/index";
import {
  APP_CONSTANTS,
  healthResponseSchema,
  readinessResponseSchema,
} from "../../packages/contracts/src/index";
import {
  applyDelivery,
  generateT20DeliveryOutcome,
  selectNextBowler,
} from "../../packages/cricket-engine/src/index";
import { createLogger } from "../../packages/logger/src/index";
import { getMatchEventsChannel } from "../../packages/realtime/src/index";
import { EDITORIAL_COLORS, cn } from "../../packages/ui/src/index";

describe("Monorepo shared package exports", () => {
  it("validates exact health contract strictly", () => {
    expect(healthResponseSchema.safeParse({ status: "ok" }).success).toBe(true);
    expect(healthResponseSchema.safeParse({ status: "ok", extra: true }).success).toBe(false);
    expect(readinessResponseSchema.safeParse({ status: "ready" }).success).toBe(true);
    expect(APP_CONSTANTS.APP_NAME).toBe("Krikbuzz Live");
  });

  it("exposes approved editorial design tokens and cn helper", () => {
    expect(EDITORIAL_COLORS.paper).toBe("#FAF9F5");
    expect(EDITORIAL_COLORS.pitch).toBe("#073C32");
    expect(cn("px-2", "px-4", "text-white")).toBe("px-4 text-white");
  });

  it("resolves implemented package exports, pending AI skeleton status, and config/logger helpers", () => {
    expect(typeof applyDelivery).toBe("function");
    expect(typeof generateT20DeliveryOutcome).toBe("function");
    expect(typeof selectNextBowler).toBe("function");
    expect(getMatchEventsChannel("development", "demo")).toBe(
      "krikbuzz:development:match:demo:events",
    );
    expect(AI_PACKAGE_STATUS.moderationReady).toBe(true);
    expect(typeof loadApiEnv).toBe("function");
    expect(typeof createLogger).toBe("function");
  });
});
