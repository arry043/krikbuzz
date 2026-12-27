import { AiBudgetExceededError, type AiBudgetService } from "../budgets/budget.service";
import { GeminiProvider } from "../providers/gemini.provider";
import { GroqProvider } from "../providers/groq.provider";
import { AiProviderError, type AiStructuredProvider } from "../providers/provider.interface";
import { CircuitBreaker, withRetry } from "../resilience/resilience";
import {
  parseSummaryModelOutput,
  validateInningsSummaryOutput,
  type InningsEvidencePacket,
  type ValidatedSummaryHighlight,
} from "./summary.schema";

const SUMMARY_SYSTEM_PROMPT = `You are a factual cricket analyst for Krikbuzz Live.
Using ONLY the provided innings evidence packet and highlight candidates:
1. Write a concise innings summary paragraph (35-80 words).
2. Select EXACTLY THREE distinct candidateId values from evidence.candidates and write one crisp highlight sentence (8-25 words) for each.
Rules:
- Never invent candidateIds, player names, milestones, or statistics.
- Never contradict chaseOutcome or totalRuns/totalWickets.
- No HTML, no markdown, no code fences.
Respond ONLY with JSON:
{"schemaVersion":1,"paragraph":"...","highlights":[{"candidateId":"...","text":"..."},{"candidateId":"...","text":"..."},{"candidateId":"...","text":"..."}]}`;

export interface InningsSummaryGenerationResult {
  paragraph: string;
  highlights: ValidatedSummaryHighlight[];
  status: "ready" | "fallback";
  method: "ai" | "deterministic_fallback";
  provider: "gemini" | "groq" | "deterministic";
  model: string;
  validator: string;
  attempts: number;
  validationFailures: string[];
}

export function buildDeterministicInningsSummary(evidence: InningsEvidencePacket): {
  paragraph: string;
  highlights: ValidatedSummaryHighlight[];
} {
  const topBatterNote = evidence.topBatter
    ? ` ${evidence.topBatter.name} led the batting with ${evidence.topBatter.runs} runs off ${evidence.topBatter.balls} balls.`
    : "";
  const bestBowlerNote = evidence.bestBowler
    ? ` ${evidence.bestBowler.name} returned ${evidence.bestBowler.wickets}/${evidence.bestBowler.runsConceded} (${evidence.bestBowler.overs} overs).`
    : "";

  let chaseNote = "";
  if (evidence.innings === 2 && evidence.target !== null) {
    if (evidence.chaseOutcome === "won") {
      chaseNote = ` They successfully chased the target of ${evidence.target}.`;
    } else if (evidence.chaseOutcome === "tied") {
      chaseNote = ` The chase finished level against the target of ${evidence.target}.`;
    } else {
      chaseNote = ` They finished at ${evidence.totalRuns}/${evidence.totalWickets} chasing ${evidence.target}.`;
    }
  }

  const paragraph =
    `${evidence.battingTeamName} posted ${evidence.totalRuns}/${evidence.totalWickets} in ${evidence.oversDisplay} overs against ${evidence.bowlingTeamName}.${topBatterNote}${bestBowlerNote}${chaseNote}`.trim();

  const picked = evidence.candidates.slice(0, 3).map((c) => ({
    candidateId: c.candidateId,
    category: c.category,
    text: c.factText,
    ballSeqs: c.ballSeqs,
  }));

  return { paragraph, highlights: picked };
}

export class InningsSummaryGeneratorService {
  private readonly providers: AiStructuredProvider[];
  private readonly breakers = new Map<string, CircuitBreaker>();
  private readonly timeoutMs: number;

  constructor(
    private readonly budget?: AiBudgetService,
    options: { providers?: AiStructuredProvider[]; timeoutMs?: number } = {},
  ) {
    this.providers = options.providers ?? [new GeminiProvider(), new GroqProvider()];
    this.timeoutMs = options.timeoutMs ?? Number(process.env.AI_SUMMARY_TIMEOUT_MS || 15000);
    for (const p of this.providers) {
      this.breakers.set(p.name, new CircuitBreaker(3, 15_000));
    }
  }

  async generate(evidence: InningsEvidencePacket): Promise<InningsSummaryGenerationResult> {
    const fallback = buildDeterministicInningsSummary(evidence);
    const configured = this.providers.filter((p) => p.isConfigured());
    if (configured.length === 0 || evidence.candidates.length < 3) {
      return {
        paragraph: fallback.paragraph,
        highlights: fallback.highlights,
        status: "fallback",
        method: "deterministic_fallback",
        provider: "deterministic",
        model: "deterministic-v1",
        validator: "summary-validator-v1",
        attempts: 0,
        validationFailures: evidence.candidates.length < 3 ? ["insufficient_candidates"] : [],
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
              ? `\nPrevious output failed validation (${validationFailures[validationFailures.length - 1] ?? "invalid"}). Select EXACTLY 3 distinct candidateIds from evidence.candidates.`
              : "";

          const res = await withRetry(
            async () => {
              if (this.budget) {
                dateKey = await this.budget.reserve(550, 140);
              }
              return provider.generateJson({
                systemPrompt: SUMMARY_SYSTEM_PROMPT,
                userPrompt: `Innings evidence:\n${JSON.stringify(evidence)}${correctionHint}`,
                temperature: 0.2,
                maxOutputTokens: 320,
                timeoutMs: this.timeoutMs,
              });
            },
            {
              maxAttempts: 2,
              shouldRetry: (err) => err instanceof AiProviderError && err.retryable,
            },
          );

          if (this.budget && dateKey) {
            await this.budget.reconcile(
              dateKey,
              550,
              140,
              Math.ceil(JSON.stringify(evidence).length / 4) + 120,
              Math.ceil(res.rawText.length / 4),
            );
          }

          const parsed = parseSummaryModelOutput(res.parsedJson);
          if (!parsed) {
            validationFailures.push("invalid_schema");
            continue;
          }

          const check = validateInningsSummaryOutput(parsed, evidence);
          if (!check.valid || !check.resolvedHighlights) {
            validationFailures.push(check.category ?? "validation_failed");
            continue;
          }

          breaker.recordSuccess();
          return {
            paragraph: parsed.paragraph,
            highlights: check.resolvedHighlights,
            status: "ready",
            method: "ai",
            provider: res.provider,
            model: res.model,
            validator: "summary-validator-v1",
            attempts,
            validationFailures,
          };
        } catch (err) {
          if (err instanceof AiBudgetExceededError) {
            return {
              paragraph: fallback.paragraph,
              highlights: fallback.highlights,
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
          break;
        }
      }
    }

    return {
      paragraph: fallback.paragraph,
      highlights: fallback.highlights,
      status: "fallback",
      method: "deterministic_fallback",
      provider: "deterministic",
      model: "deterministic-v1",
      validator: "summary-validator-v1",
      attempts,
      validationFailures,
    };
  }
}
