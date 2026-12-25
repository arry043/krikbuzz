# PHASE-09 Moderation Evaluation

- **Test Suite**: `packages/ai/tests/moderation.test.ts` (`npm run test:ai`)
- **Evaluated Categories**:
  - Clean cricket banter (English & Hinglish): `"What a six by Rohit Sharma!"`, `"Bumrah yorker! Kill the chase India!"`, `"Wah kya shot hai bhai, 6 runs!"`, `"Maiden over incoming, tight bowling!"` -> `allowed: true`.
  - Abusive content (English, obfuscated leetspeak + zero-width, Hinglish, Devanagari Hindi) -> `allowed: false` (`422 MESSAGE_BLOCKED`).
  - Injected Gemini timeout -> automatic Groq fallback (`provider: "groq"`).
  - All providers failing with `allowLocalRulesFallback: false` -> `ModerationUnavailableError` (`503 MODERATION_UNAVAILABLE`).
- **Live Provider Caveat**: `GEMINI_API_KEY` and `GROQ_API_KEY` are unset in local `.env`; live external LLM API calls were not executed.
