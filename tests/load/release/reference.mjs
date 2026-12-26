import { execFile } from "node:child_process";
import { promisify } from "node:util";
import assert from "node:assert/strict";
const query = async (sql) => {
  const { stdout } = await promisify(execFile)(
    "psql",
    ["-XAt", "-v", "ON_ERROR_STOP=1", "-c", sql],
    {
      env: {
        ...process.env,
        PGOPTIONS: "-c default_transaction_read_only=on -c statement_timeout=5000 -c timezone=UTC",
      },
      timeout: 8000,
      maxBuffer: 8e6,
    },
  );
  return JSON.parse(stdout);
};
export async function boundary() {
  const c0 = Date.now();
  const { seq, clock } = await query(
    "select json_build_object('seq',max(seq),'clock',extract(epoch from clock_timestamp())*1000) from balls where match_id='demo' and not pg_is_in_recovery()",
  );
  const c3 = Date.now(),
    mono = performance.now();
  assert(Number.isSafeInteger(seq) && seq > 0);
  return { seq, c0, s1: clock, s2: clock, c3, mono };
}
export async function history(S, E) {
  assert(Number.isSafeInteger(S) && Number.isSafeInteger(E) && E > S);
  return query(`select json_agg(jsonb_build_object('type','ball','matchId',b.match_id,'cycleId',c.cycle_no,'seq',b.seq,'innings',b.innings,'over',b.over_no,
 'ball',case when b.is_legal and (b.score->>'legalBalls')::int%6=0 then 6 else (b.score->>'legalBalls')::int%6 end,'deliveryInOver',b.delivery_in_over,'striker',s.name,'nonStriker',n.name,'bowler',w.name,'runs',b.bat_runs+b.extras,'batRuns',b.bat_runs,'extras',b.extras,'extraType',b.extra_type,'isLegal',b.is_legal,'isWicket',b.dismissed_id is not null,'dismissal',b.dismissal::jsonb - 'dismissedPlayerId' - 'creditedBowlerId','score',b.score,'timestamp',to_char(b.occurred_at,'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')) || case when b.shot is null or b.shot='null'::jsonb then '{}'::jsonb else jsonb_build_object('shot',b.shot) end order by b.seq)
 from balls b join match_cycles c on c.id=b.cycle_id join players s on s.id=b.striker join players n on n.id=b.non_striker join players w on w.id=b.bowler where b.match_id='demo' and b.seq between ${S} and ${E + 1} and not pg_is_in_recovery()`);
}
