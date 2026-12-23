# Krikbuzz Live — UI and UX specification

**Version 1.0 · 23 December 2026 · Design handoff for the 27 December build**

[Product requirements](./PRD.md) · [API contract](./API_CONTRACT.md) · [Architecture](./ARCHITECTURE.md) · [Database](./DATABASE_SCHEMA.md)

## 1. Product experience

A fan opening the link should immediately recognize the batting side, score, over, last delivery and freshness of the feed. A fan returning after a network interruption should know whether the displayed score is current. Reading older commentary, typing or inspecting a previous innings must never be interrupted by a live update.

**First visit.** Open the active simulated fixture directly at / with the match switcher available. No welcome carousel, permission prompt or authentication wall. Use “Krikbuzz Live” in the header and “Every Ball. Every Moment. Live.” on installation and account surfaces. Keep “Simulated” visible even when the connection is healthy.

**Design fixture.** Use the API example of India 142/3 at 14.4 against Australia. Show Kohli on strike, Sharma at the other end, Starc bowling, CRR 9.68 and the latest four. Offer over 16. A six now makes 148/3 at 14.5. A subsequent wide makes 149/3 at 14.5. Each attempt adds a chip. These are design fixtures only. Production components must render supplied data and must never invent missing player statistics.

## 2. Visual system

Use a compact dark broadcast layout. Reserve the largest type for the score, lime for primary actions and amber for the prediction prompt. Prefer one continuous score surface with dividers. Avoid a separate card for every statistic.

| Token | Value | Usage |
|---|---|---|
| canvas | #08111F | Page, dark ink on bright buttons |
| surface | #101D30 | Score panel, sheets and navigation |
| text | #F8FAFC | Headings, score and body |
| muted | #94A3B8 | Secondary labels and timestamps |
| action | #B7F34A | Primary fill and selected outline |
| positive | #16C784 | Confirmed, connected and correct |
| link | #4DA3FF | Links, four chip and keyboard focus on dark surfaces |
| prediction | #FFB547 | Upcoming window and close pick |
| live | #FF4757 | Live dot, wicket and error icon |

Use canvas ink over every bright fill. Pair icons with text, including status and validation. Selected states include a checkmark or underline. On bright surfaces use a dark inner focus edge and an outer light outline. Keep secondary text opaque.

| Type | Phone size / line height | Desktop size / line height |
|---|---|---|
| Score, Inter 800 tabular | 48 / 52 | 64 / 68 |
| Section title, Space Grotesk 700 | 20 / 26 | 24 / 30 |
| Key number, Inter 600 tabular | 18 / 24 | 20 / 26 |
| Body and inputs, Inter 400 | 16 / 24 | 16 / 24 |
| Table label, Inter 500 | 14 / 20 | 14 / 20 |
| Metadata, Inter 500 | 12 / 18 | 13 / 18 |

All dimensions are CSS pixels at default zoom. Implement type in rem. Use a Devanagari-capable fallback such as Noto Sans Devanagari. Let Hindi copy wrap. Keep runs and wickets together. Use spacing steps 4, 8, 12, 16, 20, 24, 32 and 48. Radii are 8 for inputs, 12 for panels and full for chips. Use 20–24 px Lucide icons inside targets at least 44 × 44. A noninteractive ball chip may be 32 px. Buttons have a minimum height of 48.

## 3. Responsive composition

| Viewport | Layout and behavior |
|---|---|
| 320–359 | 12 px gutters, one column, 40 px score if needed, stacked secondary metrics, wrap bucket options if text expands |
| 360–767 | 16 px gutters, 12 px gaps, full-width score and next-over card, bottom navigation |
| 768–1023 | 24 px gutters, score and main content with a collapsible secondary panel. Use a drawer for chat if either column would drop below 320 px. |
| 1024–1279 | 24 px gutters, main column plus 320 px right rail with 20 px gap. Match selector moves into header. |
| 1280+ | Centre a maximum 1440 px shell. Use 216 px left rail, flexible centre, 336 px right rail and 24 px gaps. Left rail holds fixture, navigation and personal stats. Right rail holds next pick, ranks and chat or Ask. |

### Phone anatomy at 375 × 812

1. A 52 px header holds brand, labelled connection indicator and account action.
2. Show “India vs Australia · Simulated”, batting team, score and over, then CRR and chase metrics. Reserve roughly 160 px. No target placeholder in innings one.
3. Show both batters with runs and balls, strike indicator and bowler figures in compact rows. Keep their names readable and align figures on the right.
4. Label the current over and render attempts chronologically. Use 0, 1, 2, 3, 4, 6, W, Wd, Nb, B and Lb with accessible full descriptions. Show compound outcomes such as Nb+4 and Wd+W. Wrap excess attempts and reserve no artificial seventh-ball limit.
5. Show the prediction question, three choices and confirmation. Follow with the active content and secondary match navigation. On short screens prioritize score and latest attempt over fitting the whole card above the fold.
6. Fix a 64 px bottom bar plus safe-area inset with Live, Scorecard, Predict, Chat and Ask. Keep Commentary, Insights and Leaderboard accessible from the match header. Use the Ask destination as the phone shortcut. No duplicate floating control.

On scroll, replace the expanded header with a compact score strip showing team, score, overs and freshness. Reserve matching scroll padding. In landscape with less than 480 px height, collapse the header and allow normal document scrolling. When the software keyboard opens, hide bottom navigation and anchor the composer above the visual viewport. Restore it on blur. Never cover the last message, focus ring or action.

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

- [ ] Capture phone layouts at 320, 375 and 430 px, tablet at 768 px and desktop at 1024 and 1440 px. Check landscape, 200% zoom, increased text spacing, long names and Hindi. No page-level horizontal scrolling.
- [ ] Verify sticky score, virtual keyboard, safe areas, wrapped illegal deliveries, last chat message and visible focused controls.
- [ ] Test keyboard-only navigation, screen reader score announcement, pause, reduced motion, contrast, chart alternatives and error recovery.
- [ ] Open incognito, watch a boundary, switch tabs, lose network for 30 seconds and return. Verify ordered catch-up, no replay celebrations and intact draft.
- [ ] Race a prediction against a first wide, test receipt recovery, all scoring outcomes and a void. Verify the next window never inherits a pick.
- [ ] Exercise moderation, sixth-message limit, AI refusal, delayed commentary, exactly three highlights and permissions denied.
- [ ] Verify actual background wicket push, cold offline scorecard and spoken question on supported devices. Test logout, fan denial and admin timeout.
- [ ] Record browser, device, viewport, build SHA, screenshots and pass/fail per scenario. This document specifies expected behavior. UI implementation and device verification remain outstanding.
