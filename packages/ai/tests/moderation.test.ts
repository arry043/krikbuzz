import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AiProviderError,
  GeminiProvider,
  GroqProvider,
  ModerationService,
  ModerationUnavailableError,
  normalizeModerationText,
  type AiStructuredProvider,
} from "../src/index";

describe("AI Moderation & Multilingual Normalization (MOD-01..MOD-15)", () => {
  afterEach(() => {
    delete process.env.MODERATION_ALLOW_LOCAL_RULES;
    vi.unstubAllGlobals();
  });

  it("fails closed by default and only uses local rules when explicitly enabled", async () => {
    delete process.env.MODERATION_ALLOW_LOCAL_RULES;
    await expect(
      new ModerationService({ providers: [] }).moderateMessage("Great cover drive!"),
    ).rejects.toBeInstanceOf(ModerationUnavailableError);
    process.env.MODERATION_ALLOW_LOCAL_RULES = "true";
    const decision = await new ModerationService({ providers: [] }).moderateMessage(
      "Great cover drive!",
    );
    expect(decision.allowed).toBe(true);
    expect(decision.provider).toBe("local_rules");
  });

  it("uses current Gemini and Groq model defaults", async () => {
    const calls: Array<{ url: string; body: string }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init: { body: string }) => {
        calls.push({ url: String(url), body: init.body });
        return {
          ok: true,
          status: 200,
          json: async () => ({
            candidates: [{ content: { parts: [{ text: '{"allowed":true}' }] } }],
            choices: [{ message: { content: '{"allowed":true}' } }],
          }),
        };
      }),
    );
    const req = { systemPrompt: "s", userPrompt: "u" };
    const gemini = await new GeminiProvider("test-key").generateJson(req);
    const groq = await new GroqProvider("test-key").generateJson(req);
    expect(gemini.model).toBe("gemini-3.5-flash-lite");
    expect(calls[0]?.url).toContain("gemini-3.5-flash-lite");
    expect(groq.model).toBe("openai/gpt-oss-20b");
    expect(calls[1]?.body).toContain("openai/gpt-oss-20b");
    expect(calls[1]?.body).toContain('"reasoning_effort":"low"');
  });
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

it.each([
  "Buy now https://spam.example",
  "ＦＲＥＥ bonus t.me/deals",
  "अभी खरीदें www.spam.example",
  "Join karo https://spam.example",
])("MOD-028 rejects promotion %s", async (text) => {
  const service = new ModerationService({ providers: [] });
  expect(await service.moderateMessage(text)).toMatchObject({ allowed: false, category: "spam" });
});
it("fails closed without repeated fetches during 429 cooldown", async () => {
  const fetcher = vi.fn(async () => new Response("", { status: 429 }));
  vi.stubGlobal("fetch", fetcher);
  try {
    const provider = new GroqProvider("fixture");
    const service = new ModerationService({
      providers: [provider],
      allowLocalRulesFallback: false,
    });
    for (const text of ["Nice shot", "What a catch"])
      await expect(service.moderateMessage(text)).rejects.toBeInstanceOf(
        ModerationUnavailableError,
      );
    expect(fetcher).toHaveBeenCalledTimes(1);
  } finally {
    vi.unstubAllGlobals();
  }
});

it.each([
  { allowed: true },
  { allowed: true, category: "spam", severity: "high", language: "hi", reason: "spam" },
])("MOD-033 treats malformed or contradictory approvals as unavailable", async (parsedJson) => {
  const providers: AiStructuredProvider[] = (["gemini", "groq"] as const).map((name) => ({
    name,
    isConfigured: () => true,
    generateJson: async () => ({
      provider: name,
      model: "fixture",
      rawText: JSON.stringify(parsedJson),
      parsedJson,
      latencyMs: 1,
    }),
  }));
  const service = new ModerationService({ providers, allowLocalRulesFallback: false });
  await expect(service.moderateMessage("Nice timing")).rejects.toBeInstanceOf(
    ModerationUnavailableError,
  );
});
