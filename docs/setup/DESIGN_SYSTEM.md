# Editorial Design System (`DESIGN.md` V2.0)

**Krikbuzz Live — The cricket edition**

Visual authority: [DESIGN.md](../../DESIGN.md) · Screen behavior: [UI_UX_SPECIFICATION.md](../../UI_UX_SPECIFICATION.md) · Decision record: [ADR-001](../decisions/ADR-001-EDITORIAL-DESIGN-SYSTEM.md)

---

## Token Location

All visual tokens live in `packages/ui/src/tokens/` (`@krikbuzz/ui`):

- `colors.css` — `--kb-paper` (`#FAF9F5`), `--kb-sheet` (`#FFFFFF`), `--kb-ink` (`#15231F`), `--kb-secondary` (`#51605A`), `--kb-pitch` (`#073C32`), `--kb-pitch-hover` (`#105344`), `--kb-on-pitch` (`#FFFFFF`), `--kb-on-pitch-muted` (`#CDE5D9`), `--kb-rule` (`#D6DDD6`), `--kb-control` (`#697B72`), `--kb-marker` (`#FF9E42`), `--kb-amber-ink` (`#884100`), `--kb-live` (`#B31E33`), `--kb-lamp` (`#FF7882`), `--kb-link` (`#14569C`), `--kb-wash` (`#E4F1E9`), `--kb-alert-wash` (`#FCE9E9`)
- `typography.css` — `.kb-type-score`, `.kb-type-over`, `.kb-type-team`, `.kb-type-section`, `.kb-type-commentary`, `.kb-type-label`, `.kb-tabular`, `.kb-hindi`
- `spacing.css`, `radius.css`, `motion.css`, `elevation.css`, `index.css`
- `tokens.ts` — TypeScript mirror constants (`EDITORIAL_COLORS`, `EDITORIAL_MOTION_MS`, `EDITORIAL_RADIUS_PX`, `EDITORIAL_SPACING_PX`, `EDITORIAL_FONTS`)

## Self-Hosted Typography

No external font CDN calls are made at build time or runtime. `apps/web/src/styles/globals.css` imports:

- `@fontsource/barlow-condensed/700.css` (Display & score numerals)
- `@fontsource/source-sans-3/400.css`, `600.css`, `700.css` (Interface copy & tabular scorebook)
- `@fontsource/noto-sans-devanagari/400.css`, `700.css` (Hindi / Devanagari script support)

SIL Open Font License files remain preserved inside the respective `@fontsource/*` package directories.

## Brand Identity

`BrandMark` and `BrandWordmark` (`packages/ui/src/icons/BrandMark.tsx`) provide the original 24-unit pitch-green cricket ball emblem with a curved white seam and three stitch marks per side, plus `simplified` mode for small favicon sizes (`apps/web/src/app/icon.svg`).

## Verification

```sh
npm run verify:design
```

`verify:design` checks that every `DESIGN.md` CSS custom property matches, confirms legacy navy/lime tokens (`#08111F`, `#101D30`, `#B7F34A`) are absent from active UI sources, verifies self-hosted font packages exist, and executes `axe-core` + contrast ratio checks (`npm run test:accessibility`).
