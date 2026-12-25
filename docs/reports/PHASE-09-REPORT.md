# PHASE-09 Report — Shared AI Provider, Multilingual Moderation & Distributed Fan Chat

- **Date**: 2026-12-25
- **Status**: **IMPLEMENTED & LOCALLY VERIFIED** (Note: `.env` has no live `GEMINI_API_KEY` or `GROQ_API_KEY`, so AI provider fallback & fail-closed `503` were verified with deterministic/injected providers alongside live English/Hindi/Hinglish rule evaluation; live external Gemini/Groq API calls remain **NOT RUN** until keys are supplied).

## Implemented Components

- **Shared AI Package (`packages/ai/`)**: `GeminiProvider`, `GroqProvider`, `CircuitBreaker`, `ConcurrencyLimiter`, `withRetry`, `normalizeModerationText`, `ModerationService`, `ModerationUnavailableError`.
- **Database (`packages/database/src/services/chat.service.ts`)**: `createApprovedChatMessage`, `recordModerationOutcomeLog`, `listChatMessages`, `reportChatMessage`, `removeChatMessageAdmin` with atomic `chat` and `chat_removed` outbox events.
- **API (`apps/api/src/modules/chat/`)**:
  - `ChatRateLimitService`: atomic Redis Lua sliding window (`5` attempts / `10s` per `matchId:userId`) shared across `api-a` and `api-b`.
  - `POST /api/matches/:id/chat`, `GET /api/matches/:id/chat`, `POST /api/matches/:id/chat/:messageId/report`, `DELETE /api/matches/:id/chat/:messageId` (admin-only).
- **Web (`apps/web/src/features/chat/` + `apps/web/src/app/matches/[id]/chat/page.tsx`)**: Real-time chat stream, emoji picker, Enter/Shift+Enter + IME composing guard, unread jump-to-latest pill, `422` moderation banner, `429` cooldown timer, report & admin remove controls.

## Verification Evidence

- `npm run test:phase09`:
  - `ai` (`packages/ai/tests/moderation.test.ts`): 3/3 passed (leetspeak/zero-width normalization, English/Hinglish/Hindi abuse vs cricket terminology, provider fallback + fail-closed `503`).
  - `chat` (`apps/api/src/modules/chat/tests/chat-distributed.test.ts`): 1/1 passed (422 block, 5-in-10s shared sliding-window `429` across `api-a` + `api-b`, report, admin-only delete `403`/`200`).
- `npm run verify:phase09` against `http://127.0.0.1:8080`:
  - `/matches/demo/chat` & `/api/matches/demo/chat` HTTP 200, `ai:status` verified, Playwright `chat.e2e.spec.ts` passed (2.0s) with 0 Axe violations and screenshot in `docs/assets/phase-09/chat-moderation-desktop.png`.
- `npm run test:realtime:mixed`: 15 concurrent WS clients received `15/15` `sync_complete` and `120` `ball` events.
