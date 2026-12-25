# PHASE-10 Innings Summary Evidence

- **Suite**: `packages/ai/tests/commentary-summary.test.ts` (`npm run test:ai:summaries`)
- **Verified Rules**:
  - Rejects 2-highlight and 4-highlight outputs, duplicate `candidateId`/category selections, and chase-outcome contradictions.
  - Resolves authoritative `ballSeqs` strictly from `InningsEvidencePacket.candidates`.
  - Binds summaries to `innings_id` + `cycle_id` for historical cycle isolation.
