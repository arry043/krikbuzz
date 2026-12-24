# Supported T20 Cricket Rules & Simulation Scope

## Supported Rules (`@krikbuzz/cricket-engine`)

- **Overs & Balls**: 20 overs per innings, 6 legal deliveries per over (`formatOvers(legalBalls)` using integer division/modulo, never floats).
- **Outcomes**: Dot, 1, 2, 3, 4, 6, Wide (1+ runs, illegal), No-Ball (1 penalty + bat runs, illegal, activates Free Hit), Bye (legal, not charged to bowler), Leg-Bye (legal, not charged to bowler).
- **Free Hit**: Activated on `no_ball`, preserved across `wide` / consecutive `no_ball`, cleared on next legal delivery. Restricts dismissals to `run_out`.
- **Dismissals**: `bowled`, `caught`, `lbw`, `stumped` (credit bowler), and `run_out` (no bowler credit). Wickets capped at 10; dismissed batters cannot return.
- **Strike Rotation**: Odd physical runs swap ends; boundaries (`4`, `6`) have 0 physical runs; end of completed over swaps ends.
- **Bowling**: Eligible bowlers only, max 4 overs (24 legal balls) per bowler, no consecutive overs by the same bowler, quota-aware selection prevents dead-ends.
- **Innings & Match Result**: Innings ends at 120 legal balls, 10 wickets, or chase achieved (`runs >= target`). Supports win by wickets, win by runs, and tie.
- **Continuous Cycle Rollover**: On match completion, closes `match_cycles` with `end_seq` and `result`, creates `cycle_no + 1` with `start_seq = final_seq + 1`, swaps initial batting side on even cycles, and continues `last_seq` monotonically.

## Intentionally Simplified / Unsupported Conditions

- Rain interruptions, Duckworth-Lewis-Stern (DLS), Super Overs, concussion replacements, retired hurt, obstructing the field, and penalty-run disputes are out of scope for the simulated T20 demo.
