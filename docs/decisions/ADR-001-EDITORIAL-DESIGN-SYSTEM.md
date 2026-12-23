# ADR-001: Editorial Cricket Design System (`DESIGN.md` V2.0)

- **Status:** Accepted (PHASE-01)
- **Date:** 2026-12-23
- **Authority:** [DESIGN.md](../../DESIGN.md) (Visual authority) · [UI_UX_SPECIFICATION.md](../../UI_UX_SPECIFICATION.md) (Screen behavior & responsive composition)

---

## Context

In PHASE-00, the initial application shell used a dark navy (`#08111F` / `#101D30`) and lime (`#B7F34A`) visual direction with Inter / Space Grotesk font stacks. While functional for verifying the infrastructure pipeline, that palette felt closer to a generic dark SaaS dashboard than an authentic live cricket publication.

Before PHASE-01 design-system implementation, `DESIGN.md` V2.0 and `UI_UX_SPECIFICATION.md` V2.0 introduced **Krikbuzz Live · The cricket edition**—an editorial sports design inspired by live cricket scorebooks and editorial discipline (referencing the structural rhythm of Al Jazeera's live coverage while preserving Krikbuzz Live's independent cricket identity).

## Decision

Adopt `DESIGN.md` V2.0 as the authoritative visual system across `packages/ui` and `apps/web`, superseding the PHASE-00 navy/lime palette:

1. **Palette & Surface Hierarchy**
   - Warm editorial paper canvas (`#FAF9F5`) and crisp sheet surfaces (`#FFFFFF`) with hairline rules (`#D6DDD6`) and high-contrast ink (`#15231F`, 15.43:1 on paper).
   - One uninterrupted **Pitch Green** (`#073C32`, hover `#105344`) score band with white/muted-mint figures (`#FFFFFF` / `#CDE5D9`).
   - Restrained **Orange Marker** (`#FF9E42`, amber ink `#884100` on paper) strictly for the current-over indicator, sixes, and dark-surface focus outlines.
   - **Live Red** (`#B31E33`) and **Live Lamp** (`#FF7882`)—the sole permitted glow, active only when the live feed is genuinely synchronized and reduced-motion/data-saver are off.
   - **Evidence Link** (`#14569C`), **Positive Wash** (`#E4F1E9`), **Alert Wash** (`#FCE9E9`), and **Control Boundary** (`#697B72`).
2. **Self-Hosted Typography**
   - **Barlow Condensed** (`700`) for large scoreboard numerals (`64px` mobile / `88px` desktop) and section headings.
   - **Source Sans 3** (`400`, `600`, `700`) for interface prose, buttons, metadata, and tabular scorebook rows.
   - **Noto Sans Devanagari** for Hindi copy with generous line height.
   - Self-hosted via `@fontsource/*` npm packages (preserving SIL Open Font Licenses) so builds require zero runtime CDN requests.
3. **Single Editorial Theme**
   - No unrequested dark/light theme toggle; one consistent light reading surface paired with the deep-green scoreboard band across browser and installed PWA views.

## Accessibility & Frontend Impact

- High measured contrast across every semantic pair (`ink/paper` 15.43:1, `on-pitch/pitch` 12.34:1, `pitch/marker` 6.01:1, `live/paper` 6.33:1, `link/paper` 7.02:1).
- Explicit focus outlines (`3px` `#14569C` on paper, `#FF9E42` on pitch), `44×44px` minimum hit targets (`48px` for primary actions/inputs), semantic labels for every cricket shorthand (`W`, `Wd`, `Nb`, `Nb+4`, `Wd+W`), and strict `prefers-reduced-motion` / `data-motion="reduced"` / `data-saver="true"` halo suppression.
- Legacy `#08111F` / `#B7F34A` colors are removed from all active UI components and verified out via automated design-token tests.
- Historical [PHASE-00-REPORT.md](../reports/PHASE-00-REPORT.md) remains preserved unmodified as historical evidence.
