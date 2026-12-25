# PHASE-11 Voice Verification

- **Unit Suite (`apps/web/tests/unit/voice.test.ts`)**: `formatCricketSpeechText` verified (`142/3` -> `142 runs for 3 wickets`, `14.4 overs` -> `14 overs and 4 balls`, `RRR` -> `required run rate`).
- **Automated Browser E2E (`tests/e2e/ask-voice.e2e.spec.ts`)**: Verified capability detection, unsupported-browser text fallback, typed English & Hindi questions, refusal UI, and Axe accessibility.
- **Pending Manual Device Verification**: Real microphone + speaker verification on desktop Chrome and mobile browsers should be executed manually before final submission.
