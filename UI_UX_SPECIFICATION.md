# Krikbuzz Live — UI and UX specification

**Version 2.0 · 23 December 2026 · Design handoff for the 27 December build**

[Product requirements](./PRD.md) · [API contract](./API_CONTRACT.md) · [Architecture](./ARCHITECTURE.md) · [Database](./DATABASE_SCHEMA.md)

**Visual revision.** [DESIGN.md](./DESIGN.md) defines the visual system. This revision supersedes the navy and lime palette in PRD §10 and the Phase 00 shell for future UI work. Keep the product scope, test IDs and wire contract. The visual reference is [getdesign.md’s Al Jazeera editorial study](https://getdesign.md/aljazeera/design-md). Use the original Krikbuzz identity defined here.

## 1. Product experience

A fan opening the link should immediately recognize the batting side, score, over, last delivery and freshness of the feed. A fan returning after a network interruption should know whether the displayed score is current. Reading older commentary, typing or inspecting a previous innings must never be interrupted by a live update.

**First visit.** Open the active simulated fixture directly at / with the match switcher available. No welcome carousel, permission prompt or authentication wall. Use “Krikbuzz Live” in the header and “Every Ball. Every Moment. Live.” on installation and account surfaces. Keep “Simulated” visible even when the connection is healthy.

**Design fixture.** Use the API example of India 142/3 at 14.4 against Australia. Show Kohli on strike, Sharma at the other end, Starc bowling, CRR 9.68 and the latest four. Offer over 16. A six now makes 148/3 at 14.5. A subsequent wide makes 149/3 at 14.5. Each attempt adds a chip. These are design fixtures only. Production components must render supplied data and must never invent missing player statistics.

## 2. Art direction and reading order

Treat the match like a sports desk covering one developing story. The score is the headline. Follow it with the last delivery, the current contest between batter and bowler, then the next action. Use one continuous editorial page. Once connected, hide technical setup details behind the connection indicator.

**First five seconds.** A returning fan should see “Simulated · Live”, “India 142/3”, “14.4 overs” and “4 · Kohli hits four” without scrolling on a 375 × 812 screen. During a chase replace the generic fixture subtitle with the actual runs and balls required. The latest outcome appears immediately even if commentary arrives late. A compact score remains accessible when the headline scrolls away.

**Visual language.** Use the exact semantic tokens and sizes in DESIGN.md. Deep green anchors the scoreboard, warm white carries the reading surface, an orange rule identifies the current over and red signals live or wicket information with explicit text. Use a single small stadium-light glow beside Live. Preserve the cricket-ball seam mark, right-aligned figures, restrained rules and large unboxed headlines across views. Avoid decorative gradients, glass and repeated dashboard tiles.

## 3. Responsive composition

| Width | Composition |
|---|---|
| 320–359 | 12 px gutters. Keep score and wicket count together. Move run rate to the next line if needed. Reflow the over and predictor. |
| 360–767 | 16 px gutters. Full-width score band, flat commentary and prediction rows, persistent five-item navigation. |
| 768–1023 | 24 px gutters. Use 1fr plus a 300 px rail with 24 px gap when main remains at least 420 px. Otherwise collapse into phone navigation. |
| 1024–1279 | 32 px gutters. Full-span scoreboard, then a flexible centre column and a 328 px rail separated by 32 px. Fixture list opens from the masthead. |
| 1280+ | Max 1440 px content width with 32 px outer margins or more. Use 200 px fixture rail, flexible centre and 336 px right rail, two 32 px gaps. The scoreboard spans centre and right. |

### Phone anatomy at 375 × 812

The following are reference heights at default text size. Use content-driven heights and allow growth at zoom.

| Vertical range | Content |
|---|---|
| 0–52 | Paper masthead with seam mark, Krikbuzz Live, match switcher and account control |
| 52–220 | Green scoreboard. Fixture and simulation status, batting side, oversized score and overs, run rate or chase line |
| 220–316 | Three compact ruled rows for batters and bowler. Give the striker a small bat marker and accessible label. |
| 316–372 | Over 15, chronological attempt chips and over total. Wrap when necessary. |
| 372–448 | Latest delivery. Narrow outcome column, bold single line, optional AI attribution. Expand if the line wraps. |
| 448–604 | Predict over 16. Three equal options, lock rule and explicit confirmation. Saved pick becomes a compact receipt. |
| 604–748 | Secondary view links and latest commentary. Avoid repeating the pinned latest delivery in the immediately following list. |
| Bottom 64 + safe inset | Live, Scorecard, Predict, Chat and Ask. Reserve equal content padding. |

**Desktop reading path.** Left rail contains active match and completed results. Centre starts with pair, bowler and over strip then the timeline. Right starts with the next prediction, personal rank and a Chat / Ask switch. When a rail destination becomes the main route, move its content once and use the freed space for a complementary panel. Do not create a second composer or duplicate socket.

**Scroll and input.** When the large score leaves view, pin a 48 px strip showing team, score, overs and freshness. Keep content anchors below it. In landscape below 480 px height collapse the masthead. With the keyboard open hide the bottom bar, place the composer above the visual viewport and restore navigation on blur. Avoid horizontal page overflow.

### Cricket-specific interactions

- Use the over number on the strip and score.overs for the completed state. Example: the fourth legal ball of over 15 reads 14.4. Wides and no-balls share that legal count and remain separate attempts keyed by seq.
- Show 0, 1, 2, 3, 4, 6, W, Wd, Nb, B and Lb with descriptive accessible labels. Preserve compound outcomes such as Nb+4 and Wd+W. Never force exactly six chips.
- Use a 3 px orange marker on the current over header. Earlier completed overs use an ink rule and a right-aligned total. Filters update the list alone and preserve the headline score.
- At 320 px or increased font size, keep team, score and last attempt first. Let the next pick move below the fold. A tap on Predict jumps directly to it.

## 4. Navigation and screen contracts

Use the current match ID in place of demo. Deep links must survive refresh and browser Back. Navigation links have aria-current. Within-page tabs use roving focus, arrow keys, Home and End. Reuse one match subscription across panels. Moving a panel between columns must preserve drafts, filters and scroll position.

| Route | Content and primary action | Edge behavior |
|---|---|---|
| `/`, `/matches` | Home opens demo. Directory lists active fixture once and completed results when available. Select a fixture to open it. | Missing fixture offers “Browse matches”. |
| `/matches/demo` | Live scoreboard, active pair, over strip, pick and latest commentary. Select innings or open full scorecard. | Before first ball show “Waiting for the first ball”. Never render failed fetch as 0/0. |
| `/matches/demo/scorecard` | Select innings. Show batting, dismissals, extras, total, yet to bat, bowling, partnerships and fall of wickets. | Pending chase shows “Second innings hasn’t started”. A selected completed innings stays selected. |
| `/matches/demo/commentary` | Newest first, grouped by over with totals. Filter All, Boundaries or Wickets. Load older entries. | Preserve reading position. Offer “3 new balls” when scrolled away. Distinguish no filter results from no deliveries. |
| `/matches/demo/predictions` | Select a bucket, confirm, inspect receipt, distribution and result. | Resolve stale or uncertain submissions using section 6. |
| `/matches/demo/leaderboard` | Current match and All time, top three, ranked list, personal rank and scores. | Hide absent podium places, show “Rankings appear after an over settles”. |
| `/matches/demo/chat` | Oldest to newest, avatar, author, local time, report menu, emoji and composer. | Preserve scroll during history loads. Show unread count and “Jump to latest”. |
| `/matches/demo/ask` | Private Q&A with suggestions, text, microphone, transcript and optional playback. | Explain unsupported questions and preserve retryable drafts. |
| `/matches/demo/insights` | Innings summary, evidence-linked highlights, charts, replay and turning point. | Show verified totals while summary is pending. |
| `/login`, `/signup` | Email, password, visibility toggle, name on signup, inline errors and submit progress. | Restore same-origin return route, recheck live window and require explicit confirmation. |
| `/profile` | Name, avatar, email, sign out and edit controls. | Restore previous value if save fails. Clear private state at logout. |
| `/profile/predictions`, `/profile/achievements` | Filter history, accuracy, streaks and badges with earning criteria. | New fan sees an invitation to predict. No settled picks means undefined accuracy. |
| `/settings`, `/settings/notifications` | Language, reduced motion, announcements, data saver, shortcuts, voice and per-match wicket alerts. | Show saved state, denied permission or unsupported capability independently. |
| `/admin`, `/admin/matches`, `/admin/simulator` | Select match, inspect writer and confirm “Advance one delivery” with current sequence visible. | Disable during request. Reconcile timeout before another action. No persistent pause for demo. |
| `/admin/moderation`, `/admin/users`, `/admin/system` | Review report, record removal reason, inspect posting restriction and service diagnostics. | Require server permission. Denied deep links show access denied with return to match. |

### Scorecard specifics

Batting columns are Batter, R, B, 4s, 6s and SR. Bowling columns are Bowler, O, M, R, W and Econ. On narrow screens keep the first column sticky inside a labelled scrolling region. Put dismissal detail on its own line. Use an em dash for an undefined rate. During a chase show runs needed, legal balls remaining and RRR. At victory show the actual margin immediately. Preserve the final result as a dismissible strip when a new cycle starts.

## 5. Live state and recovery

Track connection and viewing mode separately. A fan can read a past ball while a healthy live connection continues. Score changes take priority over animation, AI, alerts and chart rendering.

| Condition | Visible copy and behavior |
|---|---|
| First visit | Reserve score and row dimensions with quiet skeletons. Set aria-busy until snapshot resolves. If it fails offer Retry or a timestamped saved score. |
| Connected and synchronized | Show “Live · Simulated” and a labelled status dot. Connection detail reveals last update time. |
| No delivery for 5 seconds while connected | Show “Feed delayed” with last good score and refresh match state. A heartbeat alone cannot clear the warning. |
| Socket lost with network available | Show “Reconnecting…” and retain score. Disable time-sensitive submissions until synchronized. |
| No network | Show “Offline · Saved at 7:42 PM” using actual local time. Offer saved scorecard and commentary. Keep private data out of offline storage. |
| Replaying missed balls | Show “Catching up…” with pending count only if known. Apply contiguous deliveries silently. Refresh chat, picks and ranks. Announce final score once. |
| Historical view | Label “Replay · Ball 121”, keep the selected score stable and surface “Return to live”. Disable historical picks. |
| Cycle changes | Archive result, reset current picks and ranks, preserve an explicitly selected archive. Never apply a delayed summary to the wrong innings. |

Use offline status before reconnecting, catching up, delayed and live in that order. Only a contiguous applied score and completed sync can restore live controls. If the saved cursor is ahead, request a new snapshot. No automatic form submission on reconnect.

## 6. Prediction interaction

Use a fieldset with a legend such as “How many runs in over 16?” and native radios labelled 0–5, 6–10 and 11+. Map the first two en dashes to ASCII hyphens on the wire. Display “Exact +10 · Adjacent +3 · Other +0”. Show the first-delivery lock rule and only an approximate timer when supported by timing data.

| State | Action and feedback |
|---|---|
| Guest | Allow inspection and selection. Offer “Sign in to predict”. Check cycle, innings and over again after login. |
| Open | No preselection. Enable Confirm only after a choice. Show selected border and checkmark. |
| Sending | Freeze controls, label “Saving pick…”, retain original window identity. |
| Saved | Show immutable receipt, chosen bucket and matching over even after refresh. Offer aggregate distribution with sample size after voting or lock. |
| First attempt | Lock even on a wide or no-ball. Display “Over started” and preserve pending result separately from the next window. |
| Lost response or 409 | Retrieve personal receipt and current window. Show accepted choice if present. Otherwise explain closure and offer next eligible window. |
| Settlement | Show actual team runs, bucket, points, rank movement and history link. Void states read “Over incomplete · No points awarded” and leave accuracy unchanged. |

Never replace a selected over with a new one while retaining the old selection. Always clear selection when window identity changes.

## 7. Communication and AI

**Chat.** Limit to 500 characters with a remaining counter near the limit. Enter sends on desktop, Shift+Enter adds a line and IME composition never submits. Provide an explicit Send control. Only the sender sees a pending preview. Match HTTP and socket results by message ID. On 422 remove the preview, restore the draft for editing and explain the moderation decision without broadcasting it. On 429 show the server retry countdown and keep editing enabled. On 503 preserve the draft. Never auto-resend. Provide report confirmation and replace removed content with “Message removed”.

**Commentary.** Render a short factual outcome immediately. Merge validated AI text by ballSeq without changing row order. Mark generated lines “AI commentary”. For late arrivals preserve scroll anchor and avoid a second score announcement. At innings end show a verified summary and exactly three highlights with links to the supporting delivery or range.

**Ask.** Keep private questions visually distinct from public chat. Suggestions include “Who’s the top scorer?” and “How many runs came in the last over?” Show “Checking match data…” during submission. Label the actual evidence sequence when available. Keep prior answers fixed as play advances. Offer “Ask again” for a current answer. Display a refusal as a normal answer and provider failure as a retryable error. Never infer a missing number in the browser.

**Voice, B3.** Request microphone permission only on activation. Show Listening, Stop and Cancel. Let the fan edit the transcript before sending. Handle silence, unavailable language and denial with a text fallback. Include a Stop playback button. Stop recording on navigation and discard audio.

## 8. Installation and wicket alerts

- **B1 Wicket alerts.** Explain that notifications may appear on the lock screen. Request permission only on enable. Show Enabled only after server confirmation. Offer device-specific opt-out, instructions after denial and an in-app wicket indicator when unavailable. Open the relevant fixture on click. If the cycle changed, show the original wicket context separately.
- **B2 Offline PWA.** Offer Install from settings with browser-specific guidance when available. No blocking banner. After a successful save show “Scorecard available offline” with timestamp. Without a saved score show “Connect once to save this match”. On cold offline launch load the shell, cached scorecard and recent commentary. Never show a cached score as live. When storage fails keep the live view usable.
- **Limitations.** Test supported regular sessions for push, installation and voice. Incognito visitors must still access all core public surfaces without a permission prompt.

## 9. Extras and data visualizations

All charts include a plain-language takeaway, axes with units, keyboard and touch detail, and a table alternative. Use team labels plus line styles. Preserve the selected innings and distinguish partial overs.

| ID | Visual and interaction |
|---|---|
| X1 | Replay by attempt with range input, Previous, Next and Return to live. Wides and no-balls remain separate stops. |
| X2 | Manhattan bars show team runs per over. Worm lines plot cumulative runs against legal balls. CRR line uses unrounded totals. Identify illegal attempts at the same legal count. |
| X3 | Partnership rows show pair runs and balls. Wicket timeline shows score and over. Show bat-run distribution and extras separately to avoid double counting. |
| X4 | Wagon wheel draws only recorded direction and distance. Show coverage count. Hide plotting area if data is absent. |
| X5 | Momentum shows the latest 12 legal balls including intervening extras. Link verified AI turning points to source deliveries. No fictional win probability. |
| X6 | Three labelled audience bars show rounded percentages and vote count after authorization. With no votes show “No picks yet”. |
| X7 | Show exact, close, miss and void counts, bucket accuracy, current and longest streak. Award badges for first correct pick and three consecutive exact picks. |
| X8 | Native share with copy fallback includes fixture, simulated label, over, score and public snapshot URL. Never share account details or tokens. |
| X9 | English and Hindi toggle with English fallback. Optional shortcuts S for score, A for Ask and ? for help. Ignore in editors, dialogs and IME composition. Offer disable setting. |
| X10 | Data saver defers imagery, charts and history prefetch. Preserve score, live delivery stream and full reconnect recovery. |
| X11 | Fans see connection health and last update. Admins see connections by instance, event lag, queue age, moderation failures and commentary coverage. |

## 10. Motion and accessibility

| Trigger | Default motion | Reduced motion or data saver |
|---|---|---|
| Score changes | Apply number immediately, fade highlight over 160 ms | Instant replacement |
| Four or six | 220 ms chip emphasis, scale 1 to 1.06 to 1 | Static labelled chip |
| Wicket | 280 ms inline accent, dismissal remains readable | Static wicket label |
| Pick confirmed or rank changes | 180 ms check or position transition | Text result and direction |
| Panel opens | 180 ms ease-out, no page shift | Instant |
| Loading and connection | Quiet progress indicator with text | Text only |

Cancel stale animations when a newer event arrives. No flashing, autoplay audio, forced scrolling or full-screen celebrations. Never animate replayed balls as fresh events.

Target WCAG 2.2 AA. Use skip links, semantic landmarks, one page heading, labelled controls, captions and scoped headers on tables, visible focus and logical DOM order. Mark active routes and identify striker in text. Dialogs trap focus, close with Escape and restore the trigger. Announce score updates with one polite atomic status region, for example “India 142 for 3 after 14 overs and 4 balls. Four runs.” Let users pause announcements. Do not put the entire feed in a live region. Associate errors with fields and focus the first invalid field after submit.

## 11. Implementation handoff and integration gaps

Share MatchShell, ScoreHeader, ConnectionStatus, OverStrip, PredictionCard, CommentaryList, Leaderboard, ChatComposer, AskPanel, InsightChart and PermissionSettings across routes. Keep server snapshots in TanStack Query, contiguous match state in one external store and transient form state local. Use stable match, cycle and sequence keys. Split expensive charts and admin panels out of the initial bundle.

| Missing or partial interface | Required decision before enabling the control |
|---|---|
| Historical links and completed fixture directory | Define cycle listing and snapshot-at-sequence lookup or reconstruct from retained history. Proposed URL uses cycleId and seq query parameters. |
| Admin diagnostics, report queue and user restrictions | Add authenticated read and restriction endpoints. Current contract supplies simulation and chat removal only for these actions. |
| Cross-cycle personal history and all-time streaks | Confirm pagination scope and provide user totals or compute from complete authorized history. |
| Countdown and live batter figures | Add authoritative timing if a countdown is shown. Load scorecard counters with sequence checks and reconcile subsequent deliveries. |
| Chat pending-message correlation | Current response ID supports final deduplication. Keep pending state in the composer until receipt to avoid duplicate visible rows. |

Keep incomplete controls hidden in production and record their status in README. Never substitute invented metrics.

## 12. Acceptance checklist

- [ ] Compare the shell, connected match, full scorecard, prediction receipt and offline cold start against DESIGN.md. Replace any Phase 00 navy/lime tokens still rendered by shared components.
- [ ] At 375 × 812 verify the fixture, simulation status, score, overs and latest delivery appear before scrolling. At 1440 px confirm one score band and one composer.
- [ ] Check the 145/4 at 15.5 → wide → six sequence. The overs stay 15.5 on the wide, then move to 16.0 with 152/4. Replayed balls never pulse.
- [ ] Verify no duplicate latest entry, focus loss, layout jump on late AI text or glow in reduced-motion and data-saver modes.

- [ ] Capture phone layouts at 320, 375 and 430 px, tablet at 768 px and desktop at 1024 and 1440 px. Check landscape, 200% zoom, increased text spacing, long names and Hindi. No page-level horizontal scrolling.
- [ ] Verify sticky score, virtual keyboard, safe areas, wrapped illegal deliveries, last chat message and visible focused controls.
- [ ] Test keyboard-only navigation, screen reader score announcement, pause, reduced motion, contrast, chart alternatives and error recovery.
- [ ] Open incognito, watch a boundary, switch tabs, lose network for 30 seconds and return. Verify ordered catch-up, no replay celebrations and intact draft.
- [ ] Race a prediction against a first wide, test receipt recovery, all scoring outcomes and a void. Verify the next window never inherits a pick.
- [ ] Exercise moderation, sixth-message limit, AI refusal, delayed commentary, exactly three highlights and permissions denied.
- [ ] Verify actual background wicket push, cold offline scorecard and spoken question on supported devices. Test logout, fan denial and admin timeout.
- [ ] Record browser, device, viewport, build SHA, screenshots and pass/fail per scenario. This document specifies expected behavior. UI implementation and device verification remain outstanding.

