# AI Providers & Resilience (`@krikbuzz/ai`)

## Architecture

`@krikbuzz/ai` provides a shared structured-JSON client abstraction (`AiStructuredProvider`) for:

- **Primary**: `GeminiProvider` (`gemini-3.5-flash-lite` by default, override with `GEMINI_MODEL`, via Google Gemini REST API)
- **Secondary**: `GroqProvider` (`openai/gpt-oss-20b` by default, override with `GROQ_MODEL`, via Groq OpenAI-compatible API)
- **Moderation fallback**: local deterministic rules only when `MODERATION_ALLOW_LOCAL_RULES=true`; the default is `false` (fail closed)

## Resilience Controls

- Bounded request timeouts (`3500ms` default for moderation)
- Bounded retry (`withRetry`, 2 attempts on retryable `429`/`5xx`/timeout)
- Per-provider `CircuitBreaker` (opens after 3 consecutive failures for `15s`)
- Bounded concurrency (`ConcurrencyLimiter`)
- **Zero-secret exposure**: Keys (`GEMINI_API_KEY`, `GROQ_API_KEY`) live only in server/worker env, never in `NEXT_PUBLIC_*` or browser payloads.
