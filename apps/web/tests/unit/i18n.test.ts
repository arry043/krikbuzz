import { describe, expect, it } from "vitest";
import { translate } from "../../src/features/i18n/messages";

describe("PHASE-14 English & Hindi Localization Completeness (X9)", () => {
  it("translates all core keys cleanly into English and Devanagari Hindi without raw keys", () => {
    const keys = [
      "nav.live",
      "nav.scorecard",
      "nav.commentary",
      "nav.predict",
      "nav.leaderboard",
      "nav.chat",
      "nav.ask",
      "nav.insights",
      "status.live",
      "status.offline",
      "status.reconnecting",
      "status.delayed",
      "status.lastSaved",
      "action.returnToLive",
      "label.wicket",
      "label.requiredRunRate",
      "settings.title",
    ] as const;

    for (const key of keys) {
      const en = translate("en", key);
      const hi = translate("hi", key);
      expect(en).not.toBe(key);
      expect(hi).not.toBe(key);
      expect(en.length).toBeGreaterThan(0);
      expect(hi.length).toBeGreaterThan(0);
      expect(hi).not.toBe(en);
    }
  });
});
