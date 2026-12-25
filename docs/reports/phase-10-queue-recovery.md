# PHASE-10 Queue Recovery & Reconciliation Evidence

- **Suite**: `packages/database/tests/integration/ai-reconciliation.test.ts` (`npm run test:ai:recovery`)
- **Verified Cases**:
  - Every `commitNextDelivery` atomically creates a `Commentary` row (`status: "pending"`) and an `ai_commentary` outbox intent.
  - `buildCommentaryFactPacket` preserves historical ball score after newer deliveries commit.
  - `persistCommentaryResult` conditionally skips overwriting already `"ready"` commentary.
  - `reconcileMissingAiWork` discovers and re-enqueues deleted/missed `ai_commentary` outbox intents.
