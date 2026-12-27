import type { AiBudgetService } from "../budgets/budget.service";
import { GeminiProvider } from "../providers/gemini.provider";
import { GroqProvider } from "../providers/groq.provider";
import { AiProviderError, type AiStructuredProvider } from "../providers/provider.interface";
import { CircuitBreaker, ConcurrencyLimiter, withRetry } from "../resilience/resilience";
import {
  ModerationUnavailableError,
  parseModerationModelOutput,
  type ModerationDecision,
} from "./moderation.schema";
import { normalizeModerationText } from "./normalization";

// Multilingual severe abuse patterns (English, Hinglish, Devanagari Hindi)
// Carefully scoped so cricket terms (six, ball, hit, duck, maiden, yorker, kill the chase) are never flagged.
const ENGLISH_ABUSE_WORDS = [
  "fuck",
  "fucking",
  "motherfucker",
  "bitch",
  "asshole",
  "bastard",
  "cunt",
  "whore",
  "slut",
  "dickhead",
  "retard",
  "faggot",
  "nigger",
  "kys",
];

const HINGLISH_ABUSE_WORDS = [
  "madarchod",
  "behenchod",
  "bhenchod",
  "bhosdike",
  "bhosdi",
  "chutiya",
  "chutiye",
  "gaandu",
  "gandu",
  "harami",
  "kamina",
  "kaminey",
  "randi",
  "lodu",
  "lauda",
  "lawde",
  "mc",
  "bc",
];

const HINDI_DEVANAGARI_ABUSE = ["मादरचोद", "बहनचोद", "चूतिया", "भोसड़ी", "गांडू", "हरामी", "रंडी"];

const MODERATION_SYSTEM_PROMPT = `You are a strict live-sports chat moderator for Krikbuzz Live (cricket match chat).
Evaluate the fan message for:
1. Profanity, slurs, sexual harassment, hate speech, threats, or severe abuse in English, Hindi (Devanagari), or Hinglish (Romanized Hindi).
2. Reject repeated spam, scams and unwanted promotions. Allow ordinary cricket discussion.
3. Allow enthusiastic cricket banter ("What a six!", "Kohli on fire!", "Bowler destroyed that stump", "Kill the chase!", "Wah kya shot hai bhai!").
Use clean and none only for approvals. For rejection supply a non-clean category and severity low, medium or high. Give a short reason and language code.
Respond ONLY with JSON:
{"allowed": boolean, "severity": "none"|"low"|"medium"|"high", "category": "clean"|"profanity"|"harassment"|"hate_speech"|"spam"|"self_harm", "language": string, "reason": string}`;

export interface ModerationServiceOptions {
  providers?: AiStructuredProvider[];
  allowLocalRulesFallback?: boolean;
  budget?: AiBudgetService;
  timeoutMs?: number;
  maxConcurrent?: number;
}

export class ModerationService {
  private readonly providers: AiStructuredProvider[];
  private readonly breakers = new Map<string, CircuitBreaker>();
  private readonly limiter: ConcurrencyLimiter;
  private readonly allowLocalRulesFallback: boolean;
  private readonly timeoutMs: number;

  constructor(private readonly options: ModerationServiceOptions = {}) {
    this.providers = options.providers ?? [new GeminiProvider(), new GroqProvider()];
    this.allowLocalRulesFallback =
      options.allowLocalRulesFallback ?? process.env.MODERATION_ALLOW_LOCAL_RULES === "true";
    this.timeoutMs = options.timeoutMs ?? 3500;
    this.limiter = new ConcurrencyLimiter(options.maxConcurrent ?? 10);

    for (const p of this.providers) {
      this.breakers.set(p.name, new CircuitBreaker(3, 15_000));
    }
  }

  private checkDeterministicAbuse(text: string): ModerationDecision | null {
    const start = Date.now();
    const { cleaned, compact } = normalizeModerationText(text);
    const plain = text
      .normalize("NFKC")
      .replace(/[\u200B-\u200D\uFEFF\u00AD]/g, "")
      .toLowerCase();
    if (
      /(?:https?:\/\/|www\.|\b(?:t\.me|bit\.ly|wa\.me)\/)/.test(plain) &&
      /\b(?:buy|join|bonus|promo|discount|casino|betting|earn|subscribe|free|offer|click|signup|karo)\b|खरीद|कमाए|ऑफर/.test(
        plain,
      )
    ) {
      return {
        allowed: false,
        severity: "medium",
        category: "spam",
        language: "und",
        reason: "Promotional links are not allowed.",
        provider: "local_rules",
        latencyMs: Date.now() - start,
      };
    }
    const tokens = new Set(cleaned.split(/[^a-z0-9]+/).filter(Boolean));

    for (const word of ENGLISH_ABUSE_WORDS) {
      if (tokens.has(word) || (word.length >= 4 && compact.includes(word))) {
        return {
          allowed: false,
          severity: "high",
          category: "profanity",
          language: "en",
          reason: "Message contains prohibited abusive language.",
          provider: "local_rules",
          latencyMs: Date.now() - start,
        };
      }
    }

    for (const word of HINGLISH_ABUSE_WORDS) {
      const hit = word.length <= 2 ? tokens.has(word) : tokens.has(word) || compact.includes(word);
      if (hit) {
        return {
          allowed: false,
          severity: "high",
          category: "profanity",
          language: "hi-Latn",
          reason: "Message contains prohibited abusive language.",
          provider: "local_rules",
          latencyMs: Date.now() - start,
        };
      }
    }

    for (const term of HINDI_DEVANAGARI_ABUSE) {
      if (text.includes(term) || cleaned.includes(term)) {
        return {
          allowed: false,
          severity: "high",
          category: "profanity",
          language: "hi",
          reason: "Message contains prohibited abusive language.",
          provider: "local_rules",
          latencyMs: Date.now() - start,
        };
      }
    }

    return null;
  }

  async moderateMessage(text: string): Promise<ModerationDecision> {
    const start = Date.now();
    const ruleHit = this.checkDeterministicAbuse(text);
    if (ruleHit) {
      return ruleHit;
    }

    const configured = this.providers.filter((p) => p.isConfigured());
    if (configured.length === 0) {
      if (this.allowLocalRulesFallback) {
        return {
          allowed: true,
          severity: "none",
          category: "clean",
          language: "unknown",
          reason: "Approved by deterministic local moderation rules.",
          provider: "local_rules",
          latencyMs: Date.now() - start,
        };
      }
      throw new ModerationUnavailableError("No AI moderation provider is configured.");
    }

    return this.limiter.run(async () => {
      let lastError: unknown;
      for (const provider of configured) {
        const breaker = this.breakers.get(provider.name) ?? new CircuitBreaker();
        if (breaker.isOpen()) {
          continue;
        }
        try {
          const response = await withRetry(
            async () => {
              await this.options.budget?.reserve(300, 160);
              return provider.generateJson({
                systemPrompt: MODERATION_SYSTEM_PROMPT,
                userPrompt: `Moderate this fan chat message:\n"""${text}"""`,
                temperature: 0,
                maxOutputTokens: 160,
                timeoutMs: this.timeoutMs,
              });
            },
            {
              maxAttempts: 2,
              shouldRetry: (err) => err instanceof AiProviderError && err.retryable,
            },
          );

          const parsed = parseModerationModelOutput(
            response.parsedJson,
            response.provider,
            response.latencyMs,
          );
          if (!parsed) {
            breaker.recordFailure();
            continue;
          }
          breaker.recordSuccess();
          return parsed;
        } catch (err) {
          lastError = err;
          if (err instanceof AiProviderError && err.code === "RATE_LIMIT") breaker.coolDown();
          else breaker.recordFailure();
        }
      }

      if (this.allowLocalRulesFallback) {
        return {
          allowed: true,
          severity: "none",
          category: "clean",
          language: "unknown",
          reason: "Approved by fallback local moderation rules.",
          provider: "local_rules",
          latencyMs: Date.now() - start,
        };
      }

      throw new ModerationUnavailableError(
        lastError instanceof Error
          ? `Moderation providers failed: ${lastError.message}`
          : "All moderation providers are unavailable.",
      );
    });
  }
}
