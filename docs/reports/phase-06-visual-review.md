# PHASE-06 Visual Review

Inspected actual Chromium renders against `http://127.0.0.1:8080`:

- **`docs/assets/phase-06/desktop-live-centre.png` (1440×900)**:
  - Deep-green `#073C32` `ScoreHeader` displays `LIVE` indicator, team, score (`42/0`), overs (`2.3 ov`), `CRR 16.80`, `Target 176`, chase equation (`India need 134 runs from 105 balls · RRR 7.66`).
  - Editorial 2-column main + right contextual rail (`Innings Summary`, `Latest Wicket`, `Match Centre` links) with crisp `#D6DDD6` rules and tabular numerals.
- **`docs/assets/phase-06/mobile-live-centre.png` (375×812)**:
  - Full-width score band, zero horizontal overflow, legible batter/bowler ledger, and wrapping over-strip chips.
- **`docs/assets/phase-06/desktop-scorecard.png` & `mobile-scorecard.png`**:
  - Clean tabular batting/bowling tables, extras breakdown, and yet-to-bat summary; local horizontal scroll inside table wrapper prevents page-level overflow on `375px`.
- **`docs/assets/phase-06/commentary-timeline.png`**:
  - Over-grouped timeline with vertical rail, orange current-over accent, attempt counts (`Attempt 7` for wides), and formatted dismissal text (`c Hardik Pandya b Arshdeep Singh`).
