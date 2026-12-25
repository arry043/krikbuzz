# AI Providers & Resilience (`@krikbuzz/ai`)

## Architecture

`@krikbuzz/ai` provides a shared structured-JSON client abstraction (`AiStructuredProvider`) for:

- **Primary**: `GeminiProvider` (`gemini-2.5-flash` via Google Gemini REST API)
- **Secondary**: `GroqProvider` (`llama-3.1-8b-instant` via Groq OpenAI-compatible API)

## Resilience Controls

- Bounded request timeouts (`3500ms` default for moderation)
- Bounded retry (`withRetry`, 2 attempts on retryable `429`/`5xx`/timeout)
- Per-provider `CircuitBreaker` (opens after 3 consecutive failures for `15s`)
- Bounded concurrency (`ConcurrencyLimiter`)
- **Zero-secret exposure**: Keys (`GEMINI_API_KEY`, `GROQ_API_KEY`) live only in server/worker env, never in `NEXT_PUBLIC_*` or browser payloads.
