import { AiBudgetExceededError, type AiBudgetService } from "../budgets/budget.service";
import { GeminiProvider } from "../providers/gemini.provider";
import { GroqProvider } from "../providers/groq.provider";
import { AiProviderError, type AiStructuredProvider } from "../providers/provider.interface";
import { CircuitBreaker, withRetry } from "../resilience/resilience";
import {
  parseCommentaryModelOutput,
  validateCommentaryOutput,
  type CommentaryFactPacket,
} from "./commentary.schema";
import { buildDeterministicBallLine } from "./deterministic";

const COMMENTARY_SYSTEM_PROMPT = `You are a concise, factual cricket commentator for Krikbuzz Live.
Write ONE natural commentary sentence (10-28 words) describing ONLY the exact delivery facts provided.
Rules:
- Never invent shot direction, bowling speed, pitch conditions, crowd reaction, or player names not in the facts.
- Never contradict batRuns, extraType, isWicket, or scoreAfter.
- No HTML, no markdown, no code fences.
Respond ONLY with JSON: {"schemaVersion": 1, "text": "..."}`;

export interface CommentaryGenerationResult {
  line: string;
  status: "ready" | "fallback";
  method: "ai" | "deterministic_fallback";
  provider: "gemini" | "groq" | "deterministic";
  model: string;
  validator: string;
  attempts: number;
  validationFailures: string[];
}

export class CommentaryGeneratorService {
  private readonly providers: AiStructuredProvider[];
  private readonly breakers = new Map<string, CircuitBreaker>();
  private readonly timeoutMs: number;

  constructor(
    private readonly budget?: AiBudgetService,
    options: { providers?: AiStructuredProvider[]; timeoutMs?: number } = {},
  ) {
    this.providers = options.providers ?? [new GeminiProvider(), new GroqProvider()];
    this.timeoutMs = options.timeoutMs ?? Number(process.env.AI_COMMENTARY_TIMEOUT_MS || 8000);
    for (const p of this.providers) {
      this.breakers.set(p.name, new CircuitBreaker(3, 15_000));
    }
  }

  async generate(facts: CommentaryFactPacket): Promise<CommentaryGenerationResult> {
    const fallbackLine = buildDeterministicBallLine(facts);
    const configured = this.providers.filter((p) => p.isConfigured());
    if (configured.length === 0) {
      return {
        line: fallbackLine,
        status: "fallback",
        method: "deterministic_fallback",
        provider: "deterministic",
        model: "deterministic-v1",
        validator: "commentary-validator-v1",
        attempts: 0,
        validationFailures: [],
      };
    }

    let attempts = 0;
    const validationFailures: string[] = [];

    for (const provider of configured) {
      const breaker = this.breakers.get(provider.name) ?? new CircuitBreaker();
      if (breaker.isOpen()) continue;

      for (let correctionTry = 0; correctionTry < 2; correctionTry++) {
        let dateKey: string | null = null;
        try {
          attempts += 1;

          const correctionHint =
            correctionTry > 0
              ? `\nPrevious output contradicted the authoritative delivery facts (${validationFailures[validationFailures.length - 1] ?? "mismatch"}). Use ONLY the provided facts.`
              : "";

          const res = await withRetry(
            async () => {
              if (this.budget) {
                dateKey = await this.budget.reserve(260, 45);
              }
              return provider.generateJson({
                systemPrompt: COMMENTARY_SYSTEM_PROMPT,
                userPrompt: `Delivery facts:\n${JSON.stringify(facts)}${correctionHint}`,
                temperature: 0.2,
                maxOutputTokens: 120,
                timeoutMs: this.timeoutMs,
              });
            },
            {
              maxAttempts: 2,
              shouldRetry: (err) =>
                err instanceof AiProviderError && err.retryable && err.code !== "TIMEOUT",
            },
          );

          if (this.budget && dateKey) {
            await this.budget.reconcile(
              dateKey,
              260,
              45,
              Math.ceil(JSON.stringify(facts).length / 4) + 80,
              Math.ceil(res.rawText.length / 4),
            );
          }

          const parsed = parseCommentaryModelOutput(res.parsedJson);
          if (!parsed) {
            validationFailures.push("invalid_schema");
            continue;
          }

          const check = validateCommentaryOutput(parsed, facts);
          if (!check.valid) {
            validationFailures.push(check.category ?? "validation_failed");
            continue;
          }

          breaker.recordSuccess();
          return {
            line: parsed.text,
            status: "ready",
            method: "ai",
            provider: res.provider,
            model: res.model,
            validator: "commentary-validator-v1",
            attempts,
            validationFailures,
          };
        } catch (err) {
          if (err instanceof AiBudgetExceededError) {
            return {
              line: fallbackLine,
              status: "fallback",
              method: "deterministic_fallback",
              provider: "deterministic",
              model: "deterministic-v1",
              validator: "budget-exhausted-v1",
              attempts,
              validationFailures: [...validationFailures, "budget_exhausted"],
            };
          }
          if (err instanceof AiProviderError && err.code === "RATE_LIMIT") breaker.coolDown();
          else breaker.recordFailure();
          break; // Move to next fallback provider
        }
      }
    }

    return {
      line: fallbackLine,
      status: "fallback",
      method: "deterministic_fallback",
      provider: "deterministic",
      model: "deterministic-v1",
      validator: "commentary-validator-v1",
      attempts,
      validationFailures,
    };
  }
}
