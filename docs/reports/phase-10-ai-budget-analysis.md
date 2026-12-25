# PHASE-10 AI Usage & Budget Analysis

- **Workload Model (2.5s cadence)**: `86,400 / 2.5 = 34,560` delivery attempts/day (`1,036,800` / 30 days).
- **Illustrative Token Formula**: At ~260 input + ~45 output tokens per commentary request, `34,560` requests/day = `~8.99M` input tokens/day + `~1.56M` output tokens/day (plus retries/summaries/moderation/Ask).
- **Enforcement (`AiBudgetService`)**: Atomic Redis `INCRBY`/`DECRBY` on `ai:budget:<YYYY-MM-DD>:{requests,input_tokens,output_tokens}` shared across `worker` and `api`. Budget exhaustion triggers `AiBudgetExceededError` -> `deterministic_fallback` without interrupting scoring.
