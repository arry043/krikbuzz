# How to read the evidence

[All 510 catalogue IDs](../docs/reports/RELEASE-510.csv) · [Original 29 open rows](../docs/reports/RELEASE-29.csv) · [Release report](../KRikbuzz-Final-Release-Report.md)

The inventory is cumulative. Prior passes retain their original environment. It is not a run of 510 automated cases against one version.

| Focus                                          | Reproduce in an isolated checkout                                             |
| ---------------------------------------------- | ----------------------------------------------------------------------------- |
| Statistical answers and input limits           | `pnpm test:ask`, `pnpm test:ai:recovery`                                      |
| Provider errors and evidence validation        | `pnpm test:ai` with fixture providers                                         |
| Two-hub duplicate race, throttling, moderation | `pnpm test:chat`                                                              |
| Database, simulation and concurrent picks      | `pnpm test:integration`                                                       |
| Delivery and recovery                          | `pnpm test:ws:distributed`, `node --test tests/load/release/analyze.test.mjs` |
| Browser journeys                               | `pnpm test:e2e` with the isolated application running as in CI                |

Use separate test PostgreSQL and Redis endpoints. No destructive tests belong on the public site. [Device checks](FINAL_CHECKLIST.md) require real hardware. A model fixture proves control flow, not real language comprehension.
