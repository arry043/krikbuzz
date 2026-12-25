# PHASE-14 Data Saver (X10)

- `usePreferencesStore.dataSaver` disables decorative score animations (`ScoreHeader` `animateScore={!reducedMotion && !dataSaver}`) and non-essential background polling while keeping the authoritative WebSocket delivery stream active.
- Chart code on `/matches/[id]/insights` is route-isolated from the initial `/` and `/matches/[id]` live score routes.
