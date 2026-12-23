# Krikbuzz Live — Database schema

**v1.0 · 23 December 2026 · PostgreSQL · Prisma ORM 6.19.0**

Companion to [PRD.md](./PRD.md) and [ARCHITECTURE.md](./ARCHITECTURE.md). This specification contains a complete Prisma schema and a required PostgreSQL migration supplement. Apply both. The public contract stays unchanged.

## 1. Storage map

| Domain | Tables | Source of truth |
|---|---|---|
| Access | users, sessions | Normalized email, password hash, server role and revocable refresh token family |
| Fixture | teams, players, matches, match_cycles | Permanent match identity with a frozen roster and rules for each repetition |
| Live state | match_state, innings, overs, balls | Append-only delivery facts and transactional checkpoints |
| Statistics | batting_stats, bowling_stats, partnerships | Rebuildable counters for each innings |
| Competition | predictions, leaderboard_entries | Immutable picks after acceptance, one resolution and derived ranks |
| Community | chat_messages, moderation_logs, admin_audit_logs | Approved public messages and restricted decision records |
| AI | commentaries, innings_summaries, ask_history | Source-linked output and minimal optional evidence |
| Delivery | push_subscriptions, notification_deliveries, outbox_events | Consent, retry state and durable event dispatch |

```mermaid
erDiagram
  MATCH ||--o{ MATCH_CYCLE : repeats
  MATCH ||--o| MATCH_STATE : tracks
  MATCH_CYCLE ||--o{ INNINGS : contains
  INNINGS ||--o{ OVER : schedules
  OVER ||--o{ BALL : records
  OVER ||--o{ PREDICTION : accepts
  USER ||--o{ PREDICTION : submits
  USER ||--o{ LEADERBOARD_ENTRY : earns
  MATCH_CYCLE ||--o{ LEADERBOARD_ENTRY : ranks
  BALL ||--o| COMMENTARY : supports
  INNINGS ||--o| INNINGS_SUMMARY : supports
```

### Identity and API mapping

- matches.id is the URL identifier, including `demo`. Internal cycle_id is a UUID. Emit cycle_no as numeric cycleId alongside matchId to match the PRD fixture. Resolve this pair server-side. Never compare the public cycle number directly to a UUID.
- Use one-based innings and over_no. delivery_in_over counts attempts. Derive ball from the post-delivery legal count within the over. A sixth legal ball displays ball 6 and advances score.overs to the next whole over. Never use the overs display string in arithmetic.
- seq is a match-wide bigint. Validate the safe integer range before converting to JSON numbers. Store time in UTC. Prisma supplies uuid() on client writes. SQL inserts must supply UUIDs explicitly, for example with gen_random_uuid().
- Public ball runs equal bat_runs + extras. isWicket follows dismissed_id. extra_type uses wide, no_ball, bye, leg_bye or NULL. Store the no-ball penalty plus non-bat extras in extras when applicable. The engine uses the saved breakdown for bowler attribution.
- Restrict direct database writes to trusted services. Constraints enforce structural consistency. Roster membership, delivery legality, sequential progression, role checks and time windows are application invariants inside the transactions below.

### JSON contracts

Validate JSON against versioned shared schemas on write and read. Reject unknown versions until a migration or compatibility reader exists.

| Field | Required information |
|---|---|
| roster, skill | Frozen IDs, names, team assignments, batting order and skill weights. Store initial batting side and simulation parameters with the roster. |
| snapshot | Schema version, innings, batting side, striker and partner, bowler, free hit, target, score, legal count, over attempts and active partnership |
| window | Nullable derived cache of eligible innings, over and cycle. The locked over row decides eligibility. |
| score, shot | Post-ball runs, wickets, legalBalls, legalInOver, overs, runRate, extra breakdown and bowler charge. Optional known shot type, direction and distance only. |
| result, dismissal | Outcome, winner and margin or tie. Dismissal type, credited bowler if applicable and known fielders. |
| evidence, highlights | Snapshot sequence, verified facts, source IDs and operation version. Three distinct highlights with supporting IDs on ready summaries. |
| preferences, detail, payload | Allowlisted UI preferences, redacted audit context and versioned event envelopes with stable event IDs. Never include bearer tokens or provider secrets. |

## 2. Prisma schema

Save this block as `packages/database/prisma/schema.prisma`. Relations named ref_* point to parents. via_* fields represent reverse traversal. Only scalar columns persist.

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url = env("DATABASE_URL")
}

model User {
  id String @id @default(uuid()) @db.Uuid
  created_at DateTime @default(now()) @db.Timestamptz(3)
  email String @unique
  password_hash String
  name String
  avatar String?
  role String @default("fan")
  restricted_until DateTime? @db.Timestamptz(3)
  preferences Json?
  via_Session_user_id Session[] @relation("Session_user_id")
  via_Prediction_user_id Prediction[] @relation("Prediction_user_id")
  via_LeaderboardEntry_user_id LeaderboardEntry[] @relation("LeaderboardEntry_user_id")
  via_ChatMessage_user_id ChatMessage[] @relation("ChatMessage_user_id")
  via_ModerationLog_user_id ModerationLog[] @relation("ModerationLog_user_id")
  via_AdminAuditLog_actor_id AdminAuditLog[] @relation("AdminAuditLog_actor_id")
  via_AskHistory_user_id AskHistory[] @relation("AskHistory_user_id")
  via_PushSubscription_user_id PushSubscription[] @relation("PushSubscription_user_id")
  @@map("users")
}

model Session {
  id String @id @default(uuid()) @db.Uuid
  created_at DateTime @default(now()) @db.Timestamptz(3)
  user_id String @db.Uuid
  token_hash String @unique
  family String
  expires_at DateTime @db.Timestamptz(3)
  revoked_at DateTime? @db.Timestamptz(3)
  ref_user_id User @relation("Session_user_id", fields: [user_id], references: [id], onDelete: Restrict, onUpdate: Restrict)
  @@index([user_id,expires_at])
  @@map("sessions")
}

model Team {
  id String @id @default(uuid()) @db.Uuid
  created_at DateTime @default(now()) @db.Timestamptz(3)
  name String @unique
  short_code String @unique
  via_Player_team_id Player[] @relation("Player_team_id")
  via_MatchCycle_team_a MatchCycle[] @relation("MatchCycle_team_a")
  via_MatchCycle_team_b MatchCycle[] @relation("MatchCycle_team_b")
  via_Innings_batting_team Innings[] @relation("Innings_batting_team")
  via_Innings_bowling_team Innings[] @relation("Innings_bowling_team")
  @@map("teams")
}

model Player {
  id String @id @default(uuid()) @db.Uuid
  created_at DateTime @default(now()) @db.Timestamptz(3)
  team_id String @db.Uuid
  name String
  skill Json
  ref_team_id Team @relation("Player_team_id", fields: [team_id], references: [id], onDelete: Restrict, onUpdate: Restrict)
  via_Ball_striker Ball[] @relation("Ball_striker")
  via_Ball_non_striker Ball[] @relation("Ball_non_striker")
  via_Ball_bowler Ball[] @relation("Ball_bowler")
  via_Ball_dismissed_id Ball[] @relation("Ball_dismissed_id")
  via_BattingStat_player_id BattingStat[] @relation("BattingStat_player_id")
  via_BowlingStat_player_id BowlingStat[] @relation("BowlingStat_player_id")
  via_Partnership_first_player Partnership[] @relation("Partnership_first_player")
  via_Partnership_second_player Partnership[] @relation("Partnership_second_player")
  @@index([team_id])
  @@map("players")
}

model Match {
  id String @id
  created_at DateTime @default(now()) @db.Timestamptz(3)
  title String
  format String
  status String @default("live")
  via_MatchCycle_match_id MatchCycle[] @relation("MatchCycle_match_id")
  via_MatchState_match_id MatchState? @relation("MatchState_match_id")
  via_Ball_match_id Ball[] @relation("Ball_match_id")
  via_ChatMessage_match_id ChatMessage[] @relation("ChatMessage_match_id")
  via_ModerationLog_match_id ModerationLog[] @relation("ModerationLog_match_id")
  via_PushSubscription_match_id PushSubscription[] @relation("PushSubscription_match_id")
  via_OutboxEvent_match_id OutboxEvent[] @relation("OutboxEvent_match_id")
  @@map("matches")
}

model MatchCycle {
  id String @id @default(uuid()) @db.Uuid
  created_at DateTime @default(now()) @db.Timestamptz(3)
  match_id String
  cycle_no Int
  team_a String @db.Uuid
  team_b String @db.Uuid
  roster Json
  rules_version String
  seed String
  start_seq BigInt
  end_seq BigInt?
  result Json?
  ref_match_id Match @relation("MatchCycle_match_id", fields: [match_id], references: [id], onDelete: Restrict, onUpdate: Restrict)
  ref_team_a Team @relation("MatchCycle_team_a", fields: [team_a], references: [id], onDelete: Restrict, onUpdate: Restrict)
  ref_team_b Team @relation("MatchCycle_team_b", fields: [team_b], references: [id], onDelete: Restrict, onUpdate: Restrict)
  via_MatchState_cycle_id MatchState[] @relation("MatchState_cycle_id")
  via_Innings_cycle_id Innings[] @relation("Innings_cycle_id")
  via_LeaderboardEntry_cycle_id LeaderboardEntry[] @relation("LeaderboardEntry_cycle_id")
  via_AskHistory_cycle_id AskHistory[] @relation("AskHistory_cycle_id")
  via_OutboxEvent_cycle_id OutboxEvent[] @relation("OutboxEvent_cycle_id")
  @@unique([match_id,cycle_no])
  @@unique([id,match_id])
  @@map("match_cycles")
}

model MatchState {
  id String @id @default(uuid()) @db.Uuid
  created_at DateTime @default(now()) @db.Timestamptz(3)
  match_id String
  cycle_id String @db.Uuid
  last_seq BigInt @default(0)
  next_due_at DateTime @db.Timestamptz(3)
  rng_position BigInt @default(0)
  snapshot Json
  window Json?
  revision BigInt @default(0)
  ref_match_id Match @relation("MatchState_match_id", fields: [match_id], references: [id], onDelete: Restrict, onUpdate: Restrict)
  ref_cycle_id MatchCycle @relation("MatchState_cycle_id", fields: [cycle_id], references: [id], onDelete: Restrict, onUpdate: Restrict)
  @@unique([match_id])
  @@index([next_due_at])
  @@map("match_state")
}

model Innings {
  id String @id @default(uuid()) @db.Uuid
  created_at DateTime @default(now()) @db.Timestamptz(3)
  cycle_id String @db.Uuid
  innings_no Int
  batting_team String @db.Uuid
  bowling_team String @db.Uuid
  runs Int @default(0)
  wickets Int @default(0)
  legal_balls Int @default(0)
  target Int?
  final_seq BigInt?
  status String @default("pending")
  ref_cycle_id MatchCycle @relation("Innings_cycle_id", fields: [cycle_id], references: [id], onDelete: Restrict, onUpdate: Restrict)
  ref_batting_team Team @relation("Innings_batting_team", fields: [batting_team], references: [id], onDelete: Restrict, onUpdate: Restrict)
  ref_bowling_team Team @relation("Innings_bowling_team", fields: [bowling_team], references: [id], onDelete: Restrict, onUpdate: Restrict)
  via_BattingStat_innings_id BattingStat[] @relation("BattingStat_innings_id")
  via_BowlingStat_innings_id BowlingStat[] @relation("BowlingStat_innings_id")
  via_Partnership_innings_id Partnership[] @relation("Partnership_innings_id")
  via_InningsSummary_innings_id InningsSummary? @relation("InningsSummary_innings_id")
  children_Over Over[]
  @@unique([cycle_id,innings_no])
  @@map("innings")
}

model Over {
  id String @id @default(uuid()) @db.Uuid
  created_at DateTime @default(now()) @db.Timestamptz(3)
  cycle_id String @db.Uuid
  innings Int
  over_no Int
  runs Int @default(0)
  legal_balls Int @default(0)
  first_seq BigInt?
  final_seq BigInt?
  status String @default("pending")
  settled_at DateTime? @db.Timestamptz(3)
  parent Innings @relation(fields: [cycle_id, innings], references: [cycle_id, innings_no], onDelete: Restrict, onUpdate: Restrict)
  children_Ball Ball[]
  children_Prediction Prediction[]
  @@unique([cycle_id,innings,over_no])
  @@map("overs")
}

model Ball {
  id String @id @default(uuid()) @db.Uuid
  created_at DateTime @default(now()) @db.Timestamptz(3)
  match_id String
  cycle_id String @db.Uuid
  innings Int
  over_no Int
  seq BigInt
  delivery_in_over Int
  striker String @db.Uuid
  non_striker String @db.Uuid
  bowler String @db.Uuid
  bat_runs Int
  extras Int
  extra_type String?
  is_legal Boolean
  dismissed_id String? @db.Uuid
  dismissal String?
  shot Json?
  score Json
  occurred_at DateTime @db.Timestamptz(3)
  ref_match_id Match @relation("Ball_match_id", fields: [match_id], references: [id], onDelete: Restrict, onUpdate: Restrict)
  ref_striker Player @relation("Ball_striker", fields: [striker], references: [id], onDelete: Restrict, onUpdate: Restrict)
  ref_non_striker Player @relation("Ball_non_striker", fields: [non_striker], references: [id], onDelete: Restrict, onUpdate: Restrict)
  ref_bowler Player @relation("Ball_bowler", fields: [bowler], references: [id], onDelete: Restrict, onUpdate: Restrict)
  ref_dismissed_id Player? @relation("Ball_dismissed_id", fields: [dismissed_id], references: [id], onDelete: Restrict, onUpdate: Restrict)
  via_Commentary_ball_id Commentary? @relation("Commentary_ball_id")
  via_NotificationDelivery_ball_id NotificationDelivery[] @relation("NotificationDelivery_ball_id")
  parent Over @relation(fields: [cycle_id, innings, over_no], references: [cycle_id, innings, over_no], onDelete: Restrict, onUpdate: Restrict)
  @@unique([match_id,seq])
  @@unique([cycle_id,innings,over_no,delivery_in_over])
  @@index([cycle_id,innings,seq])
  @@map("balls")
}

model BattingStat {
  id String @id @default(uuid()) @db.Uuid
  created_at DateTime @default(now()) @db.Timestamptz(3)
  innings_id String @db.Uuid
  player_id String @db.Uuid
  runs Int @default(0)
  balls Int @default(0)
  fours Int @default(0)
  sixes Int @default(0)
  dismissal Json?
  ref_innings_id Innings @relation("BattingStat_innings_id", fields: [innings_id], references: [id], onDelete: Restrict, onUpdate: Restrict)
  ref_player_id Player @relation("BattingStat_player_id", fields: [player_id], references: [id], onDelete: Restrict, onUpdate: Restrict)
  @@unique([innings_id,player_id])
  @@map("batting_stats")
}

model BowlingStat {
  id String @id @default(uuid()) @db.Uuid
  created_at DateTime @default(now()) @db.Timestamptz(3)
  innings_id String @db.Uuid
  player_id String @db.Uuid
  legal_balls Int @default(0)
  conceded Int @default(0)
  wickets Int @default(0)
  dots Int @default(0)
  maidens Int @default(0)
  ref_innings_id Innings @relation("BowlingStat_innings_id", fields: [innings_id], references: [id], onDelete: Restrict, onUpdate: Restrict)
  ref_player_id Player @relation("BowlingStat_player_id", fields: [player_id], references: [id], onDelete: Restrict, onUpdate: Restrict)
  @@unique([innings_id,player_id])
  @@map("bowling_stats")
}

model Partnership {
  id String @id @default(uuid()) @db.Uuid
  created_at DateTime @default(now()) @db.Timestamptz(3)
  innings_id String @db.Uuid
  first_player String @db.Uuid
  second_player String @db.Uuid
  start_seq BigInt
  end_seq BigInt?
  runs Int @default(0)
  balls Int @default(0)
  ref_innings_id Innings @relation("Partnership_innings_id", fields: [innings_id], references: [id], onDelete: Restrict, onUpdate: Restrict)
  ref_first_player Player @relation("Partnership_first_player", fields: [first_player], references: [id], onDelete: Restrict, onUpdate: Restrict)
  ref_second_player Player @relation("Partnership_second_player", fields: [second_player], references: [id], onDelete: Restrict, onUpdate: Restrict)
  @@unique([innings_id,start_seq])
  @@map("partnerships")
}

model Prediction {
  id String @id @default(uuid()) @db.Uuid
  created_at DateTime @default(now()) @db.Timestamptz(3)
  user_id String @db.Uuid
  cycle_id String @db.Uuid
  innings Int
  over_no Int
  bucket String
  status String @default("pending")
  points Int?
  resolved_seq BigInt?
  ref_user_id User @relation("Prediction_user_id", fields: [user_id], references: [id], onDelete: Restrict, onUpdate: Restrict)
  parent Over @relation(fields: [cycle_id, innings, over_no], references: [cycle_id, innings, over_no], onDelete: Restrict, onUpdate: Restrict)
  @@unique([user_id,cycle_id,innings,over_no])
  @@index([cycle_id,innings,over_no,status])
  @@map("predictions")
}

model LeaderboardEntry {
  created_at DateTime @default(now()) @db.Timestamptz(3)
  cycle_id String @db.Uuid
  user_id String @db.Uuid
  points Int @default(0)
  exact Int @default(0)
  close Int @default(0)
  misses Int @default(0)
  streak Int @default(0)
  ref_cycle_id MatchCycle @relation("LeaderboardEntry_cycle_id", fields: [cycle_id], references: [id], onDelete: Restrict, onUpdate: Restrict)
  ref_user_id User @relation("LeaderboardEntry_user_id", fields: [user_id], references: [id], onDelete: Restrict, onUpdate: Restrict)
  @@id([cycle_id,user_id])
  @@map("leaderboard_entries")
}

model ChatMessage {
  id String @id @default(uuid()) @db.Uuid
  created_at DateTime @default(now()) @db.Timestamptz(3)
  match_id String
  user_id String @db.Uuid
  text String
  removed_at DateTime? @db.Timestamptz(3)
  ref_match_id Match @relation("ChatMessage_match_id", fields: [match_id], references: [id], onDelete: Restrict, onUpdate: Restrict)
  ref_user_id User @relation("ChatMessage_user_id", fields: [user_id], references: [id], onDelete: Restrict, onUpdate: Restrict)
  via_ModerationLog_message_id ModerationLog[] @relation("ModerationLog_message_id")
  @@index([match_id,created_at,id])
  @@map("chat_messages")
}

model ModerationLog {
  id String @id @default(uuid()) @db.Uuid
  created_at DateTime @default(now()) @db.Timestamptz(3)
  match_id String
  user_id String @db.Uuid
  message_id String? @db.Uuid
  decision String
  category String
  request_id String
  ref_match_id Match @relation("ModerationLog_match_id", fields: [match_id], references: [id], onDelete: Restrict, onUpdate: Restrict)
  ref_user_id User @relation("ModerationLog_user_id", fields: [user_id], references: [id], onDelete: Restrict, onUpdate: Restrict)
  ref_message_id ChatMessage? @relation("ModerationLog_message_id", fields: [message_id], references: [id], onDelete: Restrict, onUpdate: Restrict)
  @@index([match_id,created_at])
  @@map("moderation_logs")
}

model AdminAuditLog {
  id String @id @default(uuid()) @db.Uuid
  created_at DateTime @default(now()) @db.Timestamptz(3)
  actor_id String @db.Uuid
  action String
  target String
  request_id String
  detail Json?
  ref_actor_id User @relation("AdminAuditLog_actor_id", fields: [actor_id], references: [id], onDelete: Restrict, onUpdate: Restrict)
  @@index([actor_id,created_at])
  @@map("admin_audit_logs")
}

model Commentary {
  id String @id @default(uuid()) @db.Uuid
  created_at DateTime @default(now()) @db.Timestamptz(3)
  ball_id String @db.Uuid
  status String @default("pending")
  line String?
  evidence Json?
  model String?
  validator String?
  attempts Int @default(0)
  ref_ball_id Ball @relation("Commentary_ball_id", fields: [ball_id], references: [id], onDelete: Restrict, onUpdate: Restrict)
  @@unique([ball_id])
  @@index([status,created_at])
  @@map("commentaries")
}

model InningsSummary {
  id String @id @default(uuid()) @db.Uuid
  created_at DateTime @default(now()) @db.Timestamptz(3)
  innings_id String @db.Uuid
  status String @default("pending")
  paragraph String?
  highlights Json?
  evidence Json?
  model String?
  validator String?
  attempts Int @default(0)
  ref_innings_id Innings @relation("InningsSummary_innings_id", fields: [innings_id], references: [id], onDelete: Restrict, onUpdate: Restrict)
  @@unique([innings_id])
  @@map("innings_summaries")
}

model AskHistory {
  id String @id @default(uuid()) @db.Uuid
  created_at DateTime @default(now()) @db.Timestamptz(3)
  user_id String? @db.Uuid
  cycle_id String @db.Uuid
  as_of_seq BigInt
  intent String
  evidence Json
  expires_at DateTime @db.Timestamptz(3)
  ref_user_id User? @relation("AskHistory_user_id", fields: [user_id], references: [id], onDelete: Restrict, onUpdate: Restrict)
  ref_cycle_id MatchCycle @relation("AskHistory_cycle_id", fields: [cycle_id], references: [id], onDelete: Restrict, onUpdate: Restrict)
  @@index([expires_at])
  @@map("ask_history")
}

model PushSubscription {
  id String @id @default(uuid()) @db.Uuid
  created_at DateTime @default(now()) @db.Timestamptz(3)
  user_id String @db.Uuid
  match_id String
  endpoint_hash String
  encrypted_data String
  enabled Boolean @default(true)
  ref_user_id User @relation("PushSubscription_user_id", fields: [user_id], references: [id], onDelete: Restrict, onUpdate: Restrict)
  ref_match_id Match @relation("PushSubscription_match_id", fields: [match_id], references: [id], onDelete: Restrict, onUpdate: Restrict)
  via_NotificationDelivery_subscription_id NotificationDelivery[] @relation("NotificationDelivery_subscription_id")
  @@unique([match_id,endpoint_hash])
  @@map("push_subscriptions")
}

model NotificationDelivery {
  id String @id @default(uuid()) @db.Uuid
  created_at DateTime @default(now()) @db.Timestamptz(3)
  subscription_id String @db.Uuid
  ball_id String @db.Uuid
  status String @default("pending")
  attempts Int @default(0)
  sent_at DateTime? @db.Timestamptz(3)
  ref_subscription_id PushSubscription @relation("NotificationDelivery_subscription_id", fields: [subscription_id], references: [id], onDelete: Restrict, onUpdate: Restrict)
  ref_ball_id Ball @relation("NotificationDelivery_ball_id", fields: [ball_id], references: [id], onDelete: Restrict, onUpdate: Restrict)
  @@unique([subscription_id,ball_id])
  @@map("notification_deliveries")
}

model OutboxEvent {
  id String @id @default(uuid()) @db.Uuid
  created_at DateTime @default(now()) @db.Timestamptz(3)
  event_key String
  destination String
  match_id String
  cycle_id String? @db.Uuid
  source_seq BigInt?
  kind String
  payload Json
  lease_until DateTime? @db.Timestamptz(3)
  lease_owner String?
  attempts Int @default(0)
  next_retry DateTime @db.Timestamptz(3) @default(now())
  published_at DateTime? @db.Timestamptz(3)
  ref_match_id Match @relation("OutboxEvent_match_id", fields: [match_id], references: [id], onDelete: Restrict, onUpdate: Restrict)
  ref_cycle_id MatchCycle? @relation("OutboxEvent_cycle_id", fields: [cycle_id], references: [id], onDelete: Restrict, onUpdate: Restrict)
  @@unique([event_key,destination])
  @@map("outbox_events")
}
```

## 3. Required PostgreSQL supplement

Append this block to the generated initial migration before applying it. Keep the SQL in version control. Prisma alone does not express these checks, conditional indexes, extra composite references or the immutability trigger. Review future generated migrations for unintended removal of these objects.

```sql
ALTER TABLE users ADD CHECK (role IN ('fan','admin') AND email = lower(btrim(email)) AND length(btrim(name)) BETWEEN 1 AND 50);
ALTER TABLE match_cycles ADD CHECK (team_a <> team_b AND cycle_no > 0 AND start_seq > 0 AND end_seq >= start_seq);
CREATE UNIQUE INDEX one_open_cycle ON match_cycles(match_id) WHERE end_seq IS NULL;
ALTER TABLE match_state ADD FOREIGN KEY (cycle_id,match_id) REFERENCES match_cycles(id,match_id),
  ADD CHECK (last_seq BETWEEN 0 AND 9007199254740991 AND rng_position >= 0);
ALTER TABLE innings ADD CHECK (innings_no IN (1,2) AND batting_team <> bowling_team AND runs >= 0 AND wickets BETWEEN 0 AND 10 AND legal_balls BETWEEN 0 AND 120);
ALTER TABLE overs ADD CHECK (over_no BETWEEN 1 AND 20 AND legal_balls BETWEEN 0 AND 6 AND runs >= 0 AND status IN ('pending','open','started','settled','void'));
CREATE UNIQUE INDEX one_open_window ON overs(cycle_id) WHERE status='open';
ALTER TABLE balls ADD FOREIGN KEY (cycle_id,match_id) REFERENCES match_cycles(id,match_id),
  ADD CHECK (seq BETWEEN 1 AND 9007199254740991 AND delivery_in_over > 0 AND striker <> non_striker),
  ADD CHECK (bat_runs >= 0 AND extras >= 0 AND (dismissed_id IS NULL) = (dismissal IS NULL)),
  ADD CHECK ((extra_type IS NULL AND extras=0 AND is_legal) OR
    (extra_type IS NOT NULL AND extras>0 AND
    ((extra_type IN ('wide','no_ball') AND NOT is_legal) OR
     (extra_type IN ('bye','leg_bye') AND is_legal))));
ALTER TABLE predictions ADD CHECK (bucket IN ('0-5','6-10','11+')),
  ADD CHECK ((status='pending' AND points IS NULL AND resolved_seq IS NULL)
  OR (status='settled' AND points IS NOT NULL AND points IN (0,3,10) AND resolved_seq IS NOT NULL)
  OR (status='void' AND points IS NULL AND resolved_seq IS NOT NULL));
ALTER TABLE leaderboard_entries ADD CHECK (least(points,exact,close,misses,streak)>=0 AND points=10*exact+3*close);
CREATE INDEX standings ON leaderboard_entries(cycle_id,points DESC,exact DESC,user_id);
ALTER TABLE chat_messages ADD CHECK (length(btrim(text)) BETWEEN 1 AND 500);
ALTER TABLE innings_summaries ADD CHECK (status <> 'ready' OR
  (paragraph IS NOT NULL AND highlights IS NOT NULL AND jsonb_typeof(highlights)='array' AND jsonb_array_length(highlights)=3));
ALTER TABLE outbox_events ADD FOREIGN KEY (cycle_id,match_id) REFERENCES match_cycles(id,match_id);
CREATE INDEX ready_outbox ON outbox_events(destination,next_retry,id) WHERE published_at IS NULL;
CREATE FUNCTION reject_ball_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Committed deliveries are immutable';
END $$;
CREATE TRIGGER immutable_balls BEFORE UPDATE OR DELETE ON balls
FOR EACH ROW EXECUTE FUNCTION reject_ball_change();
```

## 4. Transaction protocols

### 4.1 Start, resume and rotate

Seed teams and players by stable keys, upsert demo, then lock the match row. On first initialization create cycle 1 with start_seq 1, innings 1, open over 1 and state last_seq 0 in one transaction. Seed again without resetting existing state. For every scheduled or manual delivery use the same lock order.

```sql
SELECT cycle_id, last_seq, snapshot, next_due_at, rng_position
FROM match_state WHERE match_id = $1 FOR UPDATE;
```

1. Under READ COMMITTED, recheck next_due_at against database time after acquiring the lock. An early scheduled contender exits. Admin steps require authorization and an audit record.
2. Lock the current over. Change open to started on its first attempt, even if illegal. Generate the next outcome from the saved seed position and reduce the state. Insert seq = last_seq + 1, update projections and write outbox records atomically. Never allocate this cursor with a standalone sequence.
3. Offer the next over if reachable. At an innings transition create or reuse the scheduled next innings and first over. Close or void any remaining open window before opening another. A completed sixth legal ball takes precedence over voiding.
4. On match completion save the final score, close the old cycle before inserting its successor and set successor start_seq to final seq + 1. Switch state without resetting last_seq. Return the old cycle’s final ball with its own post-score. The first new ball uses the successor’s identity.
5. Advance next_due_at by scheduling 2.5 seconds from the current generation time. Release locks on commit. Never wait for Redis or a model inside the transaction.

### 4.2 Prediction submission and settlement

Lock match_state then the eligible over in both paths. Resolve the current cycle and check any UI cycle guard. Accept only status open and first_seq NULL. Return 409 on lock or unique conflict, never upsert over an existing choice. Settle after six legal balls using the stored over total including extras. The following statement runs inside the locked delivery transaction with the over UUID and closing seq as parameters.

```sql
WITH target AS (
  SELECT cycle_id, innings, over_no,
         CASE WHEN runs <= 5 THEN 0 WHEN runs <= 10 THEN 1 ELSE 2 END AS actual
  FROM overs WHERE id=$1 AND status='started' AND legal_balls=6
), resolved AS (
  UPDATE predictions p
  SET status='settled', resolved_seq=$2,
      points=CASE abs((CASE p.bucket WHEN '0-5' THEN 0 WHEN '6-10' THEN 1 ELSE 2 END)-t.actual)
               WHEN 0 THEN 10 WHEN 1 THEN 3 ELSE 0 END
  FROM target t
  WHERE (p.cycle_id,p.innings,p.over_no)=(t.cycle_id,t.innings,t.over_no)
    AND p.status='pending'
  RETURNING p.cycle_id,p.user_id,p.points
)
INSERT INTO leaderboard_entries AS l (cycle_id,user_id,points,exact,close,misses,streak)
SELECT cycle_id,user_id,points,(points=10)::int,(points=3)::int,(points=0)::int,(points=10)::int
FROM resolved
ON CONFLICT (cycle_id,user_id) DO UPDATE SET
  points=l.points+excluded.points, exact=l.exact+excluded.exact,
  close=l.close+excluded.close, misses=l.misses+excluded.misses,
  streak=CASE WHEN excluded.exact=1 THEN l.streak+1 ELSE 0 END;
```

Mark the over settled with final_seq and settled_at, then emit one leaderboard revision. A retry cannot increment rankings again because only pending picks return rows. Void incomplete or unplayed overs with points NULL and resolved_seq set to the innings-ending seq. Exclude voids from accuracy. Order by points DESC, exact DESC, user_id ASC. Sum across cycles for all-time totals.

### 4.3 Replay and fan-out

Subscribe and buffer first. Read H from last_seq on the primary. Bind match ID, last contiguous cursor, H and page size. Repeat until H, then drain buffered deliveries above H in sequence. HTTP returns all batches in one balls array. Resolve names from the frozen roster. A missing expected seq triggers reconciliation, never a silent cursor jump.

```sql
SELECT b.*, c.cycle_no, c.roster
FROM balls b JOIN match_cycles c ON c.id=b.cycle_id
WHERE b.match_id=$1 AND b.seq>$2 AND b.seq<=$3
ORDER BY b.seq LIMIT $4;
```

Use one outbox key per logical event and destination, including match, event kind and source identity. A chat event uses message ID. A delivery uses seq. Claim short leases with FOR UPDATE SKIP LOCKED, commit, publish outside the transaction and acknowledge only the matching lease owner. Serialize the ball lane per match. Retry expired leases with backoff. Deduplicate by event key and compare hub cursors with last_seq periodically. A unique push record prevents duplicate scheduling but cannot guarantee exactly-once device display after a transport timeout.

### 4.4 Private and asynchronous data

- Store Argon2id password hashes and hashed rotating refresh tokens. On reuse revoke the token family. Normalize email before insertion. Public signup forces fan. Keep admin provisioning separate.
- Apply the shared Redis limiter and moderation before persisting chat. Store only approved text. Removal sets removed_at and broadcasts a tombstone. Do not log raw rejected text.
- Create pending commentary for each attempt and a summary per completed innings. Update by unique parent ID. Only validated outputs become ready. Use failed and retrying states for recovery. For Ask use a repeatable-read snapshot, verify all numbers and retain only the needed evidence until expires_at.
- Encrypt subscription details outside the database with a managed key. Scope each send to the subscription’s owner, match and active consent. Disable expired endpoints. Restrict logs and audit access. Keep demo history intact throughout evaluation.

## 5. Migration and release runbook

1. Pin prisma and @prisma/client to 6.19.0. Set DATABASE_URL privately. From packages/database run `pnpm exec prisma validate`, then `pnpm exec prisma migrate dev --create-only --name initial` against a disposable development database.
2. Append section 3 to the migration. Apply locally with `pnpm exec prisma migrate dev`, generate the client and seed twice. Commit schema and migration together. Avoid db push because it bypasses the handwritten SQL.
3. In CI create an empty PostgreSQL instance, run `pnpm exec prisma migrate deploy`, seed and test constraints. Inspect pg_constraint, pg_indexes and pg_trigger. Verify replay and pending-pick query plans with representative volumes.
4. Back up before production changes. Run migrate deploy once before new replicas start. Prefer additive changes, backfill, validate and only remove old fields after compatible releases. Roll back application images first. Never reset a live database or edit an applied migration.
5. Rebuild derived statistics into shadow tables from ordered balls and frozen rules. Compare totals and last_seq before switching readers. Recover original facts from backups if damaged. Do not fabricate missing deliveries.

## 6. Verification record

**Checked during document preparation** — Prisma 6.19.0 schema validation and migration generation, then a clean application of the generated DDL and section 3 in embedded PostgreSQL using PGlite. A valid fan pick and ball inserted successfully. Duplicate pick, mismatched match and cycle, update of a committed ball and non-null points on a pending pick were rejected. Running the settlement statement twice for one correct pick left the total at 10 points.

**Required integration gates before release**

- Two real PostgreSQL sessions race duplicate picks and first wide. Check that lock order decides eligibility and only one row survives.
- Roll back delivery insertion and retry. Verify contiguous cursor, all nine scoring combinations, settlement retry, empty over, partial chase and cycle rotation.
- Replay across an innings and a cycle. Compare leaderboard rebuild, bowler attribution, legal count, result and stored score for each fixture.
- Kill the relay after publishing, retry expired leases and check client deduplication. Test restore from backup and migration on the actual deployment version.

Embedded checks do not establish multi-session behavior, deployment performance or public WebSocket latency.
