import {
  AiProviderError,
  type AiStructuredProvider,
  type AiStructuredRequest,
  type AiStructuredResponse,
} from "./provider.interface";

export class GroqProvider implements AiStructuredProvider {
  readonly name = "groq" as const;

  constructor(
    private readonly apiKey: string | undefined = process.env.GROQ_API_KEY,
    private readonly model: string = process.env.GROQ_MODEL || "openai/gpt-oss-20b",
  ) {}

  isConfigured(): boolean {
    return Boolean(this.apiKey && this.apiKey.trim().length > 0);
  }

  async generateJson(req: AiStructuredRequest): Promise<AiStructuredResponse> {
    if (!this.isConfigured()) {
      throw new AiProviderError("groq", "UNCONFIGURED", "GROQ_API_KEY is not configured.", false);
    }

    const start = Date.now();
    const timeoutMs = req.timeoutMs ?? 4000;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: this.model,
          temperature: req.temperature ?? 0,
          max_tokens: req.maxOutputTokens ?? 256,
          // gpt-oss reasoning otherwise consumes the whole output budget
          // (commentary allows 120 tokens) and Groq returns
          // json_validate_failed instead of the structured answer.
          ...(this.model.includes("gpt-oss") ? { reasoning_effort: "low" } : {}),
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: req.systemPrompt },
            { role: "user", content: req.userPrompt },
          ],
        }),
      });

      if (res.status === 429) {
        throw new AiProviderError("groq", "RATE_LIMIT", "Groq rate limit exceeded.", false);
      }
      if (!res.ok) {
        throw new AiProviderError(
          "groq",
          "UPSTREAM_ERROR",
          `Groq HTTP ${res.status}`,
          res.status >= 500,
        );
      }

      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const rawText = data.choices?.[0]?.message?.content ?? "";
      if (!rawText) {
        throw new AiProviderError("groq", "INVALID_JSON", "Empty Groq response.", true);
      }

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(rawText);
      } catch {
        throw new AiProviderError("groq", "INVALID_JSON", "Groq returned non-JSON output.", false);
      }

      return {
        provider: "groq",
        model: this.model,
        rawText,
        parsedJson,
        latencyMs: Date.now() - start,
      };
    } catch (err) {
      if (err instanceof AiProviderError) throw err;
      if (err instanceof Error && err.name === "AbortError") {
        throw new AiProviderError("groq", "TIMEOUT", `Groq timed out after ${timeoutMs}ms`, true);
      }
      throw new AiProviderError(
        "groq",
        "UPSTREAM_ERROR",
        err instanceof Error ? err.message : "Groq request failed",
        true,
      );
    } finally {
      clearTimeout(timer);
    }
  }
}
