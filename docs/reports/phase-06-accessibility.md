# PHASE-06 Accessibility Verification Summary

- **Automated (`axe-core` / Vitest & Playwright)**:
  - `npm run test:accessibility`: **4 / 4 PASS** (color contrast >= 4.5:1, zero legacy tokens, `axe-core` component audit).
  - `tests/e2e/match-centre.e2e.spec.ts`: **0 violations** on `/matches/demo` after resolving `label-content-name-mismatch`, duplicate `region` landmark, and `page-has-heading-one`.
- **Manual / Structural Checks**:
  - Semantic `<table>` elements with `<th scope="col">` for Batting and Bowling scorecards.
  - Compact `role="status" aria-live="polite"` score announcement region with explicit `Pause live score announcements` / `Resume live score announcements` toggle.
  - Keyboard-accessible tabs, `aria-current="page"` navigation links, and `375×812` zero horizontal page overflow verified.
  - Note: Full assistive-technology screen-reader walkthroughs on physical mobile devices remain part of PHASE-14/15.
