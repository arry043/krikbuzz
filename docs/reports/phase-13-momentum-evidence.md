# PHASE-13 Momentum & Turning Point Evidence

- `computeRollingMomentum` anchors each window at the 12th-most-recent legal delivery (`legalAttemptIndices[len - 12]`), summing runs and wickets across all legal and illegal attempts within that span.
- Windows with `< 12` legal deliveries are explicitly flagged `partial: true`.
- `selectVerifiedTurningPoint` ranks completed high-scoring overs (`>= 12` runs), largest verified scoring-rate surge (`>= 6` legal balls), and committed wickets deterministically without LLM fabrication.
