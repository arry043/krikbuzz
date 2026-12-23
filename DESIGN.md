---
name: Krikbuzz Live
version: "2.0"
colors:
  paper: "#FAF9F5"
  sheet: "#FFFFFF"
  ink: "#15231F"
  secondary: "#51605A"
  pitch: "#073C32"
  pitch-hover: "#105344"
  on-pitch: "#FFFFFF"
  on-pitch-muted: "#CDE5D9"
  rule: "#D6DDD6"
  control: "#697B72"
  marker: "#FF9E42"
  amber-ink: "#884100"
  live: "#B31E33"
  lamp: "#FF7882"
  link: "#14569C"
  wash: "#E4F1E9"
  alert-wash: "#FCE9E9"
  primary: "#073C32"
fonts:
  display: Barlow Condensed
  body: Source Sans 3
  hindi: Noto Sans Devanagari
typography:
  score:
    family: display
    weight: 700
    mobile: 64/64
    desktop: 88/88
  over:
    family: body
    weight: 600
    mobile: 20/26
    desktop: 26/32
  team:
    family: body
    weight: 700
    mobile: 22/26
    desktop: 28/32
  section:
    family: display
    weight: 700
    mobile: 24/28
    desktop: 30/34
  commentary:
    family: body
    weight: 400
    mobile: 17/25
    desktop: 18/27
  body:
    family: body
    weight: 400
    mobile: 16/24
    desktop: 16/24
  button:
    family: body
    weight: 600
    mobile: 16/20
    desktop: 16/20
  table:
    family: body
    weight: 600
    mobile: 14/20
    desktop: 15/22
  metadata:
    family: body
    weight: 400
    mobile: 13/18
    desktop: 13/18
  label:
    family: body
    weight: 700
    mobile: 12/16
    desktop: 13/18
spacing:
  step-1: 4px
  step-2: 8px
  step-3: 12px
  step-4: 16px
  step-5: 20px
  step-6: 24px
  step-8: 32px
  step-12: 48px
rounded:
  square: 0px
  tag: 2px
  control: 6px
  dialog: 12px
  full: 9999px
motion:
  score: 160ms
  boundary: 220ms
  wicket: 280ms
  panel: 180ms
---

# Krikbuzz Live · The cricket edition

## Overview

The scoreboard is the headline. The over strip is the sentence a fan reads to understand how it happened. The commentary is the story below it.

Use one uninterrupted green band for match state and a warm, flat reading surface for the rest of the page. Let the right edge of the scorebook align runs, balls and rates. A single orange rule finds the current over. The only light that glows belongs to the connection indicator, and it goes out as soon as the feed becomes uncertain.

**Scope.** This file defines visual decisions for packages/ui and apps/web. [UI_UX_SPECIFICATION.md](./UI_UX_SPECIFICATION.md) owns routes, flows and behavior. Follow this design over the earlier navy/lime shell. Keep the original cricket identity. The supplied Al Jazeera reference informs the use of editorial hierarchy, section markers and a live timeline. Its corporate palette, publisher mark and news photography are outside this system.

**Token contract.** Resolve each brace reference against the project-specific YAML above. Use named tokens in components. Define CSS variables once in the shared theme and map Tailwind and accessible component primitives to them. Keep a single light reading theme with a fixed dark score band across browser and installed app. Values are CSS pixels at default zoom. Convert type to rem in implementation.

## Colors

### Brand and accent

| Token                  | Purpose                                                  | Boundary                                      |
| ---------------------- | -------------------------------------------------------- | --------------------------------------------- |
| `{colors.primary}`     | Pitch green. Score band, seam mark, primary action, four | Avoid large secondary panels in green         |
| `{colors.pitch-hover}` | Primary control hover                                    | Never change the score surface on hover       |
| `{colors.marker}`      | Current-over rule, six chip, dark-surface focus          | Use pitch ink on the orange chip, never white |
| `{colors.amber-ink}`   | Prediction labels and adjacent-result text               | On paper only                                 |
| `{colors.link}`        | Evidence links, inline actions and light-surface focus   | Underline links in prose                      |

### Surface and text

Use `{colors.paper}` for the page, `{colors.sheet}` for fields and sheets, `{colors.ink}` for primary text and `{colors.secondary}` for metadata. On pitch use `{colors.on-pitch}` for the score and `{colors.on-pitch-muted}` for labels. Decorative separators use `{colors.rule}`. Input edges use the stronger `{colors.control}`. Leave both colors opaque.

### Semantic roles

- Live on green uses a solid lamp dot and white text. A live timeline marker on paper uses `{colors.live}`. Red also marks W and validation errors, always paired with a distinct symbol or label.
- A saved choice or exact result uses pitch text on `{colors.wash}`. A rejected message uses live text on `{colors.alert-wash}`. A void result uses neutral ink and a reason. No green or red flash on a void.
- No background gradients. No ambient color clouds. Treat the glow as a statement about fresh data.

### Contrast reference

| Foreground     | Background  | Contrast |
| -------------- | ----------- | -------: |
| ink            | paper       |  15.43:1 |
| secondary      | paper       |   6.29:1 |
| on-pitch       | pitch       |  12.34:1 |
| on-pitch-muted | pitch       |   9.29:1 |
| on-pitch       | pitch-hover |   8.96:1 |
| pitch          | marker      |   6.01:1 |
| pitch          | wash        |  10.61:1 |
| live           | paper       |   6.33:1 |
| live           | alert-wash  |   5.70:1 |
| amber-ink      | paper       |   7.11:1 |
| link           | paper       |   7.02:1 |
| control        | paper       |   4.26:1 |

Ratios are computed for solid token pairs. Test actual rendered focus, disabled, overlay and image states separately. Use the control boundary for component edges, never for small text.

## Typography

### Font family

Self-host licensed Barlow Condensed 700 for the score and sports headings. Use Source Sans 3 at 400, 600 and 700 for interface text. Use Noto Sans Devanagari for Hindi, allowing taller lines. Fallbacks are Arial Narrow for condensed Latin and system-ui, sans-serif for body. Use font-display swap and reserve headline width. No network font request at build time.

### Hierarchy

| Token                     | Phone | Desktop | Weight | Family  |
| ------------------------- | ----- | ------- | -----: | ------- |
| `{typography.score}`      | 64/64 | 88/88   |    700 | display |
| `{typography.over}`       | 20/26 | 26/32   |    600 | body    |
| `{typography.team}`       | 22/26 | 28/32   |    700 | body    |
| `{typography.section}`    | 24/28 | 30/34   |    700 | display |
| `{typography.commentary}` | 17/25 | 18/27   |    400 | body    |
| `{typography.body}`       | 16/24 | 16/24   |    400 | body    |
| `{typography.button}`     | 16/20 | 16/20   |    600 | body    |
| `{typography.table}`      | 14/20 | 15/22   |    600 | body    |
| `{typography.metadata}`   | 13/18 | 13/18   |    400 | body    |
| `{typography.label}`      | 12/16 | 13/18   |    700 | body    |

Each size pair is font size / line height. Use phone sizes below 1024 px. Set letter spacing to zero except for short uppercase Latin labels at 0.05em. Keep Hindi in natural case and script spacing. Use tabular lining figures for changing numbers. Check that the actual font supports them. If necessary switch the numeric run to a tabular fallback. Keep the slash and wickets on one baseline. Never shrink the score dynamically on each delivery.

## Layout

### Spacing and grid

Use 4 px increments. Group a label and value with 4 px, icon and label with 8 px, related rows with 12 px, major controls with 16 px, editorial sections with 24 px and desktop columns with 32 px. Reserve 48 px for navigation and form heights. Use hairline rules instead of padding every group into a card.

| Width     |     Gutter | Composition                                                                                                                                  |
| --------- | ---------: | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 320–359   |         12 | One column. Allow rates and extra attempts to wrap.                                                                                          |
| 360–767   |         16 | Score bleeds to viewport edges. One reading column.                                                                                          |
| 768–1023  |         24 | Use a 300 px rail and 24 px gap only with at least 420 px left for main content. Otherwise use one column.                                   |
| 1024–1279 |         32 | Flexible main and 328 px right rail, 32 px gap. Score spans both.                                                                            |
| 1280+     | 32 minimum | Centre a maximum 1440 px shell. 200 px fixture rail, flexible main and 336 px action rail. Two 32 px gaps. Score spans main and action rail. |

At 1440 px viewport width the inner width is 1376 px. Main receives 776 px. Align its commentary column with the pair and over rows above. Cap prose at 65ch. Keep the right rail aligned with the start of the scorebook below the green band.

### Responsive strategy

At 375 × 812, target a 52 px masthead, 168 px scoreboard, 96 px player ledger, 56 px over strip, 76 px latest delivery and 156 px next-over prompt. These are reference heights. Allow wrapping, zoom and translation to increase them. Reserve 64 px plus safe-area inset for bottom navigation. The latest attempt must be visible before scrolling at default size.

Collapse the fixture list into a match selector first. Move chat and Ask into their own destinations before the scorebook becomes cramped. Keep one composer and one socket. On reflow retain the draft, selected innings, scroll anchor and focus. Below 480 px landscape height free up vertical space by collapsing the masthead.

### Touch targets and media

Use at least 44 × 44 px for interactive controls. A small visible glyph can sit within a larger hit target. Never overlap targets. Use a 48 px minimum for fields and primary actions. Keep secure space for the software keyboard and safe-area inset.

Reserve square-edged 16:9 photography for an optional, rights-cleared match recap. Use a fixed aspect ratio and an informative caption. Do not imply that real players were photographed in the simulated match. Omit the media slot if the image adds no evidence. No automatic video or stadium stock imagery behind numbers.

## Elevation and depth

| Layer                 | z-index | Treatment                                             |
| --------------------- | ------: | ----------------------------------------------------- |
| Reading surface       |       0 | Flat paper, one-pixel rules                           |
| Sticky table headings |      10 | Opaque paper, bottom border                           |
| Score strip           |      20 | Solid pitch, no shadow                                |
| Bottom navigation     |      30 | Paper, top rule, safe-area padding                    |
| Sheet and backdrop    |   40–41 | 40% ink backdrop, one optional shadow on sheet        |
| Toast                 |      50 | Solid ink with white text, never cover focused action |

The single glow is an 8 px `{colors.lamp}` dot on pitch. Apply a 3 px translucent halo and a soft 10 px outer diffusion. Give the label the accessible name and hide the dot from assistive technology. Never keep a green or glowing indicator alongside “Offline”.

```css
.live-lamp[data-state="live"] {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--lamp);
  box-shadow:
    0 0 0 3px rgb(255 120 130 / 14%),
    0 0 10px rgb(255 120 130 / 28%);
}
[data-saver="true"] .live-lamp,
[data-motion="reduced"] .live-lamp {
  box-shadow: none;
}
@media (prefers-reduced-motion: reduce) {
  .live-lamp[data-state="live"] {
    box-shadow: none;
  }
}
```

## Shapes

- `{rounded.square}` for score bands, tables, recap images and section rules.
- `{rounded.tag}` for compact noninteractive state labels.
- `{rounded.control}` for inputs, buttons and prediction choices.
- `{rounded.dialog}` for the upper corners of a bottom sheet and all corners of a desktop dialog.
- `{rounded.full}` for avatars, attempt discs, the lamp and microphone. Wide extras may extend into a capsule.

**Brand geometry.** In a 24-unit square draw a pitch-green ball with a curved white seam and three short stitch marks on each side. Use the ball alone for favicon and maskable icon, simplifying the stitches at small sizes. Set Krikbuzz in bold ink and Live in pitch on one baseline. The wordmark stays constant when connectivity changes.

## Components

### Buttons, fields and dialogs

| Component          | Anatomy                                                                               | State behavior                                                                                    |
| ------------------ | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `button-primary`   | Pitch fill, white 16/20 semibold label, 16 px horizontal padding, 8 px icon gap       | Hover pitch-hover. Pressed inset white edge. Pending keeps width and replaces verb with progress. |
| `button-secondary` | Sheet, 1 px control edge, ink text                                                    | Hover wash. Selected gets an inset pitch edge and visible check.                                  |
| `button-text`      | Underlined link, 44 px target                                                         | Preserve underline on hover. A destructive action spells out its consequence.                     |
| `field`            | Visible label, 8 px gap, sheet, 1 px control edge, 12 px padding and 16 px input text | Error uses icon, specific correction and aria-describedby. Preserve value on failure.             |
| `sheet`            | Title, close button, content, action row, 16 px padding on phone and 24 px on desktop | Trap focus, Escape closes, return focus to trigger. Use a labelled dialog.                        |
| `toast`            | 12 × 16 px padding and one short sentence                                             | Announce politely. Keep important failures inline until resolved.                                 |

Use a 3 px link focus outline offset by 3 px on paper, marker on pitch. A focus ring must survive sticky headers and clipping. Disabled controls show a reason. Avoid opacity on an entire disabled group. Never make the user infer availability from color alone.

### Navigation

**Masthead.** Seam mark and wordmark at left. Match selector and account at right. Keep the account control available without moving match content. Use underlined tabs for local reading modes. Use links with aria-current for route changes.

**Phone dock.** Live, Scorecard, Predict, Chat and Ask share five equal columns. Use 20 px Lucide icons, short visible labels and a 3 px active rule. Put Commentary, Insights and Leaderboard in the match navigation. The dock disappears when a software keyboard occupies the viewport.

**Sticky score.** Replace the expanded scoreboard after it scrolls out of view with a 48 px strip containing team, score, over and freshness. Maintain scroll padding and one accessible score announcement source.

### Signature components

**ScoreHeader** — Place fixture and “Simulated” at the top, status opposite. Follow with batting side, score and overs aligned by their baselines. Bottom line shows CRR and, during a chase, the runs and balls required. A result replaces the equation immediately on victory. Skeletons reserve the same geometry. Missing data never appears as 0/0.

**PlayerLedger** — Two batter rows and one bowler row, separated by rules. Use a bat glyph and accessible “On strike” text. Right-align runs, balls and bowling figures. Allow long names to wrap. Never hide the active batter behind an unexplained abbreviation.

**OverStrip** — Start with “Over 15” and a 3 px orange vertical rule. Render chronological attempts with 32 px visual discs and 4 px visual spacing for static outcomes. Use 44 px hit areas when interactive. Wrap extra deliveries. Keep the total at the trailing edge.

| Outcome  | Mark          | Appearance                                           | Screen reader example                  |
| -------- | ------------- | ---------------------------------------------------- | -------------------------------------- |
| Dot      | 0             | Outlined, paper centre                               | Dot ball                               |
| Runs     | 1, 2, 3       | Ink with neutral border                              | Two runs                               |
| Boundary | 4             | White on pitch                                       | Four runs, boundary                    |
| Maximum  | 6             | Pitch on marker                                      | Six runs                               |
| Wicket   | W             | White on live                                        | Wicket, followed by recorded dismissal |
| Extras   | Wd, Nb, B, Lb | Variable width, outlined                             | One wide, ball to be rebowled          |
| Compound | Nb+4, Wd+W    | Preserve both events, wicket takes visual precedence | No-ball plus four off the bat          |

**DeliveryTimeline** — A 52 px attempt label, 16 px rail and flexible text. Connect entries with a 1 px rule. The newest live item gets a solid red dot, older items a neutral outlined dot. Wickets retain their W marker. A 3 px orange rule identifies only the current over heading. Previous over summaries use a plain divider and total. Hide the rail from screen readers, keep ordered list semantics. Do not render the pinned latest item twice.

**PredictionPanel** — One question, three equal radios, lock guidance and a single submit button. Use no initial selection. Selected radio gets wash, pitch border and check. Button text names the outcome, for example “Confirm 6–10 runs”. Sending freezes the specific window. A saved receipt shows over, choice and immutable status. A new window starts empty. Show the actual total and points after settlement. The three crowd bars disclose sample size only when eligible.

**RankTable** — Use one aligned list with large rank numerals for places one to three. No decorative podium tiles. Keep points right-aligned and name the viewer’s row “You”. Use signed rank movement with text. Show void separately from incorrect picks.

**FanChat** — Flat transcript with initials, author, local time and message. Pending feedback stays beside the composer until receipt. Anchor scrolling only for readers already at the bottom. Preserve a rejected draft, display the retry time for throttling and keep the input editable. Confirm reports and acknowledge removal without repeating abusive text.

**AskPanel** — Label as private. Pair a question field with a microphone control. Show Listening, Stop and Cancel with editable transcript. Use an editorial answer block with a verified sequence when available. A refusal is a normal answer. Keep network failure distinct and retryable. Never use fake typing, sparkling icons or a fabricated source.

**InsightFigure** — Pitch solid and link dashed lines with visible point symbols, direct labels and table alternative. Use a W tick for wickets. Show run units and partial overs. No smoothing of discrete observations. Use one summary paragraph and three numbered evidence links for a verified innings summary. Hide unrecorded shot locations.

**Utility surfaces** — Give login and profile forms a 440 px maximum reading width. Divide preferences into labelled rows. Show notification consent for the actual device. Use compact tables for admin diagnostics, label stale measurements and show the target match before confirming an advance. Never put operator health data into the fan scoreboard.

## Illustrative compositions

### A. Live innings

India 142/3 at 14.4, CRR 9.68. Kohli has just hit four. Display “Over 15”, a green 4 as the last attempt and “Predict over 16”. Do not supply unseen previous attempts, a bowling figure or a target. The final commentary can replace the factual line without remounting the delivery.

### B. Illegal delivery before an over ends

At 145/4 after 15.5, a wide yields 146/4 at 15.5. Append Wd and leave the over open. A legal six gives 152/4 at 16.0. Close the over, show its verified total and retain its receipt. The next over locks on its first attempt, including a wide. Display attempt history by seq even when legal counts repeat.

### C. Returning after a tunnel

While disconnected retain the score, remove the lamp and say “Offline · Saved at 7:42 PM” using actual local time. On recovery say “Catching up…”. Apply missed balls without bursts or individual announcements. Restore the lamp only after contiguous sync, then announce the final score once. Preserve the current reading position.

## Motion and accessibility

| Event                  | Duration | Behavior                                      |
| ---------------------- | -------: | --------------------------------------------- |
| Score change           |   160 ms | Apply digits immediately, fade local emphasis |
| Four or six            |   220 ms | Scale the latest chip 1 → 1.06 → 1            |
| Wicket                 |   280 ms | Inline accent, persistent dismissal text      |
| Receipt, rank or sheet |   180 ms | Ease out, keep focus stable                   |

Cancel superseded effects. On reduced motion, data saver or historical replay, show final states directly. Provide an announcement pause. Never announce the whole timeline on refresh. Keep keyboard access, semantic headers and text equivalents at 200% zoom. Horizontal scrolling is local to labelled tables. Test long Hindi names, landscape, permission denial and device safe areas.

## Do’s and don’ts

### Do

- Make the score, batting side, over, simulation label and last delivery visible before scrolling on a 375 × 812 phone at default size.
- Keep one obvious reading order when rails collapse. Preserve one score subscription, one input draft and one composer per active surface.
- Check 320, 375, 430, 768, 1024 and 1440 px. Capture a wicket, missed-ball recovery, locked pick, long translated label and offline cold start.
- Use the exact same token system for live, loading, empty, failure and installed states. Review the page in grayscale.

### Don’t

- Do not reuse the old lime-on-navy dashboard, floating glass tiles, generic hero sections, neon outlines or repeated pill labels.
- Do not use orange for every button, animate the entire score band or leave the lamp on during replay.
- Do not turn a network failure into a zero score, a missing probability into a chart or an unplayed delivery into a dot.
- Do not publish illustrative scores as live data. This design document is a specification, not a screenshot or implementation test.
