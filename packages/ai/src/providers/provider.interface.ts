export interface AiStructuredRequest {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
}

export interface AiStructuredResponse {
  provider: "gemini" | "groq";
  model: string;
  rawText: string;
  parsedJson: unknown;
  latencyMs: number;
}

export class AiProviderError extends Error {
  constructor(
    public readonly provider: string,
    public readonly code:
      "UNCONFIGURED" | "TIMEOUT" | "RATE_LIMIT" | "UPSTREAM_ERROR" | "INVALID_JSON",
    message: string,
    public readonly retryable: boolean = false,
  ) {
    super(message);
    this.name = "AiProviderError";
  }
}

export interface AiStructuredProvider {
  readonly name: "gemini" | "groq";
  isConfigured(): boolean;
  generateJson(req: AiStructuredRequest): Promise<AiStructuredResponse>;
}
