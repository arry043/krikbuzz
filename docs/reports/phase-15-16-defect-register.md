# PHASE-15 & PHASE-16 Defect Register

- **Candidate SHA**: `58794803c67fbf99bd402b1fe45e466859c6e88d`
- **Date**: 2026-12-27

| ID     | Severity      | Finding                                                                              | Root Cause & Fix                                                   | Regression Evidence                         | Status          |
| ------ | ------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------ | ------------------------------------------- | --------------- |
| DEF-01 | P1            | `ENG-060/062` dismissal eligibility & over-1 `OVER_NOT_FOUND`                        | Fixed in `5651d79`                                                 | `engine.test.ts`, `simulation.test.ts`      | Closed          |
| DEF-02 | P1            | `ROLE-012` returned 200 instead of 204 and skipped removal reason audit              | Fixed in `1b31689` (`DELETE /chat/:messageId` returns 204 + audit) | `chat-distributed.test.ts`                  | Closed          |
| DEF-03 | P1            | Production `migrate` Compose target, relay path, Redis health, worker/proxy settings | Fixed in `465f1f9` & `5879480`                                     | `kr15_strict27` healthy                     | Closed          |
| DEF-04 | P2            | Send button transition contrast < 4.5:1                                              | Fixed in `97e2945`                                                 | `design-a11y.a11y.test.tsx`                 | Closed          |
| DEF-05 | P1            | Unverified Ask historical World Cup / future scores & private cache headers          | Fixed in `6f6022a`                                                 | `ask-oracle.test.ts`                        | Closed          |
| DEF-06 | P1            | Transient push failures not retried & terminal recipients retained                   | Fixed in `c3880ae`                                                 | `push-retry.test.ts`                        | Closed          |
| DEF-07 | P2            | `pnpm lint` scanned gitignored `tmp/` extracted worktrees                            | Added `tmp/**` to `eslint.config.mjs` `ignores`                    | `pnpm lint` (0 errors)                      | Closed          |
| DEF-08 | P1 (External) | Public origin (`https://krikbuzz.arrry.in`) unavailable                              | `OCI_CAPACITY_BLOCKED` in Mumbai Free Tier                         | Local rehearsal verified on `kr15_strict27` | Open (External) |
