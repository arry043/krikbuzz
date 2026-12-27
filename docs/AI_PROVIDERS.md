# AI Providers & Resilience (`@krikbuzz/ai`)

## Architecture

`@krikbuzz/ai` provides a shared structured-JSON client abstraction (`AiStructuredProvider`) for:

- **Primary**: `GeminiProvider` (`gemini-3.5-flash-lite` by default, override with `GEMINI_MODEL`, via Google Gemini REST API)
- **Secondary**: `GroqProvider` (`openai/gpt-oss-20b` by default, override with `GROQ_MODEL`, via Groq OpenAI-compatible API)
- **Moderation fallback**: local deterministic rules only when `MODERATION_ALLOW_LOCAL_RULES=true`; the default is `false` (fail closed)

## Resilience Controls

- Bounded request timeouts (`3500ms` default for moderation)
- Bounded retry (`withRetry`, at most two attempts on transient 5xx or timeout, with immediate failover on commentary timeout)
- Per-provider `CircuitBreaker` (opens after 3 consecutive failures for `15s`, immediately for 60s on HTTP 429 with no retry)
- Bounded concurrency (`ConcurrencyLimiter`)
- **Zero-secret exposure**: Keys (`GEMINI_API_KEY`, `GROQ_API_KEY`) live only in server/worker env, never in `NEXT_PUBLIC_*` or browser payloads.

Each provider call including a retry reserves Redis daily request and estimated token capacity. Moderation reserves 300 input and 160 output tokens per attempt. Estimates are not billing data. Breakers are process and service local. Ask resolves live roles and the last six attempts from the recorded snapshot and ledger without a model. A deterministic line is not validated AI commentary.

Only a complete and internally consistent verdict can approve chat. Unknown or conflicting classifications fail over, then fail closed in strict mode. Completed AI records skip regeneration. Per-ball and per-innings PostgreSQL advisory locks serialize persistence and event creation, without holding locks across network calls. A later validated summary replacing fallback uses a distinct upgrade event key. The public summary status ready means content is available. Use stored model and evidence to determine whether a provider generated it.
