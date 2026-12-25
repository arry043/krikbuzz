# ADR-018: Multilingual English, Hindi & Hinglish Chat Moderation

- **Status**: Accepted
- **Date**: 2026-12-25
- **Phase**: PHASE-09

## Decision

Combine NFKC + zero-width stripping + leetspeak + repeated-char normalization (`normalizeModerationText`) with a targeted English, Hinglish, and Devanagari Hindi abuse pre-check and structured LLM moderation prompt that explicitly permits cricket terminology (`six`, `maiden`, `yorker`, `kill the chase`).
