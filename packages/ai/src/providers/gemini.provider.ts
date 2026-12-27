import {
  AiProviderError,
  type AiStructuredProvider,
  type AiStructuredRequest,
  type AiStructuredResponse,
} from "./provider.interface";

export class GeminiProvider implements AiStructuredProvider {
  readonly name = "gemini" as const;

  constructor(
    private readonly apiKey: string | undefined = process.env.GEMINI_API_KEY,
    private readonly model: string = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
  ) {}

  isConfigured(): boolean {
    return Boolean(this.apiKey && this.apiKey.trim().length > 0);
  }

  async generateJson(req: AiStructuredRequest): Promise<AiStructuredResponse> {
    if (!this.isConfigured()) {
      throw new AiProviderError(
        "gemini",
        "UNCONFIGURED",
        "GEMINI_API_KEY is not configured.",
        false,
      );
    }

    const start = Date.now();
    const timeoutMs = req.timeoutMs ?? 4000;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent?key=${encodeURIComponent(this.apiKey!)}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: req.systemPrompt }] },
          contents: [{ role: "user", parts: [{ text: req.userPrompt }] }],
          generationConfig: {
            temperature: req.temperature ?? 0,
            maxOutputTokens: req.maxOutputTokens ?? 256,
            responseMimeType: "application/json",
          },
        }),
      });

      if (res.status === 429) {
        throw new AiProviderError("gemini", "RATE_LIMIT", "Gemini rate limit exceeded.", false);
      }
      if (!res.ok) {
        throw new AiProviderError(
          "gemini",
          "UPSTREAM_ERROR",
          `Gemini HTTP ${res.status}`,
          res.status >= 500,
        );
      }

      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
      if (!rawText) {
        throw new AiProviderError("gemini", "INVALID_JSON", "Empty Gemini response.", true);
      }

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(rawText);
      } catch {
        throw new AiProviderError(
          "gemini",
          "INVALID_JSON",
          "Gemini returned non-JSON output.",
          false,
        );
      }

      return {
        provider: "gemini",
        model: this.model,
        rawText,
        parsedJson,
        latencyMs: Date.now() - start,
      };
    } catch (err) {
      if (err instanceof AiProviderError) throw err;
      if (err instanceof Error && err.name === "AbortError") {
        throw new AiProviderError(
          "gemini",
          "TIMEOUT",
          `Gemini timed out after ${timeoutMs}ms`,
          true,
        );
      }
      throw new AiProviderError(
        "gemini",
        "UPSTREAM_ERROR",
        err instanceof Error ? err.message : "Gemini request failed",
        true,
      );
    } finally {
      clearTimeout(timer);
    }
  }
}
