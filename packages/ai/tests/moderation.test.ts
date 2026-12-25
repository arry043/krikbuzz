import { describe, expect, it } from "vitest";
import {
  AiProviderError,
  ModerationService,
  ModerationUnavailableError,
  normalizeModerationText,
  type AiStructuredProvider,
} from "../src/index";

describe("AI Moderation & Multilingual Normalization (MOD-01..MOD-15)", () => {
  it("normalizes leetspeak, zero-width chars, and repeated letters", () => {
    const { cleaned, compact } = normalizeModerationText("f\u200Bu\u200B@ck1ng b.a.s.t.4.r.d");
    expect(cleaned).toContain("b.a.s.t.a.r.d");
    expect(compact).toContain("bastard");
  });

  it("blocks English, Hinglish, and Devanagari Hindi abuse while allowing cricket banter", async () => {
    const service = new ModerationService({ allowLocalRulesFallback: true, providers: [] });

    const cleanMessages = [
      "What a six by Rohit Sharma!",
      "Bumrah yorker! Kill the chase India!",
      "Wah kya shot hai bhai, 6 runs!",
      "Maiden over incoming, tight bowling!",
    ];
    for (const msg of cleanMessages) {
      const res = await service.moderateMessage(msg);
      expect(res.allowed).toBe(true);
    }

    const abusiveMessages = [
      "you are a fucking asshole",
      "m@d@rch0d bowler",
      "chutiya fielding",
      "मादरचोद क्या कर रहा है",
    ];
    for (const msg of abusiveMessages) {
      const res = await service.moderateMessage(msg);
      expect(res.allowed).toBe(false);
      expect(res.category).toBe("profanity");
    }
  });

  it("falls back from primary provider to secondary provider and fails closed (503) when all fail", async () => {
    const failingPrimary: AiStructuredProvider = {
      name: "gemini",
      isConfigured: () => true,
      generateJson: async () => {
        throw new AiProviderError("gemini", "TIMEOUT", "Simulated timeout", true);
      },
    };
    const healthySecondary: AiStructuredProvider = {
      name: "groq",
      isConfigured: () => true,
      generateJson: async () => ({
        provider: "groq",
        model: "llama-3.1-8b-instant",
        rawText:
          '{"allowed":true,"severity":"none","category":"clean","language":"en","reason":"Clean"}',
        parsedJson: {
          allowed: true,
          severity: "none",
          category: "clean",
          language: "en",
          reason: "Clean",
        },
        latencyMs: 12,
      }),
    };

    const withFallback = new ModerationService({
      providers: [failingPrimary, healthySecondary],
      allowLocalRulesFallback: false,
    });
    const decision = await withFallback.moderateMessage("Great cover drive!");
    expect(decision.allowed).toBe(true);
    expect(decision.provider).toBe("groq");

    const allFailing = new ModerationService({
      providers: [failingPrimary],
      allowLocalRulesFallback: false,
    });
    await expect(allFailing.moderateMessage("Great cover drive!")).rejects.toBeInstanceOf(
      ModerationUnavailableError,
    );
  });
});
