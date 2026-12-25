# ADR-021: Grounded Ask the Match & Optional Voice Interaction

- **Status**: Accepted
- **Date**: 2026-12-25
- **Phase**: PHASE-11

## Decision

1. Separate natural-language intent extraction (`AskIntentExtractor` with injection pre-screen and deterministic English/Hindi fallback) from statistical execution (`executeGroundedAskQuery` inside a `RepeatableRead` transaction).
2. Prohibit model-generated SQL and LLM-generated numbers; render all numerical answers deterministically from verified database snapshots (`sourceSeq`), reporting ties accurately (`joint top scorers`, `share the lead`).
3. Keep `POST /api/matches/:id/ask` compliant with `AskQuestionResponseSchema` (`{ answer }`) while exposing `X-Ask-Intent`, `X-Ask-Source-Seq`, `X-Ask-Cycle-Id`, `X-Ask-As-Of`, and `X-Ask-Function` headers, and persist `AskHistory` privately for authenticated users only.
4. Implement optional Web Speech API voice input (`en-IN`, `hi-IN`) and cricket-aware `speechSynthesis` playback in `useVoiceAsk` with explicit user activation, session-generation cancellation guards, and full text fallback.
