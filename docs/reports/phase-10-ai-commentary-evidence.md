# PHASE-10 AI Commentary Evidence

- **Suite**: `packages/ai/tests/commentary-summary.test.ts` (`npm run test:ai:commentary`)
- **Verified Rules**:
  - Rejects fabricated sixes on dot balls, false wickets, score mismatches (`145/2` vs `142/3`), and unverified player names.
  - Bounded correction retry on invalid model output (`validationFailures` recorded) and failover from timed-out primary (`gemini`) to secondary (`groq`).
  - Truthful `deterministic_fallback` when providers are unconfigured or budget is exhausted.
