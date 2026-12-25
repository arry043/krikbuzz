# PHASE-11 Statistical Oracle Verification

- **Suite**: `apps/api/src/modules/ask/tests/ask-oracle.test.ts` (`npm run test:ask:oracle`)
- **Verified Fixture**:
  - Joint top scorers (`50` and `50`) -> `"joint top scorers with 50 runs each"`.
  - Joint wicket takers (`3` and `3`) -> `"share the lead with 3 wickets each"`.
  - Chase equation (`target=185`, `runs=142`, `legal_balls=88`) -> `"43 runs from 32 balls, at a required run rate of 8.06"`.
  - Source sequence header: `x-ask-source-seq: 152`.
