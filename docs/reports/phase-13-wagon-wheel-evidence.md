# PHASE-13 Wagon Wheel Evidence

- `computeWagonWheel` reads persisted `Ball.shot` (`direction`, `type`, `distance`) generated deterministically by `packages/cricket-engine/src/generation/outcome-generator.ts`.
- Any scoring or caught delivery with `shot === null` is counted in `unknownCount` and listed as `Not recorded` in the accessible table; no coordinates are fabricated.
