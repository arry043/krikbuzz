# PHASE-11 Provider Outage & Deterministic Fallback

- **Suite**: `packages/ai/tests/ask-intent.test.ts`
- **Verified Behavior**: When primary (`gemini`) times out and no fallback provider is available, `AskIntentExtractor` falls back cleanly to `resolveDeterministicIntent` for supported English and Hindi questions (`TOP_SCORER`, `TOP_WICKET_TAKER`, `CHASE_EQUATION`, `REQUIRED_RUN_RATE`, `MATCH_SCORE`, `OVER_SUMMARY`, `LAST_DELIVERY`, `BOUNDARY_COUNT`, `EXTRAS_COUNT`, `PARTNERSHIP`).
