# ADR-016: Shared AI Provider Abstraction & Fail-Closed Moderation

- **Status**: Accepted
- **Date**: 2026-12-25
- **Phase**: PHASE-09

## Decision

1. Centralize Gemini and Groq structured JSON adapters, timeouts, retries, circuit breakers, and concurrency limiters inside `@krikbuzz/ai`.
2. Fail **closed** (`503 MODERATION_UNAVAILABLE`) when all configured providers fail or when strict mode (`allowLocalRulesFallback: false`) is active without provider keys, ensuring unmoderated text never reaches public chat.
3. Keep all AI calls strictly outside the cricket delivery writer and WebSocket fan-out critical path.
