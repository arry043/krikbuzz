begin isolation level repeatable read read only;
select now(),version(),count(*),min(seq),max(seq),count(distinct seq),count(*) filter(where not is_legal),count(dismissed_id),sum(extras) from balls where match_id='demo';
with b as (
 select *,sum(bat_runs+extras) over w as r,count(dismissed_id) over w as k,count(*) filter(where is_legal) over w as l,lead(striker) over w as following,lead(non_striker) over w as partner,lag(occurred_at) over(order by seq) as prev from balls where match_id='demo' window w as (partition by cycle_id,innings order by seq)
), facts as (
 select *,((bat_runs+extras-case when extra_type in ('wide','no_ball') then 1 else 0 end)%2=1)<>(is_legal and l%6=0) swap from b
)
select c.cycle_no,b.innings,min(seq),max(seq),count(*),max(r),max(k),max(l),count(*) filter(where (score->>'runs')::int<>r or (score->>'legalBalls')::int<>l or (score->>'wickets')::int<>k or over_no<>1+(l-is_legal::int)/6),count(*) filter(where dismissed_id is null and (following<>case when swap then non_striker else striker end or partner<>case when swap then striker else non_striker end)),max(extract(epoch from occurred_at-prev)), count(*) filter(where occurred_at-prev>interval '3 sec')
from facts b join match_cycles c on b.cycle_id=c.id group by 1,2 order by 1,2;
with agg as (select cycle_id,innings,striker,sum(bat_runs) r,count(*) filter(where extra_type is distinct from 'wide') faced,count(*) filter(where is_legal) legal from balls where match_id='demo' group by 1,2,3)
select count(*),count(*) filter(where s.runs is distinct from a.r),count(*) filter(where s.balls is distinct from a.faced),count(*) filter(where s.balls is distinct from a.legal) from agg a join innings i on a.cycle_id=i.cycle_id and a.innings=i.innings_no left join batting_stats s on s.innings_id=i.id and s.player_id=a.striker;
select status,count(*),min(attempts),max(attempts),count(distinct ball_id) from commentaries group by 1;
select c.cycle_no,i.innings_no,i.final_seq,s.status,jsonb_array_length(s.highlights),s.attempts from innings_summaries s join innings i on i.id=s.innings_id join match_cycles c on c.id=i.cycle_id;
select p.status,p.bucket,p.points,o.runs,count(*) from predictions p join overs o using(cycle_id,innings,over_no) group by 1,2,3,4;
select destination,kind,count(*),count(*) filter(where published_at is null),max(attempts) from outbox_events group by 1,2;
commit;
