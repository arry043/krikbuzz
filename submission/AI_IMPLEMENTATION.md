# What the models do

Gemini (`gemini-3.5-flash-lite`) and Groq (`openai/gpt-oss-20b`) provide structured output. The Groq adapter requests low reasoning effort. Requests have timeouts and budgets. A 429 opens the affected local breaker for 60 seconds.

- **Ask** uses intent classification and allowlisted database queries in a repeatable-read transaction. Live roles and the six most recent attempts use deterministic routing. A request for a future score is refused.
- **Commentary** uses the stored delivery. Validation checks the proposed line against the facts. The worker can attach a factual fallback when generation fails.
- **Summaries** use innings-specific candidates with delivery references. The worker asks for three distinct selections and retries invalid output. Ready in the public response means the content can be displayed. Stored model metadata distinguishes generated text from fallback.
- **Chat** checks normalized language and promotional links before classification. Strict mode rejects invalid verdicts and withholds unverified messages.

Quota outages affect the experience. See the [release evidence](../KRikbuzz-Final-Release-Report.md) and [provider controls](../docs/AI_PROVIDERS.md).
